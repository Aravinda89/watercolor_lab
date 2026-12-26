// Pear: making a flat shape look round, and painting around a shape.
import { grade, mean, spread } from '../../measure.js';
import { F, X0, X1, darkness, darks, onShiny } from './common.js';

// c is the middle and w half the width at height y, from a table of measured points.
const TOP = 206, FOOT = 618, TABLE = 532, SIZE = [[206, 0], [209, 20], [216, 36], [230, 51], [250, 62], [275, 69], [300, 75], [325, 84], [350, 97], [380, 116], [410, 133], [440, 145], [470, 150], [500, 147], [530, 135], [558, 116], [582, 91], [600, 63], [612, 34], [616, 18], [618, 0]];
const c = (y) => 462 + (FOOT - y) * 0.06, w = (y) => { const i = SIZE.findIndex(([v]) => v >= y); if (i < 1) return 0; const [[a, p], [b, q]] = [SIZE[i - 1], SIZE[i]]; return p + (q - p) * (y - a) / (b - a); };
const rows = (a, b, gap) => { const v = []; for (let y = a; y <= b; y += gap) v.push(y); return v; };
/** The outline, `out` cells outside it (inside when negative): from y = from on the left, over the top, to y = to on the right. */
function outline(out, from = FOOT, to = FOOT) {
  const left = SIZE.filter(([y]) => y <= from).map(([y, v]) => [c(y) - v, y]).reverse(), right = SIZE.filter(([y, v]) => v && y <= to).map(([y, v]) => [c(y) + v, y]), all = [...left, ...right, ...(to === FOOT ? [[c(FOOT), FOOT]] : [])];
  return all.map(([x, y], i) => { const end = i === 0 || i === all.length - 1, round = end && from === FOOT && to === FOOT, a = round ? all.at(-2) : all[Math.max(0, i - 1)], b = round ? all[1] : all[Math.min(all.length - 1, i + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x + (b[1] - a[1]) / n * out, y - (b[0] - a[0]) / n * out]; });
}
/** The edges of the pear in a band of rows: [leftmost, rightmost], or null above and below it. */
const reach = (y0, y1) => { const v = rows(Math.max(y0, TOP + 2), Math.min(y1, FOOT - 2), 4); return v.length ? [Math.min(...v.map((y) => c(y) - w(y))), Math.max(...v.map((y) => c(y) + w(y)))] : null; };
const SHINE = [412, 420];                                             // the highlight that stays white
const STEM = [[474, 212], [480, 186], [498, 158]];
/** Average of a measure over the inside of the pear, from share a to share b of its width, leaving `edge` cells at the outline. */
const inside = (of, a = 0, b = 1, edge = 14, y0 = 240, y1 = 596) => mean(rows(y0, y1, 8).map((y) => { const l = c(y) - w(y) + edge, r = c(y) + w(y) - edge; return of([l + (r - l) * a, y, l + (r - l) * b, y + 8]); }));
/** The same for a strip outside it, on both sides, from d0 to d1 cells away. */
const around = (of, d0, d1, y0 = 230, y1 = 600) => mean(rows(y0, y1, 8).flatMap((y) => [of([c(y) - w(y) - d1, y, c(y) - w(y) - d0, y + 8]), of([c(y) + w(y) + d0, y, c(y) + w(y) + d1, y + 8])]));

export const pear = {
  title: 'Pear', level: 'Hard', skill: 'Make a flat shape look round and solid.',
  why: 'Light, shade and cast shadow turn an outline into a thing you could pick up. Once you can do it with a pear, you can do it with a face, a tree or a cup.',
  look: 'The light comes from the top left. So the left side is pale, the right side is dark, and the shadow falls to the right.',
  real: 'Put a real pear next to a window or a lamp and paint it with the same four steps. Squint to see where the shadow begins. Tomorrow, turn the lamp to the other side and paint it again.',
  paper: 'cold', frame: F, alt: 'A yellow pear with a red blush and a white highlight, in front of a blue-grey background, with a shadow on a white table',
  lines: [{ points: outline(0), until: 2 }, { points: rows(0, 20, 1).map((i) => [SHINE[0] + 20 * Math.cos(i * Math.PI / 10), SHINE[1] + 24 * Math.sin(i * Math.PI / 10)]), until: 0 }, { points: STEM, until: 3 }, { points: [[F[0], TABLE], [c(TABLE) - w(TABLE), TABLE]], until: 2 }, { points: [[c(TABLE) + w(TABLE), TABLE], [F[2], TABLE]], until: 2 }, { points: [[556, 594], [620, 580], [710, 576], [790, 583], [816, 598], [780, 612], [680, 628], [560, 641], [470, 640], [446, 626]], until: 3 }],
  steps: [
    {
      title: 'First colours', uses: ['wetwet', 'flat'],
      do: ['Take Pear yellow. Go round the inside of the outline, then fill the pear. Keep it shiny.', 'Leave the small oval on the left white. That is the light, and you cannot paint it back later.', 'While it is still shiny, take Blush and run it down the right side once.', 'Stop and let the two colours find each other.'],
      look: 'The white spot has to be bone dry, or the yellow will run into it.',
      faults: [['No highlight', 'You painted over it, or the yellow ran in. Leave a little more room around it.'], ['A red stripe', 'The yellow was no longer shiny when the red came.']],
      brushes: [['Pear yellow', { tool: 'paint', shape: 'round', size: 24, water: 0.62, strength: 0.55, mix: { lemon: 3, ochre: 1 } }], ['Blush', { tool: 'paint', shape: 'round', size: 20, water: 0.5, strength: 0.72, mix: { scarlet: 1, rose: 1 } }]],
      *demo(h) {
        const [[, yellow], [, blush]] = this.brushes; h.pick(yellow); const ring = outline(-23); yield* h.stroke([...ring, ...ring.slice(1, 4)], 14);
        yield* h.stroke(rows(0, 21, 1).map((i) => [SHINE[0] + 43 * Math.cos(i * Math.PI / 10), SHINE[1] + 47 * Math.sin(i * Math.PI / 10)]), 13);   // round the highlight
        for (const y of [262, 300, 336, 372, 408, 444, 480, 516, 552, 582]) { const l = c(y) - w(y) + 30, r = c(y) + w(y) - 30, from = Math.abs(y - SHINE[1]) < 56 ? SHINE[0] + 42 : l; yield* h.stroke([[Math.min(from, r - 4), y], [r, y]], 14); } h.pick(blush); yield* h.stroke([[528, 330], [566, 410], [578, 480], [548, 556]], 12); yield* h.stroke([[540, 420], [552, 500]], 12);
      },
      check({ layer, sheet, log }) {
        const full = mean([inside(layer.cover, 0.5, 1), inside(layer.cover, 0, 1, 14, 460, 596)]); if (full < 0.4) return [['Pear filled', grade(full, 0, 1) >> 1, 'Fill the pear first, right up to the pencil line.']];
        const shine = darkness(sheet, [SHINE[0] - 9, SHINE[1] - 11, SHINE[0] + 9, SHINE[1] + 11]), lost = layer.cover([SHINE[0] - 10, SHINE[1] - 12, SHINE[0] + 10, SHINE[1] + 12]), over = around(layer.cover, 14, 60), paint = log.filter((n) => n.tool === 'paint'), red = paint.filter((n) => (n.mix.scarlet || 0) + (n.mix.rose || 0) > 0.4 * Object.values(n.mix).reduce((a, b) => a + b, 0));
        const g = (b) => layer.layers(b)[1], rosy = inside(g, 0.66, 0.95, 14, 380, 570) - inside(g, 0.05, 0.3, 14, 470, 570), wet = onShiny(red);
        return [
          ['White highlight', Math.min(grade(lost, 0.6, 0.08), grade(shine, 0.05, 0.012)), lost > 0.3 ? 'The highlight is gone. Leave more room around it. White paper cannot be painted back.' : 'The highlight sparkles.'],
          ['Soft blush', !red.length ? 15 : Math.min(grade(wet, 0.4, 0.95), grade(rosy, 0.02, 0.12)), !red.length ? 'Add the red on the right while the yellow is still shiny.' : wet < 0.75 ? 'The yellow was no longer shiny when the red came. Fill the pear faster.' : rosy < 0.09 ? 'The blush hardly shows. Use thicker paint: the wet yellow thins it.' : 'Red and yellow melt into each other.'],
          ['Pear filled', grade(full, 0.75, 0.98), full < 0.94 ? 'There are bare spots inside the pear. Use more water, or a bigger brush.' : 'The pear is well filled.'],
          ['Inside the line', grade(over, 0.3, 0.03), over > 0.12 ? 'Paint went over the outline. Slow down at the edge.' : 'The outline is clean.'],
        ];
      },
    },
    {
      title: 'Shadow side', uses: ['glaze', 'soften'],
      do: ['The first colours are dry. Take Shadow and paint down the right side of the pear, along the edge.', 'Add a second stroke next to it on the belly, so that the shadow follows the round shape.', 'At once, take Clean, damp and run it along the inner edge of the shadow. Go a little further left the second time.', 'Keep the left half of the pear free. That is where the light falls.'],
      look: 'The turn from light to shadow has to be so soft that you cannot say where it begins.',
      faults: [['A dark sickle on a flat pear', 'The inner edge had dried. Bring the damp brush in sooner.'], ['The whole pear is dull', 'The shadow reached too far. It covers less than half of the pear.']],
      brushes: [['Shadow', { tool: 'paint', shape: 'round', size: 26, water: 0.62, strength: 0.5, mix: { ultra: 2, sienna: 1, ochre: 1 } }], ['Clean, damp', { tool: 'water', shape: 'round', size: 24, water: 0.44 }]],
      *demo(h) {
        const [[, shade], [, damp]] = this.brushes, side = (d, a, b) => rows(a, b, 14).map((y) => [c(y) + Math.max(w(y) - d, 0), y]);
        h.pick(shade); h.pick({ size: 20 }); yield* h.stroke(side(21, 226, 594), 13); h.pick({ size: 26 }); yield* h.stroke(side(58, 390, 584), 13); h.pick(damp); yield* h.stroke(side(54, 224, 372), 13); yield* h.stroke(side(98, 376, 602), 13); yield* h.stroke(side(74, 230, 350), 13); yield* h.stroke(side(124, 390, 600), 13); yield* h.stroke(side(148, 400, 594), 13);
      },
      check({ layer, sheet }) {
        const dark = inside(layer.tone, 0.82, 1, 12, 400, 570), pale = inside(layer.tone, 0, 0.35, 12, 400, 570); if (dark < 0.04) return [['Shadow', 5, 'Paint a shadow along the right side of the pear.']];
        // the biggest sudden change on the way from the dark edge to the light side, in rows across the belly
        const step = mean(rows(410, 560, 25).map((y) => { const r = c(y) + w(y) - 20, v = Array.from({ length: 20 }, (_, i) => layer.tone([r - (i + 1) * 10, y, r - i * 10, y + 25])); return Math.max(...v.slice(1).map((t, i) => v[i] - t)); })) / dark;
        const over = around(layer.cover, 14, 50), far = pale / dark, k = inside((b) => darkness(sheet, b), 0.82, 1, 12, 400, 570) - inside((b) => darkness(sheet, b), 0, 0.3, 12, 460, 570);
        return [
          ['Soft turn', grade(step, 0.62, 0.32), step > 0.47 ? 'There is a hard edge between light and shadow. Bring the clean, damp brush in sooner.' : 'The light turns softly into shadow.'],
          ['Light side kept', grade(far, 0.45, 0.08), far > 0.25 ? 'The shadow has reached the light side. Keep the left half free.' : 'The light side still glows.'],
          ['Deep enough', grade(k, 0.08, 0.28), k < 0.22 ? 'The shadow is too pale to make the pear look round. Use more paint.' : 'The pear looks round.'],
          ['Inside the line', grade(over, 0.3, 0.03), over > 0.12 ? 'The shadow went over the outline. Slow down at the edge.' : 'The outline is clean.'],
        ];
      },
    },
    {
      title: 'Background', uses: ['flat'],
      do: ['Take Edge brush. Paint along the outside of the pear, from the table on the left, over the top, to the table on the right.', 'At once, take Big brush and fill the rest, down to the table line. Always join on to paint that is still shiny.', 'Go over the tape on the sides. The table stays white.', 'Do not go back into it once a part has lost its shine.'],
      look: 'You are not painting the background. You are painting the outline of the pear, from the outside.',
      faults: [['A white line around the pear', 'The brush did not reach the edge. Go slowly there, even if the rest waits.'], ['Blotches', 'You went back into damp paint.']],
      brushes: [['Edge brush', { tool: 'paint', shape: 'round', size: 22, water: 0.72, strength: 0.5, mix: { ultra: 3, sienna: 2 } }], ['Big brush', { tool: 'paint', shape: 'flat', size: 30, water: 0.72, strength: 0.5, mix: { ultra: 3, sienna: 2 } }]],
      *demo(h) {
        const [[, edge], [, big]] = this.brushes; h.pick(edge); yield* h.stroke(outline(23, TABLE - 20, TABLE - 20), 15); h.pick(big);
        for (const y of [70, 120, 170, 220, 270, 320, 370, 420, 466, TABLE - 30]) { const at = reach(y - 30, y + 30); if (!at) { yield* h.stroke([[F[0] - 6, y], [530, y]], 22); yield* h.stroke([[F[2] + 6, y], [500, y]], 22); } else { yield* h.stroke([[F[0] - 6, y], [at[0] - 8, y]], 22); yield* h.stroke([[F[2] + 6, y], [at[1] + 8, y]], 22); } }
      },
      check({ layer, sheet }) {
        const L = [X0, F[1] + 26, 280, TABLE - 26], R = [660, F[1] + 26, X1, TABLE - 26], full = mean([L, R, [300, F[1] + 20, 640, 150]].map(layer.cover)); if (full < 0.4) return [['Covered', grade(full, 0, 1) >> 1, 'Fill the background on both sides of the pear and above it.']];
        const into = inside(layer.cover, 0, 1, 16, 240, TABLE - 20), ring = around(layer.cover, 5, 30, 240, TABLE - 16), t = [...layer.tiles(L, 5, 9).flat(), ...layer.tiles(R, 7, 9).flat()], blotch = spread(t) / mean(t), under = layer.cover([X0, TABLE + 16, 280, F[3] - 10]) / 2 + layer.cover([660, TABLE + 16, X1, F[3] - 10]) / 2, k = mean([L, R].map((b) => darkness(sheet, b))) - inside((b) => darkness(sheet, b), 0, 0.3, 14, 460, 520);
        return [
          ['Clean outline', Math.min(grade(into, 0.2, 0.03), grade(ring, 0.6, 0.94)), into > 0.09 ? 'The background ran into the pear. Use the edge brush and turn the corner slowly.' : ring < 0.82 ? 'There is a white line around the pear. Bring the edge brush right up to the outline.' : 'The outline is sharp and clean.'],
          ['Even tone', grade(blotch, 0.34, 0.13), blotch > 0.22 ? 'There are blotches. Work faster and do not go back into damp paint.' : 'The background is calm.'],
          ['Pear stands out', grade(k, 0.02, 0.16), k < 0.11 ? 'The background is too pale to make the pear glow. Use more paint.' : 'The pear glows against it.'],
          ['White table', Math.min(grade(under, 0.2, 0.02), grade(full, 0.75, 0.98)), under > 0.08 ? 'The background ran down over the table line. Stop there.' : full < 0.93 ? 'There are bare spots in the background. Use more water.' : 'The table is clean.'],
        ];
      },
    },
    {
      title: 'Shadow and stem', uses: ['soften', 'strength'],
      do: ['Take Table shadow. Start under the pear and pull the shadow to the right, inside the pencil line.', 'Make it darkest where the pear touches the table.', 'Take Clean, damp and soften the far end on the right.', 'Take Stem, the smallest brush, and paint the stem in one stroke.'],
      look: 'The dark line under the pear is what puts it on the table. Without it, the pear floats.',
      faults: [['The pear floats', 'There is a gap between the pear and its shadow.'], ['The shadow looks like a hole', 'It is the same tone everywhere. It has to get paler as it goes away.']],
      brushes: [['Table shadow', { tool: 'paint', shape: 'round', size: 17, water: 0.6, strength: 0.55, mix: { ultra: 5, sienna: 3, rose: 1 } }], ['Clean, damp', { tool: 'water', shape: 'round', size: 22, water: 0.44 }], ['Stem', { tool: 'paint', shape: 'round', size: 5, water: 0.5, strength: 0.97, mix: { sienna: 2, ultra: 1 } }]],
      *demo(h) {
        const [[, shade], [, damp], [, stem]] = this.brushes; h.pick(shade); yield* h.stroke([[536, 618], [640, 598], [716, 595]], 11); yield* h.stroke([[474, 632], [560, 624], [640, 612], [722, 606]], 11);
        h.pick({ strength: 0.85, size: 6 }); yield* h.stroke([...outline(4).slice(0, 3).reverse(), ...outline(4).slice(-5, -1).reverse()], 7); h.pick(damp); yield* h.stroke([[722, 600], [812, 598]], 8); yield* h.stroke([[744, 600], [822, 597]], 8); h.pick(stem); yield* h.stroke(STEM, 5); yield* h.stroke([[472, 216], [482, 180]], 5);
      },
      check({ layer, sheet }) {
        const near = layer.tone([600, 584, 660, 634]), far = layer.tone([760, 584, 800, 634]), touch = darkness(sheet, [500, 616, 570, 624]), stem = mean([[474, 200], [480, 184], [490, 170]].map(([x, y]) => layer.cover([x - 4, y - 5, x + 4, y + 5]))), top = mean(darks(layer, [462, 150, 510, 210]).slice(0, 12));
        if (near < 0.03) return [['Cast shadow', 5, 'Paint the shadow on the table, to the right of the pear.']];
        const step = Math.max(...Array.from({ length: 12 }, (_, i) => layer.tone([680 + i * 12, 590, 692 + i * 12, 610])).map((v, i, a) => (i ? a[i - 1] - v : 0))) / near, extra = (layer.cover([X0, TABLE + 14, 380, F[3] - 10]) + layer.cover([X0, F[1] + 10, 300, 500]) + layer.cover([650, F[1] + 10, X1, 540])) / 3;
        return [
          ['Stands on the table', grade(touch, 0.1, 0.4), touch < 0.3 ? 'The pear floats. Put the darkest part of the shadow right under it.' : 'The pear stands firmly on the table.'],
          ['Fades away', Math.min(grade(far / near, 0.8, 0.3), grade(step, 0.75, 0.4)), step > 0.58 ? 'The shadow ends in a hard edge. Soften the far end with the clean, damp brush.' : far / near > 0.55 ? 'The shadow is equally dark all over. Let it get paler as it goes away.' : 'The shadow fades as it goes away.'],
          ['Stem', Math.min(grade(stem, 0.2, 0.8), grade(top, 0.3, 0.9)), stem < 0.6 ? 'The stem is missing or off its line. One short stroke with the smallest brush.' : top < 0.75 ? 'The stem is too pale. Use Butter.' : 'One stroke, and it is a stem.'],
          ['Quiet around it', grade(extra, 0.1, 0.01), extra > 0.04 ? 'There are extra marks on the table or the background. Leave the quiet parts quiet.' : 'Nothing distracts from the pear.'],
        ];
      },
    },
  ],
};
