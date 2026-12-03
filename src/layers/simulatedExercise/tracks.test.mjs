import assert from 'node:assert/strict';
import test from 'node:test';
import { SAND_LATTICE, validateScenario } from './scenario.js';
import {
  courseBetween,
  scenarioEndSec,
  stateAt,
  unitStateAt,
} from './tracks.js';

const scenario = validateScenario({
  schema: 1,
  id: 'tracks-fixture',
  name: 'Fixture',
  fictional: true,
  box: { west: 10, south: 20, east: 11, north: 21 },
  durationSec: 30,
  units: [
    {
      id: 'mover',
      side: 'blue',
      kind: 'tank',
      track: [
        { t: 2, lat: 20.1, lon: 10.1 },
        { t: 10, lat: 20.5, lon: 10.1 },
        { t: 14, lat: 20.5, lon: 10.1 },
        { t: 20, lat: 20.5, lon: 10.7 },
      ],
    },
    {
      id: 'post',
      side: 'red',
      kind: 'infantry',
      facingDeg: 200,
      track: [{ t: 0, lat: 20.9, lon: 10.9 }],
    },
  ],
});
const byId = (states) => Object.fromEntries(states.map((s) => [s.id, s]));

test('a seek lands every unit where playing up to that moment does', () => {
  for (const target of [
    0,
    3.37,
    9.99,
    12.5,
    17.04,
    26,
    SAND_LATTICE.durationSec,
  ]) {
    // Played: the director clock's 50 ms ticks, then the one on the target.
    for (let k = 0; k * 0.05 < target; k++) stateAt(SAND_LATTICE, k * 0.05);
    const played = stateAt(SAND_LATTICE, target);
    // Seeked: straight there from the end of the scene.
    stateAt(SAND_LATTICE, SAND_LATTICE.durationSec);
    const seeked = stateAt(SAND_LATTICE, target);
    assert.deepEqual(seeked, played, `t=${target}`);
    // And the same after going past it and coming back.
    stateAt(SAND_LATTICE, target + 20);
    assert.deepEqual(stateAt(SAND_LATTICE, target), seeked);
  }
  const a = byId(stateAt(scenario, 6)).mover;
  assert.ok(Math.abs(a.lat - 20.3) < 1e-12, 'halfway along its first leg');
  assert.equal(a.lon, 10.1);
  assert.equal(a.moving, true);
});

test('positions clamp before the first waypoint and after the last', () => {
  const early = byId(stateAt(scenario, -5)).mover;
  const start = byId(stateAt(scenario, 2)).mover;
  assert.deepEqual(early, byId(stateAt(scenario, 0)).mover);
  assert.equal(early.lat, 20.1);
  assert.equal(early.lon, 10.1);
  assert.equal(early.moving, false);
  assert.deepEqual(early, start);
  const late = byId(stateAt(scenario, 1e6)).mover;
  assert.deepEqual(late, byId(stateAt(scenario, 20)).mover);
  assert.equal(late.lat, 20.5);
  assert.equal(late.lon, 10.7);
  assert.equal(late.moving, false);
  assert.deepEqual(
    byId(stateAt(scenario, Number.NaN)).mover,
    early,
    'a time that is not a number reads as the start',
  );
});

test('a unit of one waypoint, and a leg between equal places, hold', () => {
  for (const t of [0, 5, 13, 29, 400]) {
    const post = byId(stateAt(scenario, t)).post;
    assert.equal(post.lat, 20.9);
    assert.equal(post.lon, 10.9);
    assert.equal(post.courseDeg, 200, 'it keeps facing its facingDeg');
    assert.equal(post.moving, false);
  }
  const held = [10, 11, 13.9].map((t) => byId(stateAt(scenario, t)).mover);
  for (const s of held) {
    assert.equal(s.lat, 20.5);
    assert.equal(s.lon, 10.1);
    assert.equal(s.courseDeg, 0, 'it faces the way it last moved (north)');
  }
  assert.equal(held[1].moving, false);
  const east = byId(stateAt(scenario, 17)).mover;
  assert.ok(Math.abs(east.courseDeg - 90) < 1e-9, 'then turns east');
});

test('heights follow the waypoints given, and are null where unknown', () => {
  const unit = scenario.units[0];
  assert.equal(unitStateAt(unit, 6).height, null);
  const mid = unitStateAt(unit, 6, [100, 140, 140, 120]);
  assert.equal(mid.height, 120);
  assert.equal(unitStateAt(unit, 6, [100, null, 1, 1]).height, 100);
  assert.equal(unitStateAt(unit, 25, [100, 140, 140, 120]).height, 120);
});

test('course reads clockwise from north', () => {
  const o = { lat: 0, lon: 0 };
  assert.equal(courseBetween(o, { lat: 1, lon: 0 }), 0);
  assert.ok(Math.abs(courseBetween(o, { lat: 0, lon: 1 }) - 90) < 1e-9);
  assert.ok(Math.abs(courseBetween(o, { lat: -1, lon: 0 }) - 180) < 1e-9);
  assert.ok(Math.abs(courseBetween(o, { lat: 0, lon: -1 }) - 270) < 1e-9);
  assert.equal(courseBetween(o, o), null);
});

test('the shipped scenario ends no later than it says', () => {
  assert.ok(scenarioEndSec(SAND_LATTICE) <= SAND_LATTICE.durationSec);
  assert.equal(scenarioEndSec(scenario), 20);
});
