// Lake in the mist: the hard one. Almost everything is timing: soft shapes in wet paper, reflections, and lifting light back out.
import { grade, mean, median, spread } from '../../measure.js';
import { F, X0, X1, rise, across, along, points, darkness, darks, onShiny } from './common.js';

const S = 396;                                                        // where the far shore meets the water
const woods = (x) => S - 62 - 34 * Math.sin(x / 97 + 0.6) - 15 * Math.sin(x / 31) - 14 * rise(620, 900, x);           // tops of the far trees
const bank = (x) => S + 44 + 10 * rise(60, 400, x);                    // near shore, on the left
const PINES = [[86, 196], [142, 250], [204, 214], [262, 158], [316, 104]], BANK_END = 392;    // x of the trunk, height
const REEDS = [[770, 236, 16], [796, 288, 6], [822, 200, -12], [846, 262, 20], [872, 306, -6], [900, 228, 14], [926, 270, -16]];       // foot, height, lean
const reed = ([x, tall, lean]) => [[x + lean, F[3] - tall], [x + lean * 0.5, F[3] - tall * 0.5], [x, F[3] + 4]];
/** Rows of a box with the average of a measure, top to bottom. */
const rowsOf = (of, [x0, y0, x1, y1], h) => Array.from({ length: Math.floor((y1 - y0) / h) }, (_, i) => of([x0, y0 + i * h, x1, y0 + (i + 1) * h]));

