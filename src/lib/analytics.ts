/**
 * Privacy-friendly, provider-agnostic analytics. See README.md "Analytics" and .env.example.
 *
 *   track('app_open');
 *   track('puzzle_started', { puzzleNumber: 142 });
 *   track('puzzle_solved', { puzzleNumber: 142, mistakes: 1 });
 *   track('puzzle_failed', { puzzleNumber: 142 });
 *   track('result_shared', { puzzleNumber: 142 });
 *
 * - Configured at build time with Vite env vars (VITE_ANALYTICS_PROVIDER, VITE_ANALYTICS_URL,
 *   VITE_ANALYTICS_SITE_ID). No provider → no-op (dev logs to the console; tests/CI are silent).
 * - Adapters for GoatCounter and Umami: both cookie-free, no consent banner needed.
 * - No cookies, no identifiers, no personal data: only the event name, the puzzle number and the
 *   mistake count, plus the page URL/title/screen size/language the providers' own scripts send.
 *   Browsers sending Do Not Track or Global Privacy Control are not tracked at all.
 * - puzzle_started / puzzle_solved / puzzle_failed are sent at most once per puzzle per device
 *   (remembered in localStorage via storage.ts), so refreshes and replays don't inflate counts.
 * - Fire-and-forget: never throws, never awaits, network errors are swallowed.
 */
import { loadAnalyticsSent, saveAnalyticsSent } from './storage';

export type AnalyticsEvents = {
  app_open: undefined;
  /** The setup move or the player's first move was played. */
  puzzle_started: { puzzleNumber: number };
  puzzle_solved: { puzzleNumber: number; mistakes: number };
  puzzle_failed: { puzzleNumber: number };
  result_shared: { puzzleNumber: number };
};
export type AnalyticsEventName = keyof AnalyticsEvents;
type AnyProps = Record<string, string | number | boolean>;
type PropsArg<E extends AnalyticsEventName> = AnalyticsEvents[E] extends undefined
  ? []
  : [props: AnalyticsEvents[E]];

export type AnalyticsProvider = 'goatcounter' | 'umami';

export type AnalyticsConfig =
  | { provider: 'none' }
  | {
      provider: AnalyticsProvider;
      /** Where events are sent (count endpoint for GoatCounter, /api/send for Umami). */
      endpoint: string;
      /** Umami website id. */
      siteId?: string;
    };

/** Events counted once per puzzle per device. */
const ONCE_PER_PUZZLE: ReadonlySet<AnalyticsEventName> = new Set([
  'puzzle_started',
  'puzzle_solved',
  'puzzle_failed',
]);

type Env = Record<string, string | boolean | undefined>;

const trimSlash = (s: string) => s.replace(/\/+$/, '');

/**
 * Reads the build-time config. Invalid or incomplete config → provider 'none' (with a console
 * warning in development), so a typo can never break the game.
 */
export function readAnalyticsConfig(env: Env = import.meta.env as Env): AnalyticsConfig {
  const provider = String(env.VITE_ANALYTICS_PROVIDER ?? '')
    .trim()
    .toLowerCase();
  const url = trimSlash(String(env.VITE_ANALYTICS_URL ?? '').trim());
  const siteId = String(env.VITE_ANALYTICS_SITE_ID ?? '').trim();
  const fail = (why: string): AnalyticsConfig => {
    if (env.MODE === 'development') console.warn(`[analytics] disabled: ${why}`);
    return { provider: 'none' };
  };

  if (!provider || provider === 'none') return { provider: 'none' };
  if (provider === 'goatcounter') {
    // Either the full URL (https://mycode.goatcounter.com) or just the site code ("mycode").
    const base = url || (siteId ? `https://${siteId}.goatcounter.com` : '');
    if (!/^https?:\/\//.test(base)) return fail('set VITE_ANALYTICS_URL for GoatCounter');
    return { provider, endpoint: base.endsWith('/count') ? base : `${base}/count` };
  }
  if (provider === 'umami') {
    if (!/^https?:\/\//.test(url)) return fail('set VITE_ANALYTICS_URL for Umami');
    if (!siteId) return fail('set VITE_ANALYTICS_SITE_ID (website id) for Umami');
    return { provider, endpoint: url.endsWith('/api/send') ? url : `${url}/api/send`, siteId };
  }
  return fail(`unknown VITE_ANALYTICS_PROVIDER "${provider}"`);
}

// --- transports ------------------------------------------------------------------------------

/** Network primitives, injectable for tests. Both must never throw to the caller. */
export type Transport = {
  /** GET-style ping (GoatCounter): sendBeacon, falling back to an image request. */
  ping(url: string): void;
  /** JSON POST (Umami). */
  postJson(url: string, body: unknown): void;
};

export const browserTransport: Transport = {
  ping(url) {
    try {
      if (typeof navigator !== 'undefined' && navigator.sendBeacon?.(url)) return;
    } catch {
      // fall through
    }
    try {
      new Image().src = url;
    } catch {
      // give up silently
    }
  },
  postJson(url, body) {
    try {
      void fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'omit',
        keepalive: true,
      }).catch(() => {});
    } catch {
      // give up silently
    }
  },
};

