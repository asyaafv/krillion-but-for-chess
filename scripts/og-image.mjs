/**
 * Renders public/og-image.png (1200x630), the picture shown when someone shares a link to the
 * game in iMessage, WhatsApp, Discord, X, Slack… Uses Playwright's Chromium (already a dev
 * dependency for the e2e tests) and the bundled fonts, so the image matches the app.
 *
 *   npm run og-image
 *
 * Re-run after changing APP_NAME or the brand colours. Colours mirror src/styles/tokens.css.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root));
const name = /export const APP_NAME = '([^']+)'/.exec(read('src/config.ts').toString())[1];
const icon = read('public/icon.svg').toString();
const font = (pkg, w) =>
  read(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-${w}-normal.woff2`).toString('base64');

// A tiny board strip: the "sunny" squares with a few pieces, purely decorative.
const squares = Array.from({ length: 16 }, (_, i) => {
  const r = Math.floor(i / 4);
  const c = i % 4;
  const dark = (r + c) % 2 === 1;
  const piece = { 1: '♚', 6: '♞', 8: '♛', 13: '♙', 15: '♜' }[i] ?? '';
  return `<div class="sq ${dark ? 'd' : 'l'}">${piece}</div>`;
}).join('');

const html = `<!doctype html><html><head><style>
@font-face { font-family: Fredoka; font-weight: 700; src: url(data:font/woff2;base64,${font('fredoka', 700)}); }
@font-face { font-family: Nunito; font-weight: 700; src: url(data:font/woff2;base64,${font('nunito', 700)}); }
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; background: #fff7eb; font-family: Nunito; color: #2a1f45;
  display: flex; align-items: center; gap: 40px; padding: 0 72px; overflow: hidden; }
.blob { position: absolute; border-radius: 50%; filter: blur(2px); opacity: .55; }
.left { flex: 1; position: relative; z-index: 1; }
.logo { display: flex; align-items: center; gap: 24px; }
.logo svg { width: 128px; height: 128px; border-radius: 32px; box-shadow: 0 10px 0 #2a1f4522; }
h1 { font-family: Fredoka; font-size: 132px; line-height: 1; letter-spacing: -2px; }
p { font-size: 44px; margin-top: 28px; line-height: 1.25; }
.chips { display: flex; gap: 16px; margin-top: 36px; font-size: 34px; }
.chip { background: #fff; border: 4px solid #2a1f45; border-radius: 999px; padding: 8px 24px; box-shadow: 0 6px 0 #2a1f45; }
.board { flex-shrink: 0; display: grid; grid-template-columns: repeat(4, 84px); border-radius: 28px; overflow: hidden;
  border: 6px solid #2a1f45; box-shadow: 0 14px 0 #2a1f45; transform: rotate(4deg); position: relative; z-index: 1; }
.sq { width: 84px; height: 84px; display: grid; place-items: center; font-size: 60px; line-height: 1; }
.l { background: #fff1d6; } .d { background: #45b3a5; }
</style></head><body>
<div class="blob" style="width:520px;height:520px;background:#ffb020;left:-180px;top:-260px"></div>
<div class="blob" style="width:460px;height:460px;background:#ff5fa8;right:-160px;bottom:-240px"></div>
<div class="left">
  <div class="logo">${icon}<h1>${name}</h1></div>
  <p>One chess puzzle a day.<br/>Find the winning moves.</p>
  <div class="chips"><span class="chip">❤️❤️❤️ 3 tries</span><span class="chip">🔥 streaks</span></div>
</div>
<div class="board">${squares}</div>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
const out = fileURLToPath(new URL('public/og-image.png', root));
await page.screenshot({ path: out });
await browser.close();
console.log(`Wrote ${out}`);
