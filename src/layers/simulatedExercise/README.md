# Simulated exercise layer

**Everything this layer draws is fictional.** "Exercise Sand Lattice", "Blue
Force", "Red Force", every unit, position, route and timing in
`scenarios/sand-lattice.json` are invented and self-authored by Hathi Labs for
an internal, non-commercial demo. They describe no real operation, event,
unit, location or installation. Only the terrain and the imagery under the
units are real; the layer fetches nothing.

The layer plays one scenario as the Story "Exercise Sand Lattice (simulated)"
(`src/scenes/exerciseRecipe.js`). While it is on, the Story page shows a
"Simulated exercise · fictional units and data" banner, and the story's first
caption says the exercise and its units are fictional.

## Files

| File | What it owns |
| --- | --- |
| `model.js` | The layer, scene and story ids the wiring shares (the recipe spells them out; `scenario.test.mjs` holds them equal) |
| `scenario.js` | The scenario checks (`validateScenario`) and the shipped scenario |
| `scenarios/sand-lattice.json` | The scenario: exercise box, units and their timed waypoints |
| `tracks.js` | Where each unit is at a scene second (`stateAt`); pure |
| `glyphs.js` | Plan-view tank and infantry glyphs, tinted by side |
| `index.js` | The layer: icons through the draw port, moved by the scene clock |

## The scenario file

`schema` 1, `"fictional": true` (required), an `id`, a `name`, the exercise
`box` (degrees), `durationSec`, and `units`. A unit has an `id`, a `side`
(`blue` or `red`), a `kind` (`tank` or `infantry`), an optional `facingDeg`,
and a `track` of waypoints `{t, lat, lon}`, `t` in the scene's own seconds,
strictly increasing, every waypoint inside the box. A unit moves in a straight
line at an even pace between waypoints and holds before the first, after the
last, and between two waypoints at one place; a unit of one waypoint never
moves. The file carries no text the page shows.

## Where the box is, and why

The box is 27.19–27.31° N, 73.11–73.24° E (about 13 × 13 km), in open Thar
desert in Rajasthan, on the Indian side. Measured on 2026-12-03 against
OpenStreetMap (ODbL), with great-circle distances from a 7 × 7 grid over the
box:

- the India–Pakistan boundary (`admin_level=2` ways named "India - Pakistan"):
  at least 139 km to the north-west;
- Pokhran 122 km, Jaisalmer 220 km, Barmer 234 km (town nodes);
- the nearest feature tagged `military=*` or `landuse=military` at least 79 km;
  the nearest aerodrome (a civil airstrip) 46 km; the nearest town 21 km;
- no village, hamlet or primary/secondary road mapped inside the box.

OpenStreetMap can be incomplete there, and these are straight-line figures.
The Esri imagery of the box shows rain-fed fields, tracks and scattered
homesteads rather than open dunes; OpenStreetMap maps none of them as a
settlement. The story draws no boundary and labels no place.

`scenario.test.mjs` keeps the box clear of the boundary points nearest it and
of the three towns, and keeps every waypoint and every story camera inside the
box.
