import assert from 'node:assert/strict';
import test from 'node:test';
import raw from './scenarios/sand-lattice.json' with { type: 'json' };
import { SAND_LATTICE, ScenarioError, validateScenario } from './scenario.js';
import { EXERCISE_SAND_LATTICE_RECIPE } from '../../scenes/exerciseRecipe.js';
import { SAND_LATTICE_SCENE_ID, SIMULATED_EXERCISE_LAYER_ID } from './model.js';

const clone = () => JSON.parse(JSON.stringify(raw));
const rejects = (mutate, path) => {
  const scenario = clone();
  mutate(scenario);
  assert.throws(
    () => validateScenario(scenario),
    (error) => error instanceof ScenarioError && error.path === path,
    path,
  );
};

test('the shipped scenario passes and says it is fictional', () => {
  const scenario = validateScenario(clone());
  assert.deepEqual(scenario, SAND_LATTICE);
  assert.equal(raw.fictional, true);
  assert.ok(Object.isFrozen(SAND_LATTICE.units[0].track[0]));
  const sides = new Set(SAND_LATTICE.units.map((u) => u.side));
  const kinds = new Set(SAND_LATTICE.units.map((u) => u.kind));
  assert.deepEqual([...sides].sort(), ['blue', 'red']);
  assert.deepEqual([...kinds].sort(), [
    'apc',
    'artillery',
    'command',
    'infantry',
    'tank',
  ]);
});

test('malformed scenarios are refused, naming the field', () => {
  assert.throws(() => validateScenario(null), ScenarioError);
  assert.throws(() => validateScenario([]), ScenarioError);
  rejects((s) => (s.schema = 2), 'schema');
  rejects((s) => delete s.fictional, 'fictional');
  rejects((s) => (s.fictional = 'yes'), 'fictional');
  rejects((s) => (s.id = 'Has Spaces'), 'id');
  rejects((s) => (s.name = ' '), 'name');
  rejects((s) => (s.box.west = 'x'), 'box.west');
  rejects((s) => (s.box.east = s.box.west - 1), 'box');
  rejects((s) => (s.box.north = 91), 'box.north');
  rejects((s) => (s.durationSec = 0), 'durationSec');
  rejects((s) => (s.durationSec = Infinity), 'durationSec');
  rejects((s) => (s.units = []), 'units');
  rejects((s) => (s.units[1].id = s.units[0].id), 'units[1].id');
  rejects((s) => (s.units[0].side = 'green'), 'units[0].side');
  rejects((s) => (s.units[0].kind = 'aircraft'), 'units[0].kind');
  rejects((s) => (s.units[0].facingDeg = 360), 'units[0].facingDeg');
  rejects((s) => (s.units[0].track = []), 'units[0].track');
  rejects((s) => (s.units[0].track[1].t = 0), 'units[0].track[1].t');
  rejects((s) => (s.units[0].track[0].t = -1), 'units[0].track[0].t');
  rejects(
    (s) => (s.units[0].track.at(-1).t = s.durationSec + 1),
    `units[0].track[${raw.units[0].track.length - 1}].t`,
  );
  rejects(
    (s) => (s.units[0].track[0].lat = s.box.north + 0.01),
    'units[0].track[0].lat',
  );
  rejects(
    (s) => (s.units[0].track[0].lon = s.box.west - 0.01),
    'units[0].track[0].lon',
  );
  rejects((s) => (s.units[0].track[0].lat = null), 'units[0].track[0].lat');
});

test('the scenario fits inside the story that plays it', () => {
  assert.equal(EXERCISE_SAND_LATTICE_RECIPE.id, SAND_LATTICE_SCENE_ID);
  assert.deepEqual(EXERCISE_SAND_LATTICE_RECIPE.releaseLayerIds, [
    SIMULATED_EXERCISE_LAYER_ID,
  ]);
  assert.equal(
    EXERCISE_SAND_LATTICE_RECIPE.layers[SIMULATED_EXERCISE_LAYER_ID],
    true,
  );
  const sceneSec = EXERCISE_SAND_LATTICE_RECIPE.cameraPath.reduce(
    (sum, shot) => sum + shot.duration + shot.hold,
    0,
  );
  assert.ok(
    SAND_LATTICE.durationSec <= sceneSec,
    `scenario ${SAND_LATTICE.durationSec} s, scene ${sceneSec} s`,
  );
  assert.ok(
    EXERCISE_SAND_LATTICE_RECIPE.durationSec >= SAND_LATTICE.durationSec,
  );
});

// Where the exercise may stand (owner's framing): Indian side, at least 20 km
// east of the international boundary, clear of Pokhran, Jaisalmer and
// Barmer. Reference points are from OpenStreetMap (ODbL), read 2026-12-03:
// the boundary vertices nearest the box, and the three towns' place nodes.
// They document the margin; README.md says how it was measured.
const R_KM = 6371;
const rad = (d) => (d * Math.PI) / 180;
function km(a, b) {
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) *
      Math.cos(rad(b.lat)) *
      Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.sqrt(h));
}
const BOUNDARY_NEAREST = [
  { lat: 27.9597, lon: 71.8987 },
  { lat: 27.9708, lon: 71.9001 },
  { lat: 27.9576, lon: 71.8829 },
];
const TOWNS = {
  Pokhran: { lat: 26.92, lon: 71.92 },
  Jaisalmer: { lat: 26.912, lon: 70.912 },
  Barmer: { lat: 25.745, lon: 71.4 },
};

test('the exercise box stands well inside India, clear of the named towns', () => {
  const { west, south, east, north } = SAND_LATTICE.box;
  const corners = [
    { lat: south, lon: west },
    { lat: south, lon: east },
    { lat: north, lon: west },
    { lat: north, lon: east },
  ];
  const nearest = (point) => Math.min(...corners.map((c) => km(c, point)));
  for (const point of BOUNDARY_NEAREST)
    assert.ok(
      nearest(point) >= 100,
      `boundary ${nearest(point).toFixed(0)} km`,
    );
  for (const [name, point] of Object.entries(TOWNS))
    assert.ok(nearest(point) >= 100, `${name} ${nearest(point).toFixed(0)} km`);
  // Every camera of the story stands inside the box.
  for (const shot of EXERCISE_SAND_LATTICE_RECIPE.cameraPath) {
    assert.ok(shot.lat >= south && shot.lat <= north, shot.title);
    assert.ok(shot.lon >= west && shot.lon <= east, shot.title);
  }
});