export const lake = {
  title: 'Lake in the mist', level: 'Very hard', skill: 'Soft shapes, reflections and light, all by timing.',
  why: 'Mist is what watercolor does better than any other paint. It only works if you can read the shine on the paper, and dare to stop.',
  look: 'Edges tell the distance. The far trees have no edge at all, the pines have crisp ones, and their reflections are somewhere in between.',
  real: 'Use a full sheet of heavy paper, 300 grams, or it will buckle. Paint only the first two steps three times before you try the whole picture. Write down how long you waited each time.',
  paper: 'cold', frame: F, alt: 'A misty lake at dawn: soft far trees and their reflection, dark pines on the left bank mirrored in the water, and tall reeds in front',
  lines: [{ points: points(() => S), until: 1 }, { points: points(woods), until: 1 }, { points: points(bank, F[0], BANK_END), until: 2 }, ...PINES.map(([x, tall]) => ({ points: [[x, bank(x)], [x, bank(x) - tall]], until: 2 })), ...REEDS.map((r) => ({ points: reed(r), until: 4 }))],
  steps: [
    {
      title: 'Wet sky and water', uses: ['wetwet'],
      do: ['Take Clean water. Wet the whole sheet, tape to tape, until it shines evenly.', 'Take Cloud grey. Stroke in a few clouds at the top and let them spread.', 'Paint the same clouds upside down at the bottom. That is their reflection, so make it a little darker.', 'Take Dawn and put a long, pale stroke just above the shore line and one just below it. Keep the grey away from there.'],
      look: 'You have about twenty seconds of shine. Plan where the clouds go before you wet the paper.',
      faults: [['Clouds with hard edges', 'The paper had lost its shine. Use more water, or paint faster.'], ['Everything is one grey', 'Too many strokes. Leave wet white paper between the clouds.']],
      brushes: [['Clean water', { tool: 'water', shape: 'flat', size: 62, water: 0.62 }], ['Cloud grey', { tool: 'paint', shape: 'round', size: 34, water: 0.5, strength: 0.6, mix: { ultra: 3, sienna: 1 } }], ['Dawn', { tool: 'paint', shape: 'round', size: 26, water: 0.5, strength: 0.42, mix: { ochre: 2, scarlet: 1 } }]],
      *demo(h) {
        const [[, water], [, grey], [, dawn]] = this.brushes; h.pick(water); for (let i = 0; i < 6; i++) yield* h.stroke(across(F[1] + 56 + i * 114), 24); yield* h.wait(20);
        const clouds = [[[90, 92], [330, 84]], [[470, 104], [760, 92]], [[850, 78], [960, 84]], [[190, 158], [400, 150]], [[640, 172], [880, 160]]]; h.pick(grey); for (const s of clouds) yield* h.stroke(s, 18);
        h.pick({ strength: 0.66 }); for (const s of clouds) yield* h.stroke(s.map(([x, y]) => [x, 2 * S - y - 12]), 18); h.pick(dawn); for (const d of [-26, 24]) { yield* h.stroke([[60, S + d], [512, S + d]], 18); yield* h.stroke([[964, S + d], [512, S + d]], 18); }
      },
      check({ layer, sheet, log }) {
        const paint = log.filter((n) => n.tool === 'paint'), first = log.findIndex((n) => n.tool === 'paint'), water = log.findIndex((n) => n.tool === 'water'); if (!paint.length) return [['Clouds', 5, 'Wet the paper, then paint clouds into it.']];
        const wet = water >= 0 && water < first ? onShiny(paint) : 0, t = layer.tiles([X0, F[1] + 14, X1, F[3] - 14], 55, 40), top = [...t.flat()].sort((a, b) => b - a)[40], jumps = t.flatMap((r, j) => r.map((v, i) => Math.max(Math.abs(v - (r[i + 1] ?? v)), Math.abs(v - (t[j + 1]?.[i] ?? v))))).sort((a, b) => b - a), hard = jumps[22] / top;
        const d = (y0, y1) => darkness(sheet, [X0, y0, X1, y1]), sky = d(60, 210), sea = d(580, 710), middle = d(S - 60, S + 60), k = sea / Math.max(sky, 0.01), glow = middle / Math.max(sky, 0.01);
        return [
          ['Shiny paper', grade(wet, 0.4, 0.95), water < 0 || water > first ? 'The paper was dry. Wet the whole sheet with clean water first.' : wet < 0.8 ? 'Some strokes came after the shine had gone. Work faster, or use more water at the start.' : 'You painted while the paper was shiny.'],
          ['Soft clouds', grade(hard, 0.62, 0.4), hard > 0.48 ? 'There are hard edges in the sky or the water. They come where the paper was dry.' : 'The clouds have no edges.'],
          ['Light at the shore', grade(glow, 1, 0.55), glow > 0.75 ? 'The middle is as dark as the clouds. Keep the grey away from the shore line.' : 'The light comes from the horizon.'],
          ['Mirrored', Math.min(grade(k, 0.45, 0.85), grade(k, 3, 1.9), grade(sky, 0.015, 0.06)), sky < 0.045 ? 'The clouds hardly show. Wet paper thins the paint, so use it thicker.' : k < 0.7 ? 'The water is too pale. Reflections are a little darker than the sky.' : k > 2.2 ? 'The water is much darker than the sky. Use the same clouds, only slightly stronger.' : 'The water mirrors the sky.'],
        ];
      },
    },
    {
      title: 'Trees in the mist', uses: ['wetwet', 'strength'],
      do: ['Take Clean water and wet a broad band again, from well above the pencilled tree tops to well below the shore.', 'Take Misty trees. This mix is thick and the brush is only damp, so the shapes hold.', 'Start at the shore and pull each tree up to the pencil line, side by side, about twenty from tape to tape.', 'Pull half as many shorter strokes down from the shore for the reflection. Then leave it alone.'],
      look: 'About thirty quick strokes, and the paper shines for about twenty-five seconds. The trees should look out of focus.',
      faults: [['Trees with hard edges', 'The band was too narrow, or it had dried.'], ['The trees dissolve', 'Too much water in the brush. Lower Water, not Paint.']],
      brushes: [['Clean water', { tool: 'water', shape: 'flat', size: 56, water: 0.56 }], ['Misty trees', { tool: 'paint', shape: 'round', size: 22, water: 0.4, strength: 0.76, mix: { ultra: 3, sienna: 2, phthalo: 1 } }]],
      *demo(h) {
        const [[, water], [, trees]] = this.brushes; h.pick(water); for (const y of [S - 130, S - 30, S + 70, S + 150]) yield* h.stroke(across(y), 24); yield* h.wait(20); h.pick(trees);
        for (let x = 62; x < 980; x += 45) yield* h.stroke([[x, S - 2], [x + 3, Math.min(woods(x) + 18, S - 22)]], 12);
        h.pick({ strength: 0.66 }); for (let x = 74; x < 980; x += 75) yield* h.stroke([[x, S + 10], [x, S + Math.max((S - woods(x)) * 0.75, 26)]], 12);
      },
      check({ layer, log }) {
        const paint = log.filter((n) => n.tool === 'paint'), wet = log[0]?.tool === 'water' ? onShiny(paint) : 0, up = layer.along(layer.tone, () => S, -34, -8, X0, X1), down = layer.along(layer.tone, () => S, 10, 40, X0, X1); if (up < 0.03) return [['Trees', 5, 'Paint the far trees along the shore, into wet paper.']];
        const top = layer.edge(woods, X0, X1, 80).width, edge = down / up < 0.3 ? top : Math.min(top, layer.fade([X0, S + 8, X1, S + 170], false).width), gaps = Array.from({ length: 28 }, (_, i) => layer.cover([X0 + i * 31, S - 30, X0 + (i + 1) * 31, S - 8])), whole = gaps.filter((v) => v > 0.6).length / gaps.length, k = down / up;
        return [
          ['Soft trees', Math.min(grade(edge, 6, 24), grade(wet, 0.3, 0.9)), !wet ? 'The paper was dry. Wet a broad band with clean water first.' : wet < 0.75 ? 'The shine had gone before the last trees went in. Use fewer strokes and more water in the band.' : edge < 18 ? 'The trees have edges. Wet the paper well above the tree tops and well below the shore.' : 'The trees stand in the mist.'],
          ['Misty tone', up > 0.5 ? grade(up, 1.2, 0.7) : grade(up, 0.05, 0.2), up > 0.85 ? 'Too dark for trees in the mist. Keep the darkest paint for the pines.' : up < 0.16 ? 'The trees almost disappear. Use thicker paint, not more strokes.' : 'Clear, but far away.'],
          ['Reflection', k > 1 ? grade(k, 2.2, 1.25) : grade(k, 0.15, 0.5), k < 0.4 ? 'The reflection is missing or too weak. Pull shorter strokes down from the shore.' : k > 1.4 ? 'The reflection is darker than the trees. Make it a little weaker.' : 'The trees stand in their reflection.'],
          ['Along the whole shore', grade(whole, 0.5, 1), whole < 0.9 ? 'There are gaps in the trees. Carry them from tape to tape.' : 'The far shore is complete.'],
        ];
      },
    },
    {
      title: 'Pines and their mirror', uses: ['strength', 'wetwet'],
      do: ['Take Pine dark. Paint the bank on the left, then the five pines: trunk first, then short branches that get wider towards the bottom.', 'Take Clean water and wet the lake under the bank, a finger width below it, down to the tape.', 'At once, take Reflection. Under each pine, pull a long stroke down, then a shorter one on each side. Tall trees have long reflections.', 'Leave the right half of the lake empty.'],
      look: 'A reflection is not a copy. It has the same place and the same length, but no details.',
      faults: [['Trees that float', 'There is a gap between the bank and the reflection.'], ['Reflections as sharp as the trees', 'The water under the bank had dried, or you forgot to wet it.']],
      brushes: [['Pine dark', { tool: 'paint', shape: 'round', size: 6, water: 0.55, strength: 0.97, mix: { ultra: 3, sienna: 2, phthalo: 1 } }], ['Clean water', { tool: 'water', shape: 'flat', size: 34, water: 0.5 }], ['Reflection', { tool: 'paint', shape: 'round', size: 11, water: 0.42, strength: 0.88, mix: { ultra: 2, sienna: 1 } }]],
      *demo(h) {
        const [[, dark], [, water], [, mirror]] = this.brushes; h.pick({ ...dark, size: 4 }); yield* h.stroke(along(bank, 0, F[0] - 20, BANK_END - 6), 9); h.pick({ size: 6 }); yield* h.stroke(along(bank, -7, F[0] - 20, 312), 9); yield* h.stroke(along(bank, -15, F[0] - 20, 210), 9);
        for (const [x, tall] of PINES) {
          const y = bank(x), top = y - tall, n = Math.round(tall / 15); h.pick({ ...dark, size: 3 }); yield* h.stroke([[x, top], [x, y]], 10); h.pick({ size: 4.5 });
          for (let k = 0; k < n - 2; k += 4) { const zig = [[x, top + 6 + k * 14]]; for (let i = k; i < Math.min(k + 4, n - 2); i++) { const v = Math.min(5 + i * 2.7, 34), yy = top + 8 + i * 14, side = i % 2 ? 1 : -1; zig.push([x + side * v, yy + 8], [x, yy + 7], [x - side * v * 0.8, yy + 11], [x, yy + 13]); } yield* h.stroke(zig, 8); }
        }
        h.pick(water); for (const y of [488, 552, 616, 684]) yield* h.stroke([[F[0] - 6, y], [396, y]], 20); yield* h.wait(20);
        h.pick(mirror); for (const [x, tall] of PINES) { const y = bank(x) + 5; yield* h.stroke([[x, y], [x, y + tall * 0.8]], 13); for (const d of [-15, 15]) yield* h.stroke([[x + d, y], [x + d * 0.7, y + tall * 0.42]], 13); }
      },
      check({ layer, sheet }) {
        const zone = [60, 210, 340, 430], v = darks(sheet, zone), dark = mean(v.slice(0, 200)), air = layer.cover(zone); if (air < 0.03) return [['Pines', 5, 'Paint the pines on the left bank first.']];
        // how far the paint reaches above and below the bank, tree by tree
        const col = (x, y0, y1) => layer.tone([x - 9, y0, x + 9, y1]), long = PINES.map(([x, tall]) => { let n = 0; for (let d = 16; d < 300 && bank(x) + d < F[3] - 6; d += 8) if (col(x, bank(x) + d, bank(x) + d + 8) > 0.12) n = d + 8; return n / tall; }), missing = long.filter((k) => k < 0.45).length, off = mean(long.map((k) => Math.abs(Math.min(k, 1.4) - 0.92)));
        const up = mean(PINES.map(([x, tall]) => col(x, bank(x) - tall * 0.6, bank(x) - 12))), down = mean(PINES.map(([x, tall]) => col(x, bank(x) + 16, bank(x) + tall * 0.6))), k = down / up, gap = mean(PINES.map(([x]) => layer.cover([x - 6, bank(x) + 2, x + 6, bank(x) + 22]))), right = layer.cover([470, F[1] + 10, X1, F[3] - 10]);
        const end = mean(PINES.map(([x, tall]) => { const a = rowsOf(layer.tone, [x - 10, bank(x) + tall * 0.5, x + 10, Math.min(bank(x) + tall + 40, F[3] - 6)], 8), body = Math.max(...a, 0.05); return Math.max(...a.slice(1).map((t, i) => a[i] - t)) / body; }));
        return [
          ['Crisp dark pines', Math.min(grade(dark, 0.6, 1.2), grade(air, 0.7, 0.5)), dark < 1.05 ? 'The pines are too pale. This is the place for Butter.' : air > 0.58 ? 'The pines have grown into one dark wall. Use the small brush and leave gaps.' : 'The pines are dark and airy.'],
          ['Mirror length', Math.min(grade(off, 0.6, 0.2), grade(missing, 2.5, 0), grade(gap, 0.4, 0.9)), missing ? 'Some pines have no reflection. Pull one stroke down under each trunk.' : gap < 0.7 ? 'There is a gap between the bank and the reflections. Start them right at the bank.' : off > 0.35 ? 'The lengths do not match. A tall tree has a long reflection, a short tree a short one.' : 'Every tree has its own reflection.'],
          ['Softer than the trees', Math.min(grade(k, 1.25, 0.8), grade(end, 0.8, 0.45)), k > 0.98 ? 'The reflections are as dark as the trees. Use a little less paint.' : end > 0.62 ? 'The reflections end in hard edges. Wet the water first, and paint while it shines.' : 'The reflections melt into the water.'],
          ['Room to breathe', grade(right, 0.12, 0.01), right > 0.05 ? 'There are marks on the right side of the lake. The empty water makes the picture quiet.' : 'The empty side makes it quiet.'],
        ];
      },
    },
    {
      title: 'Light on the water', uses: [],
      do: ['Now you take paint away. Take Thirsty brush: clean, almost dry, and narrow.', 'Rub it sideways through the reflections, four or five times on the same line. The paper comes back.', 'Make four to six of these lines. Long ones and short ones, all level.', 'Ultramarine lifts easily. That is why it is in the reflections.'],
      look: 'Water is flat, so the lines must be level. One sloping line, and the lake runs out of the picture.',
      faults: [['Nothing comes off', 'One pass is not enough. Rub back and forth on the same line.'], ['A grey smear', 'On real paper the brush was dirty. Rinse and squeeze it after every line.']],
      brushes: [['Thirsty brush', { tool: 'lift', shape: 'flat', size: 5, water: 0.3 }]],
      *demo(h) { h.pick(this.brushes[0][1]); for (const [y, a, b] of [[484, 60, 336], [518, 96, 250], [552, 66, 290], [592, 104, 236], [632, 70, 200]]) yield* h.stroke(Array.from({ length: 10 }, (_, i) => [i % 2 ? b : a, y]), 10); },
      check({ lifted, layer }) {
        const zone = [56, bank(200) + 16, 350, 690], h = 6, rows = rowsOf(lifted.tone, zone, h), base = median(rows), peak = Math.max(...rows); if (peak < 0.012) return [['Light lines', 8, 'Nothing has come off yet. Rub the thirsty brush back and forth on one line.']];
        const lit = rows.map((v) => v > base + (peak - base) * 0.3), lines = lit.filter((v, i) => v && !lit[i - 1]).length, share = lit.filter(Boolean).length / lit.length, strong = mean([...rowsOf((b) => Math.max(...Array.from({ length: 9 }, (_, i) => lifted.tone([b[0] + i * 32, b[1], b[0] + (i + 1) * 32, b[3]]))), zone, h)].sort((a, b) => b - a).slice(0, 4)), level = spread(rows) / mean(rows), extra = (lifted.cover([470, F[1] + 10, X1, F[3] - 10]) + layer.cover([X0, F[1] + 10, X1, F[3] - 10])) / 2;
        return [
          ['Light comes back', grade(strong, 0.035, 0.1), strong < 0.08 ? 'The lines are faint. Rub back and forth more often on the same line.' : 'The light is back on the water.'],
          ['A few lines', Math.min(grade(lines, 0, 3), grade(share, 0.75, 0.45)), lines < 3 ? 'Make a few more lines, at different heights.' : share > 0.55 ? 'Too much has gone. A few narrow lines are enough.' : 'Just enough lines.'],
          ['Level', grade(level, 0.6, 1.2), level < 1.05 ? 'The lines slope or wobble. Move the whole arm sideways.' : 'The water lies flat.'],
          ['Only there', grade(extra, 0.12, 0.02), extra > 0.05 ? 'You lifted or painted in other places too. Keep the light in the reflections.' : 'The rest is untouched.'],
        ];
      },
    },
    {
      title: 'Reeds', uses: ['strength'],
      do: ['Take Reed dark, the smallest brush. Pull each reed in one quick stroke, from the tip down to the tape.', 'Let them lean a little, each one differently. No two are parallel.', 'Take Seed heads and press down once near the top of three or four of them.', 'Stop. If you are not sure whether it needs one more, it does not.'],
      look: 'A slow line wobbles. Practise the movement in the air, then do it.',
      faults: [['A fence', 'All reeds are upright, equally long and equally far apart.'], ['Thick stalks', 'The brush was pressed down too hard, or it was too big.']],
      brushes: [['Reed dark', { tool: 'paint', shape: 'round', size: 3, water: 0.75, strength: 0.97, mix: { ultra: 1, sienna: 1 } }], ['Seed heads', { tool: 'paint', shape: 'round', size: 6, water: 0.5, strength: 0.97, mix: { sienna: 2, ultra: 1 } }]],
      *demo(h) {
        const [[, dark], [, head]] = this.brushes; h.pick(dark); for (const r of REEDS) yield* h.stroke(reed(r), 20); yield* h.stroke([[748, 610], [776, 650], [786, 728]], 14); yield* h.stroke([[952, 590], [918, 640], [906, 728]], 14); h.pick(head); for (const [x, tall, lean] of [REEDS[1], REEDS[3], REEDS[4], REEDS[6]]) yield* h.stroke([[x + lean, F[3] - tall], [x + lean * 0.94, F[3] - tall + 30]], 4);
      },
      check({ layer, sheet }) {
        const zone = [720, 400, X1 + 14, F[3] - 6], share = layer.cover(zone); if (share < 0.006) return [['Reeds', 5, 'Pull a few reeds up on the right side.']];
        const v = darks(sheet, [zone[0], 440, zone[2], 700]), dark = mean(v.slice(0, 100)), back = mean(v.slice(-2000)), line = (y) => { const on = []; for (let x = zone[0]; x < zone[2]; x += 3) on.push(layer.cover([x, y, x + 3, y + 8]) > 0.4); const at = on.flatMap((p, i) => (p && !on[i - 1] ? [i] : [])); return { n: at.length, gaps: at.slice(1).map((p, i) => p - at[i]) }; }, low = line(640), high = line(480), count = Math.max(low.n, line(600).n), uneven = low.gaps.length > 1 ? spread(low.gaps) / mean(low.gaps) : 0;
        const extra = (layer.cover([X0, F[1] + 10, 690, F[3] - 10]) + layer.cover([690, F[1] + 10, X1, 330])) / 2;
        return [
          ['Thin and dark', Math.min(grade(dark - back, 0.4, 1), grade(share, 0.4, 0.22)), dark - back < 0.85 ? 'The reeds are too pale. Use Butter.' : share > 0.28 ? 'The reeds are too thick or too many. Use the smallest brush.' : 'The reeds are fine and dark.'],
          ['Enough reeds', grade(count, 1, 5), count < 4 ? 'Add a few more. An uneven number looks best.' : 'A loose group.'],
          ['Not a fence', Math.min(grade(uneven, 0.02, 0.16), grade(low.n - high.n, -0.5, 1)), low.n <= high.n ? 'All the reeds are equally tall. Let some be short.' : uneven < 0.12 ? 'The reeds stand like a fence. Put some close together and leave gaps elsewhere.' : 'They look grown, not built.'],
          ['Knowing when to stop', grade(extra, 0.08, 0.008), extra > 0.03 ? 'There are marks on the quiet parts of the lake. Leave them empty.' : 'You stopped in time.'],
        ];
      },
    },
  ],
};
