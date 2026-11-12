import {
  browserTransport,
  createTracker,
  readAnalyticsConfig,
  track,
  type AnalyticsConfig,
  type Transport,
} from './analytics';
import { KEYS, __setStorageForTests } from './storage';

function fakeTransport() {
  const pings: URL[] = [];
  const posts: { url: string; body: { type: string; payload: Record<string, unknown> } }[] = [];
  const transport: Transport = {
    ping: (url) => pings.push(new URL(url)),
    postJson: (url, body) => posts.push({ url, body: body as (typeof posts)[number]['body'] }),
  };
  return { transport, pings, posts };
}

const goat: AnalyticsConfig = {
  provider: 'goatcounter',
  endpoint: 'https://mycode.goatcounter.com/count',
};
const umami: AnalyticsConfig = {
  provider: 'umami',
  endpoint: 'https://cloud.umami.is/api/send',
  siteId: 'site-uuid',
};

beforeEach(() => {
  localStorage.clear();
  __setStorageForTests(null);
  vi.restoreAllMocks();
});

describe('readAnalyticsConfig', () => {
  it('is off when nothing is configured (tests, CI, dev)', () => {
    expect(readAnalyticsConfig({})).toEqual({ provider: 'none' });
    expect(readAnalyticsConfig({ VITE_ANALYTICS_PROVIDER: '' })).toEqual({ provider: 'none' });
    expect(readAnalyticsConfig()).toEqual({ provider: 'none' });
  });

  it('builds the GoatCounter endpoint from a URL or a site code', () => {
    expect(
      readAnalyticsConfig({
        VITE_ANALYTICS_PROVIDER: 'GoatCounter',
        VITE_ANALYTICS_URL: 'https://mycode.goatcounter.com/',
      }),
    ).toEqual(goat);
    expect(
      readAnalyticsConfig({
        VITE_ANALYTICS_PROVIDER: 'goatcounter',
        VITE_ANALYTICS_SITE_ID: 'mycode',
      }),
    ).toEqual(goat);
  });

  it('builds the Umami endpoint and requires a website id', () => {
    expect(
      readAnalyticsConfig({
        VITE_ANALYTICS_PROVIDER: 'umami',
        VITE_ANALYTICS_URL: 'https://cloud.umami.is',
        VITE_ANALYTICS_SITE_ID: 'site-uuid',
      }),
    ).toEqual(umami);
    expect(
      readAnalyticsConfig({ VITE_ANALYTICS_PROVIDER: 'umami', VITE_ANALYTICS_URL: 'https://x.io' }),
    ).toEqual({ provider: 'none' });
  });

  it('turns itself off for unknown providers or bad URLs, warning only in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(readAnalyticsConfig({ VITE_ANALYTICS_PROVIDER: 'plausible' })).toEqual({
      provider: 'none',
    });
    expect(warn).not.toHaveBeenCalled();
    readAnalyticsConfig({
      VITE_ANALYTICS_PROVIDER: 'goatcounter',
      VITE_ANALYTICS_URL: 'mycode',
      MODE: 'development',
    });
    expect(warn).toHaveBeenCalledOnce();
  });
});

