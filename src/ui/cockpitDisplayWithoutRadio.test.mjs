// src/ui/cockpitDisplayWithoutRadio.test.mjs — an application without a
// Radio layer still opens and closes the Cockpit's Display popover: the
// stock shell over happy-dom, with no radio layer in its services.
import '../testSupport/registerDom.mjs';
import '../testSupport/stubMgrs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextTick } from 'vue';
import { createApplication } from 'gods-eye-view/application';
import { StyleManager } from 'gods-eye-view/ui/shell';
import { bindRenderer } from '../render/rendererOf.js';
import { fakeInput } from '../input/testDoubles.mjs';
import { fakeCameraPort } from '../testSupport/fakeCameraPort.mjs';
import { shellServices } from '../testSupport/shellServices.mjs';
import { CockpitUtilityDisclosure } from './cockpitUtilityDisclosure.js';
import { createOwners } from './stores/owners.js';
import { mountApplicationViews } from './views/index.js';

async function shellWithoutRadio(t) {
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(null, { status: 503 }),
  );
  document.body.replaceChildren();
  const host = document.createElement('div');
  host.className = 'gev-view';
  host.setAttribute('data-gev-view', 'cockpit');
  document.body.append(host);
  const outside = document.body.appendChild(document.createElement('button'));
  const viewer = { scene: {} };
  const input = fakeInput(viewer);
  const noop = () => {};
  const { port } = fakeCameraPort({ pose: { height: 20_000_000 } });
  const unbind = bindRenderer(viewer, {
    camera: { ...port, setView: noop, cancelFlight: noop, flyToBounds: noop },
    frame: { on: () => noop, requestRender: noop },
    globe: { weather: {} },
  });
  const services = shellServices({ radioLayer: undefined });
  const app = createApplication({
    createScene: () => ({
      viewer,
      operations: { surface: { controlServices: {} }, requests: {} },
    }),
    createControls: async ({ scene, defer }) => {
      const styleManager = new StyleManager(scene.viewer, { services });
      defer(() => styleManager.dispose());
      return { styleManager };
    },
    createData: noop,
    createTools: noop,
  });
  t.after(async () => {
    try {
      await app.destroy();
    } finally {
      mountApplicationViews(document, { omit: ['cockpit'] });
      unbind();
      input.destroy();
    }
  });
  const {
    controls: { styleManager },
  } = await app.start();
  await nextTick();
  return { styleManager, outside };
}

const panel = () => document.getElementById('cockpit-display-panel');
const railItem = () =>
  document.querySelector('[data-cockpit-rail-item="display"]');
const settle = async () => {
  await nextTick();
  await nextTick();
};

test('without a Radio layer the Cockpit Display popover opens and closes', async (t) => {
  const { styleManager, outside } = await shellWithoutRadio(t);
  // Radio is gone from the Cockpit; Display is still offered.
  assert.equal(document.getElementById('cockpit-radio-toggle-btn'), null);
  assert.equal(
    document.querySelector('[data-cockpit-rail-item="radio"]'),
    null,
  );
  assert.ok(railItem(), 'the Display rail item is drawn');
  assert.equal(panel().hidden, true);

  // The rail item opens Display, and the shell reads it as open.
  railItem().click();
  await settle();
  assert.equal(panel().hidden, false);
  assert.equal(railItem().getAttribute('aria-expanded'), 'true');
  assert.equal(styleManager._cockpitDisclosureOpen('display'), true);
  assert.equal(styleManager.cockpitView.isUtilityDisclosureOpen(), true);

  // The popover's collapse button closes it.
  document.querySelector('.cockpit-utility-collapse').click();
  await settle();
  assert.equal(panel().hidden, true);
  assert.equal(railItem().getAttribute('aria-expanded'), 'false');
  assert.equal(styleManager._cockpitDisclosureOpen('display'), false);
  assert.equal(styleManager.cockpitView.isUtilityDisclosureOpen(), false);

  // The launcher's own toggle opens it; Escape closes it.
  document.getElementById('cockpit-display-toggle-btn').click();
  await settle();
  assert.equal(panel().hidden, false);
  document.body.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  );
  await settle();
  assert.equal(panel().hidden, true);
  assert.equal(styleManager._cockpitDisclosureOpen('display'), false);

  // A programmatic open; a press outside the controls closes it.
  styleManager._setCockpitDisclosure('display', true);
  await settle();
  assert.equal(panel().hidden, false);
  outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  await settle();
  assert.equal(panel().hidden, true);

  // Leaving Cockpit closes it.
  styleManager._setCockpitDisclosure('display', true);
  await settle();
  assert.equal(panel().hidden, false);
  window.dispatchEvent(
    new CustomEvent('gev:cockpit-mode-changed', { detail: { active: false } }),
  );
  await settle();
  assert.equal(panel().hidden, true);

  // Live Signals expanding closes it.
  styleManager._setCockpitDisclosure('display', true);
  await settle();
  assert.equal(panel().hidden, false);
  window.dispatchEvent(new CustomEvent('gev:cockpit-signal-expanded'));
  await settle();
  assert.equal(panel().hidden, true);
  assert.equal(styleManager._cockpitDisclosureOpen('display'), false);
});

test('without a Radio layer a Cockpit style change can open Display', async (t) => {
  const { styleManager } = await shellWithoutRadio(t);
  // visualSettings opens Display for a style's parameters in Cockpit.
  t.mock.property(styleManager.cockpitView, 'active', true);
  t.mock.property(styleManager._visualSettings, '_parameters', {
    style: 'none',
  });
  styleManager._revealCockpitStyleParameters({ openDisplay: true });
  await settle();
  assert.equal(styleManager._cockpitDisclosureOpen('display'), true);
  assert.equal(panel().hidden, false);
});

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
