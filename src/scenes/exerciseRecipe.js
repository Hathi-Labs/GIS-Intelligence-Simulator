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
  durationSec: 180,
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
    mapStack: 'photoreal',
  },
  installAlongsideSceneId: 'bhote-koshi-nepal-scene',
  installAlongsideFallbackSceneId: 'flights-radar',
  // 8 chapters over 180 seconds: cinematic low cameras on 3D terrain.
  cameraPath: [
    {
      title: msg('Exercise area overview'),
      lat: 27.25,
      lon: 73.175,
      alt: 20000,
      heading: 0,
      pitch: -85,
      roll: 0,
      duration: 4,
      hold: 14,
    },
    {
      title: msg('Blue Force staging area'),
      lat: 27.195,
      lon: 73.12,
      alt: 1200,
      heading: 45,
      pitch: -25,
      roll: 0,
      duration: 3,
      hold: 17,
    },
    {
      title: msg('Armour advances north-east'),
      lat: 27.215,
      lon: 73.14,
      alt: 600,
      heading: 50,
      pitch: -18,
      roll: 0,
      duration: 4,
      hold: 20,
    },
    {
      title: msg('Red Force defensive line'),
      lat: 27.295,
      lon: 73.22,
      alt: 1000,
      heading: 210,
      pitch: -28,
      roll: 0,
      duration: 4,
      hold: 18,
    },
    {
      title: msg('Forces converge'),
      lat: 27.25,
      lon: 73.18,
      alt: 800,
      heading: 30,
      pitch: -22,
      roll: 0,
      duration: 4,
      hold: 22,
    },
    {
      title: msg('Red Force repositions east'),
      lat: 27.285,
      lon: 73.215,
      alt: 1500,
      heading: 240,
      pitch: -32,
      roll: 0,
      duration: 3,
      hold: 17,
    },
    {
      title: msg('Wide tactical view'),
      lat: 27.24,
      lon: 73.17,
      alt: 4000,
      heading: 15,
      pitch: -45,
      roll: 0,
      duration: 4,
      hold: 20,
    },
    {
      title: msg('Exercise concludes'),
      lat: 27.25,
      lon: 73.175,
      alt: 12000,
      heading: 0,
      pitch: -60,
      roll: 0,
      duration: 4,
      hold: 22,
    },
  ],
});
