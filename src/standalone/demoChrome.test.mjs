import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('the standalone page leaves the Welcome card out of both view mounts', () => {
  const source = read('./application.js');
  assert.match(source, /STANDALONE_OMITTED_VIEWS = Object\.freeze\(/);
  assert.match(
    source,
    /mountApplicationViews\(document, \{ omit: STANDALONE_OMITTED_VIEWS \}\)/,
  );
  assert.match(source, /'welcome'/);
  assert.match(source, /get\('welcome'\) === '1'/);
  assert.match(source, /omitViews: STANDALONE_OMITTED_VIEWS/);
});

test('the Authoring panel stays in the page but is hidden from the rail', () => {
  const source = read('../ui/views/LayerPanelsView.vue');
  assert.match(source, /<RailPanel id="scene-panel" start-collapsed hidden /);
});

test('no path opens the hidden Authoring panel', () => {
  assert.match(read('../ui/panelChrome.js'), /panelEl\.hidden && !collapsed/);
  assert.match(
    read('../ui/views/stories/StoryRail.vue'),
    /v-if="canOpenInGev"/,
  );
  assert.doesNotMatch(read('../ui/omnibarRows.js'), /open-authoring/);
  assert.doesNotMatch(read('../ui/omnibarIntent.js'), /'scene-panel'/);
  assert.match(read('../voice/gevActions.js'), /isn't available in this build/);
});
