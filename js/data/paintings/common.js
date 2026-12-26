// What all practice paintings share: the taped frame, pencil lines, and how dark something looks.
import { PAPER } from '../../pigments.js';

export const F = [48, 44, 976, 724], X0 = F[0] + 24, X1 = F[2] - 24;                         // inside the tape; X0 and X1 leave a margin for measuring
/** 0 at a, 1 at b, smooth between. */
export const rise = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Points `down` cells below the line y = line(x), for a stroke from tape to tape. */
export const along = (line, down, x0 = F[0] - 6, x1 = F[2] + 6) => { const p = []; for (let x = x0; x < x1; x += 24) p.push([x, line(x) + down]); return [...p, [x1, line(x1) + down]]; };
/** The line itself, for the pencil. */
export const points = (line, x0 = F[0], x1 = F[2]) => along(line, 0, x0, x1);
/** A stroke from tape to tape at one height. */
export const across = (y, x0 = F[0] - 6, x1 = F[2] + 6) => [[x0, y], [x1, y]];

const light = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** How dark a box looks on the finished sheet, whatever its colour: 0 is bare paper. (Tone would count yellow as dark.) */
export const darkness = (sheet, box) => -Math.log10(light(sheet.colour(box)) / light(PAPER));
/** The same just below a ridge. */
export const depth = (sheet, line) => sheet.along((b) => darkness(sheet, b), line, 16, 44, X0, X1);
/** Darkness of small squares in a box, darkest first. */
export const darks = (sheet, [x0, y0, x1, y1], size = 3) => { const v = []; for (let y = y0; y + size <= y1; y += size) for (let x = x0; x + size <= x1; x += size) v.push(darkness(sheet, [x, y, x + size, y + size])); return v.sort((a, b) => b - a); };
/** Share of strokes that began on shiny paper. */
export const onShiny = (strokes) => strokes.filter((n) => n.stage === 'wet' || n.stage === 'puddle').length / (strokes.length || 1);
