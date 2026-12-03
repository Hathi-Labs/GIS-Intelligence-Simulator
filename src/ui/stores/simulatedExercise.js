import { defineStore } from 'pinia';
import { presented } from './presented.js';

/**
 * The simulated exercise banner as its view renders it. The exercise layer
 * (src/layers/simulatedExercise/index.js, wired in
 * src/app/layers/simulatedExercise.js) presents it while its fictional
 * units are on the map, and null while they are not. The Story page
 * (SimulatedBanner.vue) shows the banner from it.
 */
export const useSimulatedExerciseStore = defineStore(
  'gev-simulated-exercise',
  () => {
    /** `{owner, scenarioId}` while the layer is on, or null. */
    const [banner, publish] = presented();

    return { banner, publish };
  },
);
