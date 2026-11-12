/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// BASE_PATH is set by the GitHub Pages deploy workflow ("/krillion-but-for-chess/").
// Always build asset/puzzle URLs from import.meta.env.BASE_URL, never a hard-coded "/".
const base = process.env.BASE_PATH ?? '/';

// APP_NAME lives in src/config.ts, which reads import.meta.env and so can't be imported here.
// Read the literal instead so the name still changes in exactly one place.
const APP_NAME = /export const APP_NAME = '([^']+)'/.exec(
  readFileSync(new URL('./src/config.ts', import.meta.url), 'utf8'),
)?.[1];
if (!APP_NAME) throw new Error("vite.config.ts: couldn't read APP_NAME from src/config.ts");

// Public origin for absolute link-preview URLs (og:image needs one), e.g. https://pawnder.app.
// Set SITE_ORIGIN at deploy time; without it the preview tags use site-relative URLs.
const SITE_URL = (process.env.SITE_ORIGIN ?? '').replace(/\/+$/, '') + base;

/** Replaces %APP_NAME% and %SITE_URL% in index.html (title, home-screen title, link previews). */
function appNameInHtml(): Plugin {
  return {
    name: 'app-name-in-html',
    transformIndexHtml: (html) =>
      html.replaceAll('%APP_NAME%', APP_NAME!).replaceAll('%SITE_URL%', SITE_URL),
  };
}

// Icon/theme colors for the manifest (these are files, not CSS, so they can't use tokens.css;
// keep in sync with --color-primary / --color-bg there).
const THEME_COLOR = '#7c5cff';
const BACKGROUND_COLOR = '#fff8ec';

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    appNameInHtml(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      // The workbox glob below already precaches every icon in public/.
      includeManifestIcons: false,
      manifest: {
        id: base,
        name: APP_NAME,
        short_name: APP_NAME,
        description: 'A new chess puzzle every day. Find the winning moves.',
        lang: 'en',
        theme_color: THEME_COLOR,
        background_color: BACKGROUND_COLOR,
        display: 'standalone',
        orientation: 'portrait',
        scope: base,
        start_url: base,
        categories: ['games', 'entertainment'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // App shell: precached at install, so the game opens offline.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2}'],
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Daily puzzle files (~2 years of them, so not precached). Cached as they're
            // fetched; src/lib/pwa.ts warms today's and the next few days' files.
            urlPattern: ({ url }) => /\/puzzles\/\d{4}-\d{2}-\d{2}\.json$/.test(url.pathname),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'daily-puzzles',
              expiration: { maxEntries: 21, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        // Libraries change far less often than the app: a separate chunk stays cached across
        // app updates, so returning players re-download only the small app chunk.
        advancedChunks: {
          groups: [
            {
              name: 'vendor',
              // Matches both / and \ so it also works on Windows paths.
              test: /node_modules[/\\](react|react-dom|scheduler|framer-motion|motion-dom|motion-utils|react-chessboard|@dnd-kit|chess\.js)[/\\]/,
            },
          ],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
  },
});
