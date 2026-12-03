/**
 * Names the simulated exercise shares with its scene recipe and the
 * application wiring. Pure: no renderer, no catalogs.
 * @module layers/simulatedExercise/model
 */

/** The layer that draws a fictional exercise's units. Local-only: never shared. */
export const SIMULATED_EXERCISE_LAYER_ID = 'simulated-exercise';

/** The built-in scene (and Story) that plays Exercise Sand Lattice. */
export const SAND_LATTICE_SCENE_ID = 'exercise-sand-lattice';

/** The Story that scene lists as (src/stories/catalog.js names shipped stories `gev:<scene id>`). */
export const SAND_LATTICE_STORY_ID = `gev:${SAND_LATTICE_SCENE_ID}`;