// --- adapters --------------------------------------------------------------------------------

type PageInfo = {
  hostname: string;
  path: string;
  title: string;
  referrer: string;
  language: string;
  screen: string;
};

function pageInfo(): PageInfo {
  const info: PageInfo = {
    hostname: '',
    path: '/',
    title: '',
    referrer: '',
    language: '',
    screen: '',
  };
  try {
    info.hostname = window.location.hostname;
    info.path = window.location.pathname;
    info.title = document.title;
    info.referrer = document.referrer;
    info.language = navigator.language ?? '';
    info.screen = `${window.screen.width}x${window.screen.height}`;
  } catch {
    // Partial info is fine.
  }
  return info;
}

function describeProps(props: AnyProps | undefined): string {
  if (!props) return '';
  const parts: string[] = [];
  if (props.puzzleNumber !== undefined) parts.push(`#${props.puzzleNumber}`);
  for (const [k, v] of Object.entries(props)) if (k !== 'puzzleNumber') parts.push(`${k} ${v}`);
  return parts.join(' · ');
}

type Adapter = (
  event: AnalyticsEventName,
  props: AnyProps | undefined,
  page: PageInfo,
  transport: Transport,
) => void;

/**
 * GoatCounter (https://www.goatcounter.com/help/events): app_open is a pageview of the game
 * page; other events are event "paths" named after the event. GoatCounter events have no
 * properties, so the puzzle number and mistakes go into the title ("#142 · mistakes 1").
 */
function goatcounter(endpoint: string): Adapter {
  return (event, props, page, transport) => {
    const params = new URLSearchParams();
    if (event === 'app_open') {
      params.set('p', page.path);
      params.set('t', page.title);
      if (page.referrer) params.set('r', page.referrer);
    } else {
      params.set('p', event);
      params.set('t', describeProps(props) || event);
      params.set('e', 'true');
    }
    if (page.screen) params.set('s', page.screen.replace('x', ','));
    params.set('rnd', Math.random().toString(36).slice(2));
    transport.ping(`${endpoint}?${params}`);
  };
}

/**
 * Umami (https://umami.is/docs/api/sending-stats): app_open is a pageview; other events are
 * custom events with their props as event data.
 */
function umami(endpoint: string, websiteId: string): Adapter {
  return (event, props, page, transport) => {
    const payload: Record<string, unknown> = {
      website: websiteId,
      hostname: page.hostname,
      url: page.path,
      title: page.title,
      language: page.language,
      screen: page.screen,
    };
    if (event === 'app_open') {
      if (page.referrer) payload.referrer = page.referrer;
    } else {
      payload.name = event;
      if (props) payload.data = props;
    }
    transport.postJson(endpoint, { type: 'event', payload });
  };
}

// --- tracker ---------------------------------------------------------------------------------

export type Tracker = {
  track<E extends AnalyticsEventName>(event: E, ...props: PropsArg<E>): void;
};

export type TrackerOptions = {
  config: AnalyticsConfig;
  transport?: Transport;
  /** Log events to the console (development without a provider). */
  log?: boolean;
};

function optedOut(): boolean {
  try {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    return nav.doNotTrack === '1' || nav.globalPrivacyControl === true;
  } catch {
    return false;
  }
}

export function createTracker({
  config,
  transport = browserTransport,
  log = false,
}: TrackerOptions): Tracker {
  const adapter: Adapter | null =
    config.provider === 'goatcounter'
      ? goatcounter(config.endpoint)
      : config.provider === 'umami'
        ? umami(config.endpoint, config.siteId ?? '')
        : null;

  return {
    track(event, ...rest) {
      try {
        const props = rest[0] as AnyProps | undefined;
        if (!adapter) {
          if (log) console.info('[analytics]', event, props ?? '');
          return;
        }
        if (optedOut()) return;

        if (ONCE_PER_PUZZLE.has(event)) {
          const key = `${event}:${props?.puzzleNumber ?? ''}`;
          const sent = loadAnalyticsSent();
          if (sent.includes(key)) return;
          saveAnalyticsSent([...sent, key]);
        }
        adapter(event, props, pageInfo(), transport);
      } catch {
        // Analytics must never affect the game.
      }
    },
  };
}

let defaultTracker: Tracker | null = null;

/** Sends an event with the build-time config. Safe to call anywhere, any time. */
export function track<E extends AnalyticsEventName>(event: E, ...props: PropsArg<E>): void {
  try {
    defaultTracker ??= createTracker({
      config: readAnalyticsConfig(),
      log: import.meta.env.MODE === 'development',
    });
    defaultTracker.track(event, ...props);
  } catch {
    // ignore
  }
}
