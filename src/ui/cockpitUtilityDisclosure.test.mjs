// src/ui/cockpitUtilityDisclosure.test.mjs — the Cockpit utility disclosure
// the coordinator builds goes quiet once destroyed, over happy-dom.
import '../testSupport/registerDom.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { CockpitUtilityDisclosure } from './cockpitUtilityDisclosure.js';
import { createOwners } from './stores/owners.js';

test('a destroyed utility disclosure answers no controls and no events', () => {
  document.body.replaceChildren();
  const published = [];
  const calls = [];
  const store = {
    ...createOwners(),
    publishUtility: (next) => published.push(next),
  };
  const disclosure = new CockpitUtilityDisclosure({
    elements: {
      _cockpitUtilityControls: document.body.appendChild(
        document.createElement('aside'),
      ),
    },
    store,
    actions: {
      setSignalCollapsed: (value) => calls.push(['signal', value]),
      revealStyleParameters: () => calls.push(['reveal']),
      isCockpitActive: () => true,
      signalUserCollapsed: () => false,
      layoutCockpit: () => calls.push(['layout']),
    },
  });
  store.act('toggleCockpitUtility', 'display');
  assert.equal(disclosure._cockpitDisclosureOpen('display'), true);
  assert.deepEqual(published, [{ display: true, radio: false }]);
  disclosure.destroy();
  disclosure.destroy();
  const before = { published: published.length, calls: calls.length };
  assert.equal(store.act('toggleCockpitUtility', 'display'), undefined);
  assert.equal(store.act('toggleCockpitRadio'), undefined);
  disclosure._setCockpitDisclosure('radio', true);
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  );
  document.body.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true }),
  );
  window.dispatchEvent(
    new CustomEvent('gev:cockpit-mode-changed', { detail: { active: false } }),
  );
  window.dispatchEvent(new CustomEvent('gev:cockpit-signal-expanded'));
  assert.deepEqual(
    { published: published.length, calls: calls.length },
    before,
  );
});
