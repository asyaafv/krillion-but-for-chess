/**
 * The app's single entry point for gameplay events; forwards to the provider-agnostic module in
 * src/lib/analytics.ts (GoatCounter or Umami, chosen with VITE_ANALYTICS_* env vars at build
 * time; nothing is sent when they're unset, e.g. in dev, tests and CI). Started/solved/failed
 * are deduplicated there to once per puzzle per device.
 */
export { track as trackGameEvent } from '../lib/analytics';
