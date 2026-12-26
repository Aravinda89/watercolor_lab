// Practice paintings: several steps on one sheet. Each step uses a skill from the lessons and is judged on its own.
//
//   frame    the part inside the masking tape
//   lines    pencil lines; `until` is the last step that still needs the line
//   level    how hard it is, in one word
//   steps    each: title, uses (lessons), do (what to do), look, faults, brushes, demo, check
//   brushes  ready brushes, as a painter has them lying next to the paper: [name, brush setting]
//   demo     a generator; h is a Hand (js/studio.js)
//   check    gets { layer, lifted, sheet, log }: the paint this step added, the paint it took off, the whole dry sheet,
//            and the diary of strokes (`stepViews` in js/measure.js). Returns [name, score 0..100, one sentence of advice]
//
// Between two steps the sheet always dries completely.
import { sea } from './paintings/sea.js';
import { hills } from './paintings/hills.js';
import { pear } from './paintings/pear.js';
import { lake } from './paintings/lake.js';

/** From easy to hard. */
export const PAINTINGS = { sea, hills, pear, lake };
