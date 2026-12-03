/**
 * The app's own name, as its chrome shows it. Vue surfaces import this; the two
 * static files (`index.html`, `public/manifest.webmanifest`) repeat the text and
 * `src/brand.test.mjs` fails when they drift from it. There is no Hathi Labs
 * logo yet, so the publisher shows as text in the tagline.
 */
export const BRAND = Object.freeze({
  name: 'GIS Intelligence Simulator',
  shortName: 'GIS Simulator',
  publisher: 'Hathi Labs',
  tagline: 'BY HATHI LABS',
  /** The wordmark's two tones: `accent` in the accent colour, `rest` in white. */
  wordmark: Object.freeze({ accent: 'GIS', rest: 'INTELLIGENCE SIMULATOR' }),
});
