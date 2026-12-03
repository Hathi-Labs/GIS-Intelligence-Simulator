import assert from 'node:assert/strict';
import test from 'node:test';
import { bindRenderer } from '../../render/rendererOf.js';
import { createStubRenderer } from '../../render/stub/index.js';
import { toLonLatH } from '../../geo/ellipsoid.js';
import {
  createSimulatedExerciseLayer,
  SAND_LATTICE_SCENE_ID,
  SIDE_COLORS,
  SIMULATED_EXERCISE_LAYER_ID,
} from './index.js';
import { SAND_LATTICE } from './scenario.js';
import { stateAt } from './tracks.js';

/** A scene director's clock, as the layer hears it. */
function fakeDirector() {
  const listeners = new Set();
  return {
    subscribeSceneClock(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    publish(snapshot) {
      for (const listener of [...listeners]) listener({ ...snapshot });
    },
    get listeners() {
      return listeners.size;
    },
  };
}

const tick = (t, extra = {}) => ({
  sceneId: SAND_LATTICE_SCENE_ID,
  sceneElapsedSec: t,
  running: true,
  seeking: false,
  ...extra,
});

function setUp(t, { heights = null } = {}) {
  const renderer = createStubRenderer();
  if (heights) renderer.testing.setHeights(heights);
  const viewer = { isDestroyed: () => false };
  t.after(bindRenderer(viewer, renderer));
  const banners = [];
  const director = fakeDirector();
  const layer = createSimulatedExerciseLayer({
    publishBanner: (view) => banners.push(view),
    now: renderer.testing.wallTime,
  });
  layer.init(viewer);
  layer.attachSceneController(director);
  const record = () => renderer.testing.setRecord(layer.testing.setId());
  const items = () => [...(record()?.items.values() ?? [])];
  const drawnAt = (unitId, aheadMs = 0) =>
    toLonLatH(
      renderer.testing.drawnPosition(
        {
          set: layer.testing.setId(),
          id: `${SIMULATED_EXERCISE_LAYER_ID}:${unitId}`,
        },
        aheadMs,
      ),
    );
  return { renderer, viewer, layer, director, banners, record, items, drawnAt };
}

const near = (a, b, eps = 1e-7) => Math.abs(a - b) < eps;
const expected = (t) =>
  Object.fromEntries(stateAt(SAND_LATTICE, t).map((s) => [s.id, s]));

test('one icon per unit, tinted by side, none before enable', (t) => {
  const { renderer, layer, items, banners } = setUp(t);
  assert.equal(layer.testing.setId(), null, 'nothing is drawn while off');
  assert.equal(renderer.testing.sets().length, 0);
  assert.equal(layer.enable(), true);
  const drawn = items();
  assert.equal(drawn.length, SAND_LATTICE.units.length);
  for (const unit of SAND_LATTICE.units) {
    const item = drawn.find(
      (i) => i.id === `${SIMULATED_EXERCISE_LAYER_ID}:${unit.id}`,
    );
    assert.ok(item, unit.id);
    assert.equal(item.color, SIDE_COLORS[unit.side]);
    assert.match(item.image.svg, /^<svg /);
    assert.equal(item.height, 'absolute');
    assert.equal(item.rotationMode, 'course');
  }
  const sides = new Set(drawn.map((i) => i.color));
  assert.deepEqual(
    [...sides].sort(),
    [SIDE_COLORS.blue, SIDE_COLORS.red].sort(),
  );
  const kinds = new Set(drawn.map((i) => i.image.svg));
  assert.equal(kinds.size, 2, 'tanks and infantry draw different glyphs');
  assert.deepEqual(banners, [
    { owner: SIMULATED_EXERCISE_LAYER_ID, scenarioId: SAND_LATTICE.id },
  ]);
  assert.deepEqual(
    renderer.testing.setRecord(layer.testing.setId()).spec.motionClock,
    { kind: 'live', delayMs: 0 },
  );
});

test('units move with the scene clock, smoothly between ticks', (t) => {
  const { renderer, layer, director, drawnAt } = setUp(t);
  layer.enable();
  director.publish(tick(5));
  const at5 = expected(5);
  for (const [id, s] of Object.entries(at5)) {
    const p = drawnAt(id);
    assert.ok(near(p.lat, s.lat) && near(p.lon, s.lon), `${id} at 5 s`);
  }
  // Between ticks the renderer carries each icon along its segment.
  renderer.testing.advance(200);
  const ahead = expected(5.2);
  const p = drawnAt('blue-armour-1');
  assert.ok(near(p.lat, ahead['blue-armour-1'].lat, 2e-6), 'moved on its own');
  director.publish(tick(10));
  const at10 = expected(10);
  let moved = 0;
  const movedSides = new Set();
  for (const [id, s] of Object.entries(at10)) {
    const q = drawnAt(id);
    assert.ok(near(q.lat, s.lat) && near(q.lon, s.lon), `${id} at 10 s`);
    if (q.lat !== at5[id].lat || q.lon !== at5[id].lon) {
      moved += 1;
      movedSides.add(s.side);
    }
  }
  assert.ok(moved >= 4, `${moved} units moved between 5 s and 10 s`);
  assert.deepEqual([...movedSides].sort(), ['blue', 'red']);
  // Another scene's clock moves nothing.
  director.publish({ ...tick(40), sceneId: 'flights-radar' });
  const still = drawnAt('blue-armour-1');
  assert.ok(near(still.lat, at10['blue-armour-1'].lat));
});

test('a seek draws what playing to the same moment draws', (t) => {
  const played = setUp(t);
  played.layer.enable();
  for (let k = 0; k <= 400; k++) played.director.publish(tick(k * 0.05));
  // Paused there: the run stops and the moment holds.
  played.director.publish(tick(20, { running: false, stopped: true }));
  const seeked = setUp(t);
  seeked.layer.enable();
  seeked.director.publish(tick(48));
  seeked.director.publish(tick(20, { running: false, seeking: true }));
  for (const unit of SAND_LATTICE.units) {
    const a = played.items().find((i) => i.id.endsWith(`:${unit.id}`));
    const b = seeked.items().find((i) => i.id.endsWith(`:${unit.id}`));
    assert.deepEqual(a.pos, b.pos, unit.id);
    assert.deepEqual(a.motion, b.motion, unit.id);
    assert.equal(a.motion.kind, 'hold', 'held while not running');
  }
  // Held icons stay put as wall time passes.
  const before = played.drawnAt('blue-armour-1');
  played.renderer.testing.advance(1000);
  assert.deepEqual(played.drawnAt('blue-armour-1'), before);
});

test('clamped at both ends of the scene, and enable draws the kept time', (t) => {
  const { layer, director, drawnAt } = setUp(t);
  director.publish(tick(500, { running: false }));
  layer.enable();
  const end = expected(SAND_LATTICE.durationSec);
  for (const [id, s] of Object.entries(end)) {
    const p = drawnAt(id);
    assert.ok(near(p.lat, s.lat) && near(p.lon, s.lon), id);
  }
  director.publish(tick(-3, { running: false }));
  const start = expected(0);
  const p = drawnAt('red-infantry-1');
  assert.ok(near(p.lat, start['red-infantry-1'].lat));
});

test('units stand on the sampled terrain', async (t) => {
  const { layer, drawnAt } = setUp(t, { heights: () => 250 });
  layer.enable();
  assert.ok(
    Math.abs(drawnAt('blue-armour-1').height - 4) < 0.01,
    'height 0 until answered',
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.ok(Math.abs(drawnAt('blue-armour-1').height - 254) < 0.01);
  assert.equal(layer.testing.grounds()['red-infantry-3'][0], 250);
});

test('flat ground: no heights kept, the next enable asks again', async (t) => {
  let asked = 0;
  const { layer, drawnAt } = setUp(t, {
    heights: () => {
      asked += 1;
      return null;
    },
  });
  layer.enable();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(layer.testing.grounds(), null);
  assert.ok(Math.abs(drawnAt('blue-armour-1').height - 4) < 0.01);
  const first = asked;
  layer.disable();
  layer.enable();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.ok(asked > first);
});

test('disable disposes everything; a late height answer draws nothing', async (t) => {
  let answer;
  const { renderer, layer, director, banners } = setUp(t, {
    heights: () => 300,
  });
  // Hold the height answer until after disable.
  const query = renderer.query;
  const sample = query.sampleHeight.bind(query);
  query.sampleHeight = (points, opts) =>
    new Promise((resolve) => {
      answer = () => resolve(sample(points, opts));
    });
  layer.enable();
  director.publish(tick(8));
  assert.equal(renderer.testing.sets().length, 1);
  assert.equal(layer.disable(), true);
  assert.deepEqual(renderer.testing.sets(), [], 'its draw set is gone');
  assert.equal(layer.testing.setId(), null);
  assert.equal(banners.at(-1), null, 'the banner is withdrawn');
  assert.equal(layer.getStats().count, 0);
  answer();
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(renderer.testing.sets(), []);
  assert.equal(layer.testing.grounds(), null);
  director.publish(tick(9));
  assert.deepEqual(
    renderer.testing.sets(),
    [],
    'the clock draws nothing while off',
  );
  layer.destroy();
  assert.equal(director.listeners, 0, 'destroy leaves the clock');
});