describe('no provider', () => {
  it('sends nothing and touches no storage', () => {
    const { transport, pings, posts } = fakeTransport();
    const t = createTracker({ config: { provider: 'none' }, transport });
    t.track('app_open');
    t.track('puzzle_solved', { puzzleNumber: 1, mistakes: 0 });
    expect(pings).toEqual([]);
    expect(posts).toEqual([]);
    expect(localStorage.getItem(KEYS.analyticsSent)).toBeNull();
  });

  it('logs to the console only when asked (development)', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    createTracker({ config: { provider: 'none' } }).track('app_open');
    expect(info).not.toHaveBeenCalled();
    createTracker({ config: { provider: 'none' }, log: true }).track('result_shared', {
      puzzleNumber: 3,
    });
    expect(info).toHaveBeenCalledWith('[analytics]', 'result_shared', { puzzleNumber: 3 });
  });

  it('the default track() is a silent no-op in tests', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    expect(() => track('app_open')).not.toThrow();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('GoatCounter adapter', () => {
  it('sends app_open as a pageview and other events as events', () => {
    const { transport, pings } = fakeTransport();
    const t = createTracker({ config: goat, transport });
    t.track('app_open');
    t.track('puzzle_solved', { puzzleNumber: 142, mistakes: 1 });

    expect(pings).toHaveLength(2);
    const [open, solved] = pings;
    expect(open!.origin + open!.pathname).toBe('https://mycode.goatcounter.com/count');
    expect(open!.searchParams.get('p')).toBe(window.location.pathname);
    expect(open!.searchParams.has('e')).toBe(false);
    expect(solved!.searchParams.get('p')).toBe('puzzle_solved');
    expect(solved!.searchParams.get('e')).toBe('true');
    expect(solved!.searchParams.get('t')).toBe('#142 · mistakes 1');
  });
});

describe('Umami adapter', () => {
  it('posts pageviews and named events with props as data', () => {
    const { transport, posts } = fakeTransport();
    const t = createTracker({ config: umami, transport });
    t.track('app_open');
    t.track('puzzle_failed', { puzzleNumber: 9 });

    expect(posts.map((p) => p.url)).toEqual([
      'https://cloud.umami.is/api/send',
      'https://cloud.umami.is/api/send',
    ]);
    expect(posts[0]!.body.type).toBe('event');
    expect(posts[0]!.body.payload).toMatchObject({ website: 'site-uuid', url: '/' });
    expect(posts[0]!.body.payload.name).toBeUndefined();
    expect(posts[1]!.body.payload).toMatchObject({
      website: 'site-uuid',
      name: 'puzzle_failed',
      data: { puzzleNumber: 9 },
    });
  });

  it('sends no personal data or identifiers', () => {
    const { transport, posts } = fakeTransport();
    createTracker({ config: umami, transport }).track('result_shared', { puzzleNumber: 2 });
    expect(Object.keys(posts[0]!.body.payload).sort()).toEqual(
      ['data', 'hostname', 'language', 'name', 'screen', 'title', 'url', 'website'].sort(),
    );
  });
});

describe('dedupe', () => {
  it('sends started/solved/failed once per puzzle per device, even across reloads', () => {
    const { transport, posts } = fakeTransport();
    let t = createTracker({ config: umami, transport });
    t.track('puzzle_started', { puzzleNumber: 5 });
    t.track('puzzle_started', { puzzleNumber: 5 });
    t.track('puzzle_solved', { puzzleNumber: 5, mistakes: 0 });
    t = createTracker({ config: umami, transport }); // "reload"
    t.track('puzzle_solved', { puzzleNumber: 5, mistakes: 0 });
    t.track('puzzle_started', { puzzleNumber: 6 });
    t.track('puzzle_failed', { puzzleNumber: 6 });
    t.track('puzzle_failed', { puzzleNumber: 6 });

    expect(
      posts.map(
        (p) =>
          `${p.body.payload.name}:${(p.body.payload.data as { puzzleNumber: number }).puzzleNumber}`,
      ),
    ).toEqual(['puzzle_started:5', 'puzzle_solved:5', 'puzzle_started:6', 'puzzle_failed:6']);
  });

  it('does not dedupe app_open or result_shared', () => {
    const { transport, posts } = fakeTransport();
    const t = createTracker({ config: umami, transport });
    t.track('app_open');
    t.track('app_open');
    t.track('result_shared', { puzzleNumber: 1 });
    t.track('result_shared', { puzzleNumber: 1 });
    expect(posts).toHaveLength(4);
  });

  it('keeps the remembered list bounded', () => {
    const { transport } = fakeTransport();
    const t = createTracker({ config: umami, transport });
    for (let n = 1; n <= 200; n++) t.track('puzzle_started', { puzzleNumber: n });
    const saved = JSON.parse(localStorage.getItem(KEYS.analyticsSent) ?? '[]') as string[];
    expect(saved.length).toBeLessThanOrEqual(120);
    expect(saved.at(-1)).toBe('puzzle_started:200');
  });
});

describe('robustness', () => {
  it.each([
    ['doNotTrack', '1'],
    ['globalPrivacyControl', true],
  ])('respects %s', (prop, value) => {
    const { transport, posts } = fakeTransport();
    Object.defineProperty(navigator, prop, { value, configurable: true });
    try {
      createTracker({ config: umami, transport }).track('app_open');
      expect(posts).toHaveLength(0);
    } finally {
      delete (navigator as unknown as Record<string, unknown>)[prop];
    }
    createTracker({ config: umami, transport }).track('app_open');
    expect(posts).toHaveLength(1);
  });

  it('never throws when the transport or storage throws', () => {
    const t = createTracker({
      config: goat,
      transport: {
        ping: () => {
          throw new Error('offline');
        },
        postJson: () => {
          throw new Error('offline');
        },
      },
    });
    __setStorageForTests({
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {},
    });
    expect(() => t.track('puzzle_started', { puzzleNumber: 1 })).not.toThrow();
  });

  it('browser transport swallows network failures', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline'));
    expect(() => browserTransport.postJson('https://x.io/api/send', {})).not.toThrow();
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://x.io/api/send',
      expect.objectContaining({ method: 'POST', credentials: 'omit', keepalive: true }),
    );
    await Promise.resolve();
    expect(() => browserTransport.ping('https://x.io/count?p=a')).not.toThrow();
  });
});
