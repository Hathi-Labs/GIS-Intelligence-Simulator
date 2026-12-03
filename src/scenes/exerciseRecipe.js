/**
 * Exercise Sand Lattice: a fictional training exercise played as a Story,
 * for an internal demo. Its units, routes and timings are invented
 * (src/layers/simulatedExercise/README.md); only the terrain and imagery
 * under them are real.
 *
 * The scene turns on the simulated exercise layer and no live feed. It
 * turns off the live layers that would put real aircraft or mapped military
 * sites into a fictional exercise; a shipped recipe touches at most four
 * layers (scenePolicy.test.mjs), so vessels, traffic and Global Context are
 * left as the person had them. Each layer it turns off has a share-link
 * token, so leaving the story restores what the person had on
 * (src/stories/controller.js restoreShareState). Every camera stands inside
 * the exercise box.
 */
import { msg } from '../i18n/index.js';

// Spelled out, as every recipe names its layers, so scenes do not import
// from a layer family; scenario.test.mjs holds them equal to
// src/layers/simulatedExercise/model.js.
const SAND_LATTICE_SCENE_ID = 'exercise-sand-lattice';
const SIMULATED_EXERCISE_LAYER_ID = 'simulated-exercise';

/** Live layers the story turns off while it plays (each restored on exit). */
export const EXERCISE_LIVE_LAYERS_OFF = Object.freeze([
  'flights',
  'military',
  'military-installations',
]);

export const EXERCISE_SAND_LATTICE_RECIPE = Object.freeze({
  id: SAND_LATTICE_SCENE_ID,
  version: 1,
  title: msg('Exercise Sand Lattice (simulated)'),
  durationSec: 72,
  style: 'normal',
  ui: { hidePanels: true, hudMode: 'minimal', safeFrame: '16:9' },
  layers: Object.freeze({
    [SIMULATED_EXERCISE_LAYER_ID]: true,
    ...Object.fromEntries(EXERCISE_LIVE_LAYERS_OFF.map((id) => [id, false])),
  }),
  releaseLayerIds: [SIMULATED_EXERCISE_LAYER_ID],
  post: {
    bloom: 0,
    sharpen: true,
    detectionMode: 'OFF',
    mapStack: 'esri-imagery',
  },
  // Installed beside the Nepal scene in a saved project (or the flights
  // radar, in one without it); a new project has it from the start.
  installAlongsideSceneId: 'bhote-koshi-nepal-scene',
  installAlongsideFallbackSceneId: 'flights-radar',
  // Chapters: the area, Blue Force's advance, Red Force holding and
  // repositioning, then both regrouping. 16 + 20 + 20 + 16 = 72 s, the
  // scenario's own length (scenarios/sand-lattice.json).
  cameraPath: [
    {
      title: msg('Exercise area'),
      lat: 27.25,
      lon: 73.175,
      alt: 26000,
      heading: 0,
      pitch: -90,
      roll: 0,
      duration: 6,
      hold: 10,
    },
    {
      title: msg('Blue Force advances'),
      lat: 27.196,
      lon: 73.126,
      alt: 5200,
      heading: 40,
      pitch: -45,
      roll: 0,
      duration: 4,
      hold: 16,
    },
    {
      title: msg('Red Force holds, then repositions'),
      lat: 27.305,
      lon: 73.235,
      alt: 4800,
      heading: 225,
      pitch: -48,
      roll: 0,
      duration: 4,
      hold: 16,
    },
    {
      title: msg('Both forces regroup'),
      lat: 27.226,
      lon: 73.176,
      alt: 9000,
      heading: 20,
      pitch: -60,
      roll: 0,
      duration: 4,
      hold: 12,
    },
  ],
});
