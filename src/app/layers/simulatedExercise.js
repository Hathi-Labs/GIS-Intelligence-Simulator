import { createSimulatedExerciseLayer } from '../../layers/simulatedExercise/index.js';
import { useSimulatedExerciseStore } from '../../ui/stores/simulatedExercise.js';
import { applicationPinia } from '../../ui/vueRuntime.js';

/**
 * Wire the fictional exercise layer into the application catalog: its
 * banner presentation goes to the Story page's store.
 */
export function createApplicationSimulatedExercise(options = {}) {
  return createSimulatedExerciseLayer({
    publishBanner: (view) =>
      useSimulatedExerciseStore(applicationPinia()).publish(view),
    ...options,
  });
}
