/**
 * The simulated exercise layer: a fictional exercise's units, drawn on the
 * real terrain while the exercise's own scene plays.
 *
 * It reaches the renderer only through its draw port (`drawOf`) and asks
 * terrain heights through the height service. Positions follow the scene's
 * own clock (the director's `subscribeSceneClock`, filtered to this
 * layer's scene), so a seek and a run that plays to the same moment draw
 * every unit in the same place. While the scene runs, each clock tick (every
 * 50 ms) gives each icon a short straight motion segment on the renderer's
 * live clock, so the renderer moves it smoothly between ticks; paused,
 * seeking or stopped, each icon holds where the scene's time puts it.
 *
 * Every unit, route and timing is invented (./README.md). While on, the
 * layer publishes a banner presentation (`publishBanner`) so the page can
 * say so; off, it publishes null. Session-only: never in share links or
 * stored layer state, and absent from the Data Layers menu.
 * @module layers/simulatedExercise
 */
import { drawOf } from '../../render/rendererOf.js';
import { heightsOf } from '../../queries/heights.js';
import { fromDegrees } from '../../geo/ellipsoid.js';
import { SAND_LATTICE_SCENE_ID, SIMULATED_EXERCISE_LAYER_ID } from './model.js';
import { SAND_LATTICE } from './scenario.js';
import { stateAt, unitStateAt } from './tracks.js';
import { unitGlyph } from './glyphs.js';
export * from './model.js';

/** Each side's tint over the white glyphs. */
export const SIDE_COLORS = Object.freeze({ blue: '#4aa8ff', red: '#ff5a52' });
/** Trail halo: wide, low alpha — drawn first so the core sits on top. */
const TRAIL_HALO = Object.freeze({
  blue: { red: 0.29, green: 0.66, blue: 1.0, alpha: 0.18 },
  red: { red: 1.0, green: 0.35, blue: 0.32, alpha: 0.18 },
});
/** Trail core: narrow, full brightness. */
const TRAIL_CORE = Object.freeze({
  blue: { red: 0.29, green: 0.66, blue: 1.0, alpha: 0.85 },
  red: { red: 1.0, green: 0.35, blue: 0.32, alpha: 0.85 },
});
const ICON_PX = 28;
/** Metres above the sampled ground an icon stands. */
const LIFT_M = 4;
/** How far ahead of the scene's time a tick's motion segment runs, seconds. */
const LOOKAHEAD_SEC = 0.25;
/** Icons draw over terrain (dune crests) within this many metres of the eye. */
const OVER_DEPTH_M = 60000;
/** Trail sampling interval in scene seconds. */
const TRAIL_STEP_SEC = 2;
/** Halo width for heavy vehicles (tanks, APCs). */
const HALO_WIDTH_HEAVY = 10;
/** Halo width for light units. */
const HALO_WIDTH_LIGHT = 7;
/** Core width for heavy vehicles. */
const CORE_WIDTH_HEAVY = 3;
/** Core width for light units. */
const CORE_WIDTH_LIGHT = 2;

/** Each layer's draw set id is its own. */
let instances = 0;

/**
 * @param {object} [options]
 * @param {object} [options.scenario] A checked scenario (./scenario.js); Sand Lattice by default.
 * @param {string} [options.sceneId] The scene whose clock moves the units.
 * @param {(view: ?{owner: string, scenarioId: string}) => void} [options.publishBanner]
 *   Told the banner presentation when the layer turns on, and null when it turns off.
 * @param {() => number} [options.now] Wall time, epoch ms: what the draw set's
 *   `live` motion clock reads.
 */
