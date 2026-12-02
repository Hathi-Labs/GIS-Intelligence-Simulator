import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// No user-facing English string, catalog message or prompt may name the old
// product (God's Eye View, GEV) or the upstream author. There is no allowlist:
// LICENSE keeps the upstream copyright and is not scanned. Internal
// identifiers (gev- ids, GEV_* env names, X-GEV-* headers, storage keys) are
// not user-facing text and stay.
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const OLD = /God\\?['’]?s Eye|\bGEV\b|Bilawal|Sidhu/;

// First-run copy rewritten by GIS-R1-WELCOME (#12); remove this entry there.
const PENDING_WELCOME = [/WelcomeView\.vue$/, /firstRunCopy\.js$/];

const walk = (dir, out = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (!['node_modules', 'local_data', 'locales'].includes(e.name)) walk(p, out);
    } else if (/\.(js|vue|mjs)$/.test(e.name) && !/\.test\.mjs$/.test(e.name)) out.push(p);
  }
  return out;
};

const SQ = String.raw`'(?:\\.|[^'\\\n])*'`;
const DQ = String.raw`"(?:\\.|[^"\\\n])*"`;
const STRING = `${SQ}|${DQ}`;
const CALL = new RegExp(
  String.raw`\b(?:t|msg|tn)\(\s*(?:[^,'")]+,\s*)?(${STRING})(?:\s*,\s*(${STRING}))?`,
  'g',
);

test('t(), tn() and msg() messages do not name the old product', () => {
  const hits = [];
  for (const file of walk(join(ROOT, 'src'))) {
    if (PENDING_WELCOME.some((re) => re.test(file))) continue;
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(CALL)) {
      for (const s of [m[1], m[2]]) if (s && OLD.test(s)) hits.push(`${file}: ${s}`);
    }
  }
  assert.deepEqual(hits, []);
});

test('Vue template text and attributes do not name the old product', () => {
  const hits = [];
  for (const file of walk(join(ROOT, 'src')).filter((f) => f.endsWith('.vue'))) {
    if (PENDING_WELCOME.some((re) => re.test(file))) continue;
    const text = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const template = text.match(/<template>[\s\S]*<\/template>/)?.[0] ?? '';
    if (OLD.test(template)) hits.push(file);
  }
  assert.deepEqual(hits, []);
});

test('prompts, tool text, credits and panels do not name the old product', () => {
  const files = [
    'server/mcp/server.js',
    'server/providers/openai/instructions.js',
    'server/providers/openai/toolDescriptions.js',
    'server/providers/common/textInstructions.js',
    'src/hudSummaryResponse.js',
    'src/voice/control.js',
    'src/data/dataCredits.js',
    'src/layers/news/index.js',
    'src/app/globePanelRuntime.js',
    'src/tools/globePanel.js',
    'src/tools/queries/share.js',
    'src/tools/queries/panelRequest.js',
    'pinokio/pinokio.js',
  ];
  const hits = [];
  for (const f of files) {
    const code = readFileSync(join(ROOT, f), 'utf8')
      .split('\n')
      .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
      .join('\n');
    if (OLD.test(code)) hits.push(f);
  }
  assert.deepEqual(hits, []);
});

test('the shipped English catalogs do not name the old product', () => {
  const dir = join(ROOT, 'src/i18n/locales');
  const hits = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(join(dir, f), 'utf8')))) {
      if (PENDING_WELCOME_KEYS.has(k)) continue;
      if (OLD.test(k) || OLD.test(v)) hits.push(`${f}: ${k}`);
    }
  }
  assert.deepEqual(hits, []);
});

// Catalog keys that only the first-run view (#12) uses.
const PENDING_WELCOME_KEYS = new Set([
  "Welcome to God's Eye View",
  'The studio behind GEV',
  'Bilawal on YouTube',
  'Bilawal on {site}',
  "Bilawal's website",
]);
