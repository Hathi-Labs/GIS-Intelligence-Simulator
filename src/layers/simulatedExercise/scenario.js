/**
 * The scenario file of a simulated exercise: its checks and its shipped
 * instance. Pure: no renderer, no catalogs, no network.
 *
 * A scenario is invented data (see ./README.md). It names its sides and
 * unit kinds from short closed lists, places every waypoint inside its
 * exercise box, and times them in the scene's own seconds. It carries no
 * text the page shows: the story's captions and the banner are the
 * application's own translated messages.
 * @module layers/simulatedExercise/scenario
 */
import sandLattice from './scenarios/sand-lattice.json' with { type: 'json' };

export const SCENARIO_SCHEMA = 1;
export const SCENARIO_SIDES = Object.freeze(['blue', 'red']);
export const SCENARIO_UNIT_KINDS = Object.freeze([
  'tank',
  'infantry',
  'apc',
  'artillery',
  'command',
]);
const MAX_UNITS = 64;
const MAX_WAYPOINTS = 64;
const ID = /^[a-z0-9][a-z0-9-]{0,47}$/;

/** A scenario file that does not pass; `path` names the offending field. */
export class ScenarioError extends Error {
  constructor(path, problem) {
    super(`${path}: ${problem}`);
    this.name = 'ScenarioError';
    this.path = path;
  }
}

const isObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = (value) => typeof value === 'number' && Number.isFinite(value);

function need(condition, path, problem) {
  if (!condition) throw new ScenarioError(path, problem);
}

function checkBox(box) {
  need(isObject(box), 'box', 'must be an object');
  const { west, south, east, north } = box;
  for (const [key, value, limit] of [
    ['west', west, 180],
    ['east', east, 180],
    ['south', south, 90],
    ['north', north, 90],
  ])
    need(
      finite(value) && Math.abs(value) <= limit,
      `box.${key}`,
      `must be a number within ±${limit}`,
    );
  need(west < east, 'box', 'west must be less than east');
  need(south < north, 'box', 'south must be less than north');
  return Object.freeze({ west, south, east, north });
}

function checkUnit(unit, index, box, durationSec, seen) {
  const path = `units[${index}]`;
  need(isObject(unit), path, 'must be an object');
  need(
    typeof unit.id === 'string' && ID.test(unit.id),
    `${path}.id`,
    'must be a short lower-case id',
  );
  need(!seen.has(unit.id), `${path}.id`, `repeats ${unit.id}`);
  seen.add(unit.id);
  need(
    SCENARIO_SIDES.includes(unit.side),
    `${path}.side`,
    `must be one of ${SCENARIO_SIDES.join(', ')}`,
  );
  need(
    SCENARIO_UNIT_KINDS.includes(unit.kind),
    `${path}.kind`,
    `must be one of ${SCENARIO_UNIT_KINDS.join(', ')}`,
  );
  if (unit.facingDeg !== undefined)
    need(
      finite(unit.facingDeg) && unit.facingDeg >= 0 && unit.facingDeg < 360,
      `${path}.facingDeg`,
      'must be degrees in [0, 360)',
    );
  need(
    Array.isArray(unit.track) &&
      unit.track.length > 0 &&
      unit.track.length <= MAX_WAYPOINTS,
    `${path}.track`,
    `must list 1 to ${MAX_WAYPOINTS} waypoints`,
  );
  let previous = -Infinity;
  const track = unit.track.map((point, i) => {
    const at = `${path}.track[${i}]`;
    need(isObject(point), at, 'must be an object');
    need(
      finite(point.t) && point.t >= 0 && point.t <= durationSec,
      `${at}.t`,
      `must be seconds in [0, ${durationSec}]`,
    );
    need(
      point.t > previous,
      `${at}.t`,
      'must be later than the waypoint before',
    );
    previous = point.t;
    need(
      finite(point.lat) && point.lat >= box.south && point.lat <= box.north,
      `${at}.lat`,
      'must lie inside the exercise box',
    );
    need(
      finite(point.lon) && point.lon >= box.west && point.lon <= box.east,
      `${at}.lon`,
      'must lie inside the exercise box',
    );
    return Object.freeze({ t: point.t, lat: point.lat, lon: point.lon });
  });
  return Object.freeze({
    id: unit.id,
    side: unit.side,
    kind: unit.kind,
    ...(unit.facingDeg !== undefined ? { facingDeg: unit.facingDeg } : {}),
    track: Object.freeze(track),
  });
}

/**
 * The scenario `raw` describes, checked and frozen; throws a ScenarioError
 * naming the first field that does not pass. A scenario must say it is
 * fictional (`"fictional": true`).
 * @param {unknown} raw Parsed JSON.
 * @returns {Readonly<{id: string, name: string, box: object, durationSec: number, units: ReadonlyArray<object>}>}
 */
export function validateScenario(raw) {
  need(isObject(raw), 'scenario', 'must be an object');
  need(raw.schema === SCENARIO_SCHEMA, 'schema', `must be ${SCENARIO_SCHEMA}`);
  need(
    raw.fictional === true,
    'fictional',
    'must be true: a scenario is invented data',
  );
  need(
    typeof raw.id === 'string' && ID.test(raw.id),
    'id',
    'must be a short lower-case id',
  );
  need(
    typeof raw.name === 'string' && raw.name.trim().length > 0,
    'name',
    'must be text',
  );
  const box = checkBox(raw.box);
  need(
    finite(raw.durationSec) && raw.durationSec > 0 && raw.durationSec <= 3600,
    'durationSec',
    'must be seconds in (0, 3600]',
  );
  need(
    Array.isArray(raw.units) &&
      raw.units.length > 0 &&
      raw.units.length <= MAX_UNITS,
    'units',
    `must list 1 to ${MAX_UNITS} units`,
  );
  const seen = new Set();
  const units = raw.units.map((unit, i) =>
    checkUnit(unit, i, box, raw.durationSec, seen),
  );
  return Object.freeze({
    id: raw.id,
    name: raw.name,
    box,
    durationSec: raw.durationSec,
    units: Object.freeze(units),
  });
}

/** Exercise Sand Lattice: fictional, self-authored (./scenarios/sand-lattice.json). */
export const SAND_LATTICE = validateScenario(sandLattice);