export function createSimulatedExerciseLayer({
  scenario = SAND_LATTICE,
  sceneId = SAND_LATTICE_SCENE_ID,
  publishBanner = () => {},
  now = () => Date.now(),
} = {}) {
  let viewer = null;
  /** The units' icons while on; null while off. */
  let icons = null;
  /** The units' trail lines while on; null while off. */
  let trails = null;
  let enabled = false;
  let unsubscribeClock = null;
  /** The scene's latest clock reading, kept while off so enable draws at it. */
  let clock = { t: 0, moving: false };
  /** Ground heights per unit id, one per waypoint; null until sampled. */
  let grounds = null;
  /** Bumped on disable and destroy: a height answer from before is dropped. */
  let groundGeneration = 0;
  let drawn = [];
  let lastUpdate = null;

  const at = (state) =>
    fromDegrees(state.lon, state.lat, (state.height ?? 0) + LIFT_M);

  function isHeavy(kind) {
    return kind === 'tank' || kind === 'apc';
  }

  function drawTrails() {
    if (!trails || !enabled) return;
    const t = clock.t;
    if (t <= 0) {
      trails.upsert([]);
      return;
    }
    const items = [];
    for (const side of ['blue', 'red']) {
      const sideUnits = scenario.units.filter((u) => u.side === side);
      if (!sideUnits.length) continue;
      const heavyPositions = [];
      const heavyBreaks = [];
      const lightPositions = [];
      const lightBreaks = [];
      for (const unit of sideUnits) {
        const positions = isHeavy(unit.kind) ? heavyPositions : lightPositions;
        const breaks = isHeavy(unit.kind) ? heavyBreaks : lightBreaks;
        if (positions.length > 0) breaks.push(positions.length);
        const ground = grounds?.get(unit.id) ?? null;
        const maxT = Math.min(t, scenario.durationSec);
        for (let s = 0; s <= maxT; s += TRAIL_STEP_SEC) {
          const st = unitStateAt(unit, s, ground);
          positions.push(fromDegrees(st.lon, st.lat, (st.height ?? 0) + 1));
        }
        if (maxT % TRAIL_STEP_SEC !== 0) {
          const st = unitStateAt(unit, maxT, ground);
          positions.push(fromDegrees(st.lon, st.lat, (st.height ?? 0) + 1));
        }
      }
      for (const [tag, positions, breaks, haloW, coreW] of [
        [
          'heavy',
          heavyPositions,
          heavyBreaks,
          HALO_WIDTH_HEAVY,
          CORE_WIDTH_HEAVY,
        ],
        [
          'light',
          lightPositions,
          lightBreaks,
          HALO_WIDTH_LIGHT,
          CORE_WIDTH_LIGHT,
        ],
      ]) {
        if (positions.length <= 1) continue;
        const brk = breaks.length ? breaks : undefined;
        items.push({
          id: `${SIMULATED_EXERCISE_LAYER_ID}:trail:${side}:${tag}:halo`,
          positions,
          breaks: brk,
          widthPx: haloW,
          mode: 'draped',
          style: { kind: 'solid', color: TRAIL_HALO[side] },
          pickable: false,
        });
        items.push({
          id: `${SIMULATED_EXERCISE_LAYER_ID}:trail:${side}:${tag}:core`,
          positions,
          breaks: brk,
          widthPx: coreW,
          mode: 'draped',
          style: { kind: 'solid', color: TRAIL_CORE[side] },
          pickable: false,
        });
      }
    }
    // Axes of advance: dashed lines from each force's centroid start to end.
    const centroid = (units, idx) => {
      const pts = units.map(
        (u) => u.track[idx === -1 ? u.track.length - 1 : idx],
      );
      const lat = pts.reduce((s, p) => s + p.lat, 0) / pts.length;
      const lon = pts.reduce((s, p) => s + p.lon, 0) / pts.length;
      return { lat, lon };
    };
    for (const side of ['blue', 'red']) {
      const units = scenario.units.filter((u) => u.side === side);
      if (units.length < 2) continue;
      const start = centroid(units, 0);
      const end = centroid(units, -1);
      items.push({
        id: `${SIMULATED_EXERCISE_LAYER_ID}:axis:${side}`,
        positions: [
          fromDegrees(start.lon, start.lat, 2),
          fromDegrees(end.lon, end.lat, 2),
        ],
        widthPx: 2,
        mode: 'draped',
        style: {
          kind: 'dash',
          color: TRAIL_CORE[side],
          dashLengthPx: 12,
          gapLengthPx: 8,
        },
        pickable: false,
      });
    }

    // FEBA: a line between the closest blue and red unit centroids at time t.
    const blueUnits = scenario.units.filter((u) => u.side === 'blue');
    const redUnits = scenario.units.filter((u) => u.side === 'red');
    if (blueUnits.length && redUnits.length) {
      const blueC = centroid(blueUnits, -1);
      const redC = centroid(redUnits, -1);
      const bNow = { lat: 0, lon: 0 };
      const rNow = { lat: 0, lon: 0 };
      for (const u of blueUnits) {
        const st = unitStateAt(
          u,
          Math.min(t, scenario.durationSec),
          grounds?.get(u.id) ?? null,
        );
        bNow.lat += st.lat;
        bNow.lon += st.lon;
      }
      bNow.lat /= blueUnits.length;
      bNow.lon /= blueUnits.length;
      for (const u of redUnits) {
        const st = unitStateAt(
          u,
          Math.min(t, scenario.durationSec),
          grounds?.get(u.id) ?? null,
        );
        rNow.lat += st.lat;
        rNow.lon += st.lon;
      }
      rNow.lat /= redUnits.length;
      rNow.lon /= redUnits.length;
      const midLat = (bNow.lat + rNow.lat) / 2;
      const midLon = (bNow.lon + rNow.lon) / 2;
      const perpLat = -(rNow.lon - bNow.lon);
      const perpLon = rNow.lat - bNow.lat;
      const scale = 0.04;
      items.push({
        id: `${SIMULATED_EXERCISE_LAYER_ID}:feba`,
        positions: [
          fromDegrees(midLon - perpLon * scale, midLat - perpLat * scale, 2),
          fromDegrees(midLon + perpLon * scale, midLat + perpLat * scale, 2),
        ],
        widthPx: 2,
        mode: 'draped',
        style: {
          kind: 'dash',
          color: { red: 1.0, green: 0.75, blue: 0.0, alpha: 0.7 },
          dashLengthPx: 8,
          gapLengthPx: 6,
        },
        pickable: false,
      });
    }

    trails.upsert(items);
  }

  function draw() {
    if (!icons || !enabled) return;
    const states = stateAt(scenario, clock.t, grounds);
    const ahead = clock.moving
      ? stateAt(scenario, clock.t + LOOKAHEAD_SEC, grounds)
      : null;
    const t0 = now();
    const items = states.map((state, i) => {
      const pos = at(state);
      const next = ahead?.[i];
      const moves = next && (next.lat !== state.lat || next.lon !== state.lon);
      return {
        id: `${SIMULATED_EXERCISE_LAYER_ID}:${state.id}`,
        pos,
        height: 'absolute',
        image: unitGlyph(state.kind),
        size: [ICON_PX, ICON_PX],
        color: SIDE_COLORS[state.side],
        rotationMode: 'course',
        course: state.courseDeg,
        motion: moves
          ? {
              kind: 'lerp',
              from: pos,
              to: at(next),
              t0,
              t1: t0 + LOOKAHEAD_SEC * 1000,
              course0Deg: state.courseDeg,
              courseSlopeDeg: 0,
            }
          : { kind: 'hold', courseDeg: state.courseDeg },
        disableDepthTest: OVER_DEPTH_M,
        pickable: false,
      };
    });
    icons.upsert(items);
    drawTrails();
    drawn = states;
    lastUpdate = Date.now();
  }

  /**
   * Terrain heights under every waypoint, asked once. The bare ellipsoid
   * answers none (`ellipsoidMisses`): then the units stand at height 0 and
   * the next enable asks again.
   */
  async function sampleGround() {
    if (grounds || !viewer) return;
    const generation = ++groundGeneration;
    const points = scenario.units.flatMap((unit) =>
      unit.track.map(({ lat, lon }) => ({ lat, lon })),
    );
    let heights;
    try {
      heights = await heightsOf(viewer).batch(points, {
        against: 'terrain',
        ellipsoidMisses: true,
      });
    } catch {
      return;
    }
    if (generation !== groundGeneration || !enabled) return;
    if (!heights.some(Number.isFinite)) return;
    const next = new Map();
    let k = 0;
    for (const unit of scenario.units)
      next.set(
        unit.id,
        Object.freeze(
          unit.track.map(() => {
            const h = heights[k++];
            return Number.isFinite(h) ? h : null;
          }),
        ),
      );
    grounds = next;
    draw();
  }

  function attachSceneController(controller) {
    unsubscribeClock?.();
    unsubscribeClock = null;
    if (typeof controller?.subscribeSceneClock !== 'function') return;
    unsubscribeClock = controller.subscribeSceneClock((snapshot) => {
      if (!snapshot || snapshot.sceneId !== sceneId) return;
      const t = Number(snapshot.sceneElapsedSec);
      clock = {
        t: Number.isFinite(t) ? t : 0,
        moving:
          snapshot.running === true &&
          snapshot.seeking !== true &&
          snapshot.stopped !== true,
      };
      draw();
    });
  }

  function disable() {
    enabled = false;
    groundGeneration += 1;
    icons?.dispose();
    icons = null;
    trails?.dispose();
    trails = null;
    drawn = [];
    publishBanner(null);
    return true;
  }

  return {
    id: SIMULATED_EXERCISE_LAYER_ID,
    name: 'Simulated Exercise',
    showInTogglePanel: false,
    icon: '◇',
    source: scenario.name,
    updateInterval: 0,

    init(nextViewer) {
      viewer = nextViewer;
    },

    enable() {
      if (!viewer) return false;
      enabled = true;
      const inst = ++instances;
      icons ??= drawOf(viewer).icons({
        id: `${SIMULATED_EXERCISE_LAYER_ID}:${inst}:icons`,
        horizonCull: true,
        pickable: false,
        motionClock: { kind: 'live', delayMs: 0 },
      });
      trails ??= drawOf(viewer).lines({
        id: `${SIMULATED_EXERCISE_LAYER_ID}:${inst}:trails`,
        pickable: false,
      });
      publishBanner({
        owner: SIMULATED_EXERCISE_LAYER_ID,
        scenarioId: scenario.id,
      });
      draw();
      sampleGround();
      return true;
    },

    disable,

    /** Nothing to poll: the scene's clock moves the units. */
    async update() {
      return true;
    },

    destroy() {
      disable();
      unsubscribeClock?.();
      unsubscribeClock = null;
      viewer = null;
      grounds = null;
    },

    attachSceneController,

    getStats() {
      return {
        count: enabled ? drawn.length : 0,
        lastUpdate,
        error: null,
      };
    },

    /** What browser probes read: the units as last drawn, and the sampled ground. */
    testing: {
      units: () => drawn.map((state) => ({ ...state })),
      grounds: () => (grounds ? Object.fromEntries(grounds) : null),
      clock: () => ({ ...clock }),
      setId: () => icons?.id ?? null,
      trailSetId: () => trails?.id ?? null,
    },
  };
}
