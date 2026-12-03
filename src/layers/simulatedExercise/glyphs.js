/**
 * Plan-view glyphs for a simulated exercise's units, as SVG.
 *
 * Same house language as `src/data/aircraftIcons.js` and
 * `src/data/transitIcons.js`: a 96-unit viewBox with the glyph centred at
 * (48,48), front toward -Y so an icon drawn along its course turns the
 * whole glyph, filled WHITE with a dark hairline edge so the draw item's
 * `color` tints it (blue or red by side). No glyph carries a colour of its
 * own. Each kind has a distinct outline, recognisable at icon size by shape
 * and not only by colour: a tank is a hull between two track strips under a
 * round turret; infantry is a wedge of three figures seen from above.
 * @module layers/simulatedExercise/glyphs
 */

const EDGE = '#0b0f14';
const open = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><g fill="#fff" stroke="${EDGE}" stroke-width="3" stroke-linejoin="round">`;
const close = '</g></svg>';

const TANK =
  open +
  '<rect x="16" y="18" width="16" height="66" rx="4"/>' +
  '<rect x="64" y="18" width="16" height="66" rx="4"/>' +
  '<rect x="27" y="22" width="42" height="58" rx="6"/>' +
  '<rect x="45" y="10" width="6" height="34" rx="2"/>' +
  '<circle cx="48" cy="54" r="14"/>' +
  close;

/** One figure from above: shoulders, then the helmet over them. */
const figure = (x, y) =>
  `<ellipse cx="${x}" cy="${y}" rx="12" ry="8"/><circle cx="${x}" cy="${y - 1}" r="6.5"/>`;

const INFANTRY =
  open + figure(48, 26) + figure(28, 62) + figure(68, 62) + close;

const APC =
  open +
  '<rect x="20" y="20" width="56" height="56" rx="8"/>' +
  '<rect x="44" y="12" width="8" height="24" rx="3"/>' +
  '<circle cx="48" cy="48" r="10"/>' +
  close;

const ARTILLERY =
  open +
  '<circle cx="48" cy="52" r="20"/>' +
  '<rect x="44" y="8" width="8" height="38" rx="3"/>' +
  '<circle cx="48" cy="52" r="8"/>' +
  close;

const COMMAND =
  open +
  '<polygon points="48,10 60,38 88,42 68,60 72,88 48,74 24,88 28,60 8,42 36,38"/>' +
  close;

const GLYPHS = Object.freeze({
  tank: Object.freeze({ svg: TANK }),
  infantry: Object.freeze({ svg: INFANTRY }),
  apc: Object.freeze({ svg: APC }),
  artillery: Object.freeze({ svg: ARTILLERY }),
  command: Object.freeze({ svg: COMMAND }),
});

/**
 * The image a unit of `kind` draws (an `ImageRef` of the draw port).
 * @param {'tank'|'infantry'|'apc'|'artillery'|'command'} kind
 * @returns {{svg: string}}
 */
export function unitGlyph(kind) {
  return GLYPHS[kind] ?? GLYPHS.tank;
}
