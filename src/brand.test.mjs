import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BRAND } from './brand.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the wordmark spells the name and the tagline names the publisher', () => {
  assert.equal(
    `${BRAND.wordmark.accent} ${BRAND.wordmark.rest}`,
    BRAND.name.toUpperCase(),
  );
  assert.equal(BRAND.tagline, `BY ${BRAND.publisher.toUpperCase()}`);
});

test('index.html repeats the brand', () => {
  const html = read('../index.html');
  assert.ok(html.includes(`<title>${BRAND.name}</title>`));
  assert.ok(
    html.includes(
      `<meta name="apple-mobile-web-app-title" content="${BRAND.shortName}" />`,
    ),
  );
  assert.ok(
    html.includes(
      `<h2 translate="no"><span class="title-accent">${BRAND.wordmark.accent}</span> ${BRAND.wordmark.rest}</h2>`,
    ),
  );
});

test('the manifest and the logo repeat the brand', () => {
  const manifest = JSON.parse(read('../public/manifest.webmanifest'));
  assert.equal(manifest.name, BRAND.name);
  assert.equal(manifest.short_name, BRAND.shortName);
  assert.ok(read('../public/logo.svg').includes(`<title>${BRAND.name}</title>`));
});
