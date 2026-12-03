<script setup>
import { t } from '../../../i18n/index.js';
import { useSimulatedExerciseStore } from '../../stores/simulatedExercise.js';

/**
 * Says the units on the map are fictional, for as long as the simulated
 * exercise layer draws them (src/layers/simulatedExercise): the layer
 * presents the banner while it is on and withdraws it when it goes off.
 */
const store = useSimulatedExerciseStore();
</script>

<template>
  <div
    v-if="store.banner"
    id="ovSimulated"
    class="ov ov-simulated"
    role="status"
    >{{ t('Simulated exercise · fictional units and data') }}</div
  >
</template>
