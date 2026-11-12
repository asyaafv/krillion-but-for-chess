// Regenerates the PNG/ICO app icons in public/ from public/icon.svg:
//   npm run icons
// (@vite-pwa/assets-generator, MIT; run through npx so it isn't a CI dependency.)
// The SVG is full-bleed with the knight inside the maskable safe zone, so no padding is needed.
export default {
  headLinkOptions: { preset: '2023' },
  preset: {
    transparent: { sizes: [64, 192, 512], favicons: [[48, 'favicon.ico']], padding: 0 },
    maskable: { sizes: [512], padding: 0 },
    apple: { sizes: [180], padding: 0 },
  },
  images: ['public/icon.svg'],
};
