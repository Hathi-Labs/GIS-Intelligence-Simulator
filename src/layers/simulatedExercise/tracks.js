/**
 * Where each unit of a simulated exercise is at a moment of its scene.
 * Pure: no renderer, no clock of its own.
 *
 * `t` is the scene's own seconds (the director clock's `sceneElapsedSec`),
 * so a seek and a run that plays up to the same moment put every unit in the
 * same place. A unit moves in a straight line, at an even pace, between two
 * waypoints, and holds before its first waypoint, after its last, and while
 * two waypoints in a row share a place. A unit of one waypoint never moves.
 * @module layers/simulatedExercise/tracks
 */

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

/** Degrees clockwise from north from `a` to `b` (short distances), or null when they coincide. */
export function courseBetween(a, b) {
  const dLat = b.lat - a.lat;
  const dLon =
    (b.lon - a.lon) * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  if (Math.abs(dLat) < 1e-12 && Math.abs(dLon) < 1e-12) return null;
  return ((Math.atan2(dLon, dLat) * 180) / Math.PI + 360) % 360;
}

/**
 * The course a unit faces on each leg: the leg's own, or, on a leg where it
 * holds, the one it last moved along (its `facingDeg`, else its first
 * move's, before it has moved).
 */
function legCourses(unit) {
  const track = unit.track;
  const own = track.slice(1).map((point, i) => courseBetween(track[i], point));
  let course = unit.facingDeg ?? own.find((c) => c !== null) ?? 0;
  const first = course;
  const legs = own.map((c) => (course = c ?? course));
  return { first, legs };
}

const coursesByUnit = new WeakMap();
function coursesOf(unit) {
  let courses = coursesByUnit.get(unit);
  if (!courses) {
    courses = legCourses(unit);
    coursesByUnit.set(unit, courses);
  }
  return courses;
}

/**
 * One unit at scene second `tSec`. `ground` (optional) holds a ground height,
 * metres, per waypoint (null where unknown); the height between two
 * waypoints is read along the leg.
 * @param {{id: string, side: string, kind: string, facingDeg?: number, track: ReadonlyArray<{t: number, lat: number, lon: number}>}} unit
 * @param {number} tSec
 * @param {ReadonlyArray<number|null>} [ground]
 * @returns {{id: string, side: string, kind: string, lat: number, lon: number, height: number|null, courseDeg: number, moving: boolean}}
 */
export function unitStateAt(unit, tSec, ground = null) {
  const track = unit.track;
  const { first, legs } = coursesOf(unit);
  const last = track.length - 1;
  const t = Number.isFinite(tSec) ? tSec : 0;
  const heightAt = (i) => {
    const h = ground?.[i];
    return Number.isFinite(h) ? h : null;
  };
  const at = (i, courseDeg) => ({
    id: unit.id,
    side: unit.side,
    kind: unit.kind,
    lat: track[i].lat,
    lon: track[i].lon,
    height: heightAt(i),
    courseDeg,
    moving: false,
  });
  if (last === 0 || t <= track[0].t) return at(0, first);
  if (t >= track[last].t) return at(last, legs[last - 1]);
  let i = 0;
  while (i < last - 1 && track[i + 1].t <= t) i += 1;
  const a = track[i];
  const b = track[i + 1];
  const f = clamp((t - a.t) / (b.t - a.t), 0, 1);
  const ha = heightAt(i);
  const hb = heightAt(i + 1);
  return {
    id: unit.id,
    side: unit.side,
    kind: unit.kind,
    lat: a.lat + (b.lat - a.lat) * f,
    lon: a.lon + (b.lon - a.lon) * f,
    height: ha !== null && hb !== null ? ha + (hb - ha) * f : (ha ?? hb),
    courseDeg: legs[i],
    moving: a.lat !== b.lat || a.lon !== b.lon,
  };
}

/**
 * Every unit of `scenario` at scene second `tSec`, in the scenario's order.
 * `grounds` (optional) maps a unit id to its waypoints' ground heights.
 * @param {{units: ReadonlyArray<object>}} scenario
 * @param {number} tSec
 * @param {Map<string, ReadonlyArray<number|null>>} [grounds]
 */
export function stateAt(scenario, tSec, grounds = null) {
  return scenario.units.map((unit) =>
    unitStateAt(unit, tSec, grounds?.get(unit.id) ?? null),
  );
}

/** The scene second a scenario's last unit stops moving. */
export function scenarioEndSec(scenario) {
  return Math.max(...scenario.units.map((unit) => unit.track.at(-1).t));
}
