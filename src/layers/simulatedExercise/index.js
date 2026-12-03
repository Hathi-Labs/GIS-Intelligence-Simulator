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
import { stateAt } from './tracks.js';
import { unitGlyph } from './glyphs.js';
export * from './model.js';

/** Each side's tint over the white glyphs. */
export const SIDE_COLORS = Object.freeze({ blue: '#4aa8ff', red: '#ff5a52' });
const ICON_PX = 28;
/** Metres above the sampled ground an icon stands. */
const LIFT_M = 4;
/** How far ahead of the scene's time a tick's motion segment runs, seconds. */
const LOOKAHEAD_SEC = 0.25;
/** Icons draw over terrain (dune crests) within this many metres of the eye. */
const OVER_DEPTH_M = 60000;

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
        // Shot progress while paused publishes `running: false` as its
        // time moves: those readings hold.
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
    drawn = [];
    publishBanner(null);
    return true;
  }

  return {
    id: SIMULATED_EXERCISE_LAYER_ID,
    name: 'Simulated Exercise',
    // Scene-owned: registered for its story, without a Data Layers row.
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
      icons ??= drawOf(viewer).icons({
        id: `${SIMULATED_EXERCISE_LAYER_ID}:${++instances}:icons`,
        horizonCull: true,
        pickable: false,
        motionClock: { kind: 'live', delayMs: 0 },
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
    },
  };
}
