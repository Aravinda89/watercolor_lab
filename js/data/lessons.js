// The lessons: what to read, what to paint, an example that paints itself, and how the result is judged.
//
//   setup   brush the "Set up my brush" button gives you
//   guide   pencil outlines on the sheet: { box: [x0, y0, x1, y1], label?, under? (label below), round?, fill? }
//   watch   places whose wetness is written down at the start of every stroke
//   demo    a generator; h is a Hand (js/studio.js), t the targets of this round
//   check   gets the dry Sheet, the diary of strokes and the targets; returns [name, score 0..100, one sentence of advice]
//
// Distances are cells: the sheet is 1024 x 768.
import { grade, mean, spread, lab, difference } from '../measure.js';
import { layerColour, amountsOf, css } from '../pigments.js';
import { filmOf, thickOf } from '../studio.js';

const inset = ([a, b, c, d], n) => [a + n, b + n, c - n, d - n];
const lightness = (rgb) => lab(rgb)[0];
/** Colour a brush setting dries to in one even stroke. */
export const driesTo = ({ mix, strength, water = 0.6 }) => layerColour(amountsOf(mix, thickOf(strength) * filmOf(water) * 0.9));

// ---- shapes on the sheet --------------------------------------------------------------------------------------------
const FIVE = Array.from({ length: 5 }, (_, i) => [77 + i * 178, 250, 235 + i * 178, 510]);
const WASH = [202, 174, 822, 594];
const BAND = [182, 250, 842, 330], BELOW = [182, 330, 842, 450];
const ROUND = [332, 204, 692, 564];
const DOWN = [432, 144, 592, 624], ACROSS = [202, 304, 822, 464], CROSS = [432, 304, 592, 464];
const DRY = [152, 294, 872, 454];
const THREE = Array.from({ length: 3 }, (_, i) => [122 + i * 280, 360, 342 + i * 280, 580]);
const TARGETS = [{ lemon: 3, phthalo: 1 }, { rose: 1, ultra: 1 }, { ultra: 1, sienna: 1 }, { lemon: 2, scarlet: 1 }, { ochre: 2, rose: 1 }, { lemon: 1, ultra: 1 }, { phthalo: 1, rose: 1 }, { lemon: 2, sienna: 1 }, { phthalo: 1, sienna: 2 }];

const fills = (sheet, box) => sheet.cover(inset(box, 10));
const inLines = (sheet, box) => { const s = sheet.spill(box); return ['Inside the lines', grade(s, 0.12, 0.015), s > 0.04 ? 'Paint went over the outline. Slow down near the edge and let the brush stop just before it.' : 'Your edges sit neatly on the outline.']; };

export const LEVELS = [{ name: 'Water', lessons: ['strength', 'flat', 'graded'] }, { name: 'Edges and timing', lessons: ['soften', 'wetwet'] }, { name: 'Layers and texture', lessons: ['glaze', 'drybrush'] }, { name: 'Colour', lessons: ['match'] }, { name: 'Paintings', lessons: ['sea', 'hills', 'pear', 'lake'] }];   // paintings are in paintings.js

export const LESSONS = {
  strength: {
    title: 'Five strengths', skill: 'Make a colour paler or darker with water alone.',
    why: 'Watercolor has no white paint. The white is the paper, and water decides how much of it shines through. Painters name the mixes after drinks and food: tea, coffee, milk, cream, butter.',
    steps: ['Take Neutral tint. Set Paint to Tea and fill the first box.', 'Raise Paint a little for each next box. Aim for equal jumps, ending very dark.', 'Leave a dry gap between boxes, so they do not run together.', 'Remember that paint dries paler than it looks wet.'],
    look: 'Squint at the five boxes. They should look like a staircase with even steps.',
    faults: [['The middle boxes look the same', 'Most beginners change the mix too little there. Make a bolder jump.'], ['The darkest box is only grey', 'Use much more paint and less water: butter, not milk.']],
    real: 'Draw five boxes. Fill them from tea to butter with one dark paint. Let them dry, then compare with your screen version.',
    setup: { tool: 'paint', shape: 'flat', size: 34, water: 0.55, strength: 0.05, mix: { neutral: 1 } }, guide: FIVE.map((box, i) => ({ box, label: ['Tea', 'Coffee', 'Milk', 'Cream', 'Butter'][i] })),
    *demo(h) {
      h.pick(this.setup);
      for (const [i, b] of FIVE.entries()) {
        const want = 84 - i * 15; let lo = 0, hi = 1; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (lightness(driesTo({ mix: { neutral: 1 }, strength: m, water: 0.55 })) > want) lo = m; else hi = m; }
        h.pick({ strength: lo }); for (const y of [b[1] + 34, b[1] + 98, b[1] + 162, b[3] - 34]) yield* h.stroke([[b[0] + 2, y], [b[2] - 2, y]], 7);
      }
    },
    check(sheet) {
      const full = FIVE.map((b) => fills(sheet, b)), L = FIVE.map((b) => lightness(sheet.colour(inset(b, 24)))), jump = L.slice(1).map((v, i) => L[i] - v), empty = full.findIndex((v) => v < 0.6);
      if (empty >= 0) return [['Boxes filled', grade(mean(full), 0.2, 1) >> 1, `Box ${empty + 1} is still mostly empty. Fill all five before checking.`]];
      const range = L[0] - L[4], ideal = range / 4, worst = jump.reduce((k, v, i) => (Math.abs(v - ideal) > Math.abs(jump[k] - ideal) ? i : k), 0), off = Math.abs(jump[worst] - ideal) / Math.max(ideal, 4);
      const even = jump[worst] < ideal ? `Boxes ${worst + 1} and ${worst + 2} are too close. Make a bigger jump in paint there.` : `The jump from box ${worst + 1} to box ${worst + 2} is too big. Use a mix between the two.`;
      return [
        ['Even steps', Math.min(...jump) < 1 ? 15 : grade(off, 1.1, 0.25), Math.min(...jump) < 1 || off > 0.35 ? even : 'The steps are even, like a staircase.'],
        ['Light to dark', grade(range, 20, 52), range < 45 ? (L[4] > 45 ? 'The darkest box is not dark enough. Go all the way to Butter.' : 'The first box is already quite dark. Start with much weaker tea.') : 'You used the full range, from pale to very dark.'],
        ['Boxes filled', grade(mean(full), 0.7, 0.97), mean(full) < 0.93 ? 'There are bare spots inside some boxes. Use a little more water.' : 'All boxes are well filled.'],
      ];
    },
  },

  flat: {
    title: 'Flat wash', skill: 'Cover a large area in one even tone.',
    why: 'Skies, walls and backgrounds all start here. The trick is to keep a wet edge: each stroke must touch the last one before it begins to dry.',
    steps: ['Mix plenty first. Use a big flat brush with wet, milky paint.', 'Tilt the board. A bead of paint gathers along the bottom of the stroke.', 'Paint one stroke across the top of the box. Put the next one just below, so it picks up the bead.', 'Work down without stopping. Do not go back over what you have painted.', 'Lay the board flat again when you reach the bottom.'],
    look: 'Keep an eye on the shine. The stroke you join on to must still be shiny.',
    faults: [['Stripes', 'The edge dried before the next stroke, or the strokes did not overlap.'], ['Pale blotches or "cauliflowers"', 'You went back in with a wet brush while the wash was damp.'], ['Dark line at the bottom', 'The bead was left there. Touch it with a thirsty brush (Lift).']],
    real: 'Tape down a sheet, tilt it on a book and paint a postcard-size flat wash. Do three in a row. The third will be better.',
    setup: { tool: 'paint', shape: 'flat', size: 44, water: 0.7, strength: 0.5, mix: { phthalo: 1 } }, guide: [{ box: WASH }], watch: [260, 340, 420, 500].map((y) => [512, y]),
    *demo(h) { h.pick(this.setup); h.studio.level(true); for (let i = 0; i < 6; i++) { const y = WASH[1] + 44 + i * 66.4; yield* h.stroke([[WASH[0], y], [WASH[2], y]], 12); } yield* h.wait(30); h.studio.level(false); },
    check(sheet, log) {
      const full = fills(sheet, WASH); if (full < 0.6) return [['Covered', grade(full, 0, 1) >> 1, 'Fill the whole box before checking.']];
      const inner = inset(WASH, 34), t = sheet.tiles(inner, 36, 22), avg = mean(t.flat()), rows = spread(t.map(mean)) / avg, all = spread(t.flat()) / avg, late = log.filter((n) => n.tool === 'paint').slice(1).some((n) => n.watch.some((s) => s === 'damp'));
      return [
        ['Even tone', grade(all, 0.25, 0.1), all < 0.14 ? 'Smooth from corner to corner.' : late ? 'The wash had begun to dry while you were still painting. Work faster, or start with more water.' : rows > all * 0.75 ? 'There are stripes. Overlap each stroke with the wet edge of the last one.' : 'There are blotches. Paint each part once and do not go back into it.'],
        ['Covered', grade(full, 0.85, 0.995), full < 0.97 ? 'There are bare spots. Use more water in the brush or move more slowly.' : 'No gaps.'],
        inLines(sheet, WASH),
      ];
    },
  },

  graded: {
    title: 'Graded wash', skill: 'Fade from dark to nothing without a visible step.',
    why: 'A clear sky is darker overhead and pale near the horizon. A graded wash is also how you make round things look round.',
    steps: ['Start like a flat wash: tilted board, big flat brush, strong mix at the top.', 'For each stroke down, lower Paint a little. Keep Water the same.', 'Make the last strokes almost clean water.', 'Leave the board tilted while it settles. Gravity blends the steps for you.'],
    look: 'Half-close your eyes. You should not be able to say where one stroke ends.',
    faults: [['Visible bands', 'The jumps in paint were too big, or the strokes did not touch.'], ['Never gets pale', 'You did not thin the paint enough. The bottom should be nearly water.']],
    real: 'Paint a sky on a postcard: strong blue at the top, clean water at the bottom. Then turn the card upside down and do it on a new one.',
    setup: { tool: 'paint', shape: 'flat', size: 40, water: 0.75, strength: 0.66, mix: { phthalo: 1 } }, guide: [{ box: WASH }],
    *demo(h) { h.pick(this.setup); h.studio.level(true); for (let i = 0; i < 8; i++) { const y = WASH[1] + 40 + i * 48.6; h.pick(i === 7 ? { tool: 'water' } : { strength: 0.68 - i * 0.095 }); yield* h.stroke([[WASH[0], y], [WASH[2], y]], 13); } yield* h.wait(420); h.studio.level(false); },
    check(sheet) {
      const n = 24, t = sheet.tiles(inset(WASH, 26), 1, n).map((r) => r[0]), top = mean(t.slice(0, 6)), end = mean(t.slice(-3)), step = t.slice(1).map((v, i) => (t[i] - v) / Math.max(top, 0.05)), wrong = step.slice(3).filter((v) => v < -0.05).length, big = Math.max(...step);
      if (top < 0.06) return [['Strong start', 10, 'The top is almost bare. Begin with a strong mix.']];
      return [
        ['Smooth fade', Math.min(grade(big, 0.34, 0.14), grade(wrong, 4, 0)), wrong ? 'It gets darker again part of the way down. Thin the paint for every new stroke.' : big > 0.18 ? `There is a step about ${Math.round((step.indexOf(big) + 1) / n * 100)}% of the way down. Make smaller changes and overlap the strokes.` : 'No visible steps.'],
        ['Fades to nothing', grade(end / top, 0.6, 0.2), end / top > 0.3 ? 'The bottom is still too dark. Finish with nearly clean water.' : 'The bottom melts into the paper.'],
        ['Strong start', grade(top, 0.08, 0.3), top < 0.24 ? 'Start with a stronger mix. Paint dries paler than it looks.' : 'A good strong top.'],
        inLines(sheet, WASH),
      ];
    },
  },

  soften: {
    title: 'Soften one edge', skill: 'Keep one side of a stroke crisp and melt the other away.',
    why: 'Crisp edges come forward and soft edges fall back. Most good watercolors are a mix of both, so this may be the most useful skill of all.',
    steps: ['Paint one stroke along the band, with wet paint.', 'Straight away, switch to Clean water at Damp. It must be drier than the stroke.', 'Run it along the lower edge so it just overlaps the paint. Let the paint creep into the water.', 'Make one or two more passes, each a little lower, so the water ends far from the paint. Leave the top edge alone.'],
    look: 'If paint rushes out and leaves a pale hole behind, the clean brush was too wet.',
    faults: [['The lower edge stays hard', 'You waited too long. You have only a few seconds before the edge sets.'], ['A pale flood', 'Too much water in the clean brush. Set Water lower.']],
    real: 'Paint ten short strokes. Soften the lower side of each one, waiting a little longer every time. You will feel when it becomes too late.',
    setup: { tool: 'paint', shape: 'round', size: 36, water: 0.6, strength: 0.6, mix: { ultra: 1, rose: 1 } }, guide: [{ box: BAND, label: 'Paint here' }, { box: BELOW, label: 'Fade out here', under: true }],
    *demo(h) { h.pick(this.setup); yield* h.stroke([[210, 290], [814, 290]], 14); h.pick({ tool: 'water', water: 0.44, size: 26 }); for (const y of [330, 362, 394]) yield* h.stroke([[205, y], [820, y]], 14); },
    check(sheet) {
      const x0 = BAND[0] + 60, x1 = BAND[2] - 60, body = sheet.tone([x0, 270, x1, 310]); if (body < 0.05) return [['Stroke', 5, 'Paint a stroke along the upper band first.']];
      const up = sheet.fade([x0, 180, x1, 300], true).width, low = sheet.fade([x0, 280, x1, 500], false).width, long = mean(sheet.tiles([x0, 270, x1, 310], 10, 1)[0].map((v) => (v > body * 0.4 ? 1 : 0)));
      return [
        ['Soft lower edge', grade(low, 6, 24), low < 12 ? 'The lower edge is still hard. Bring the clean, damp brush in sooner.' : low < 18 ? 'It is starting to soften. Add a second pass of damp brush a little lower.' : 'The lower side melts away nicely.'],
        ['Crisp upper edge', grade(up, 20, 7), up > 10 ? 'The upper edge went soft too. Keep the water on the lower side only.' : 'The upper edge stayed crisp.'],
        ['Whole length', grade(long, 0.5, 1), long < 0.95 ? 'Part of the band is empty. Carry the stroke all the way along.' : 'You kept it up along the whole stroke.'],
      ];
    },
  },

  wetwet: {
    title: 'Wet on wet', skill: 'Drop colour into wet paper so it spreads but stays put.',
    why: 'Clouds, mist, petals and distant trees are painted this way. You steer it with timing: shiny paper lets paint run, damp paper holds it.',
    steps: ['Take Clean water and wet the whole circle. Make it shiny, without puddles.', 'Take strong paint. The paper adds the water, so the mix must be thicker than you expect.', 'Touch the brush down in a few places near the middle and lift it off.', 'Stop and watch. Do not stir.'],
    look: 'Tilt your head to see the shine. An even satin shine is right. Mirror-like puddles are too wet.',
    faults: [['Hard rings', 'The paper had dried, or paint reached the dry edge of the circle.'], ['The colour almost vanished', 'The mix was too weak, or there was too much water on the paper.']],
    real: 'Wet three circles. Drop colour into the first at once, the second after one minute, the third after three. Write the times next to them.',
    setup: { tool: 'water', shape: 'flat', size: 46, water: 0.55, strength: 0.85, mix: { rose: 1 } }, guide: [{ box: ROUND, round: true }], watch: [[512, 384], [440, 330], [584, 440]],
    *demo(h) {
      h.pick(this.setup); for (const [y, r] of [[250, 118], [320, 165], [390, 172], [460, 155], [520, 110]]) yield* h.stroke([[512 - r, y], [512 + r, y]], 14); yield* h.wait(60);
      h.pick({ tool: 'paint', shape: 'round', size: 22, water: 0.5 }); yield* h.dab(465, 335, 12); yield* h.dab(550, 330, 12); yield* h.dab(508, 400, 12); h.pick({ mix: { ultra: 1, rose: 1 } }); yield* h.dab(455, 430, 10); yield* h.dab(570, 425, 10);
    },
    check(sheet, log) {
      const { soft, share, top } = sheet.softness(inset(ROUND, -20)), paint = log.filter((n) => n.tool === 'paint'), first = paint[0], water = log.findIndex((n) => n.tool === 'water'), wetFirst = water >= 0 && first && water < log.indexOf(first), stages = first?.watch || [];
      if (!first || top < 0.03) return [['Colour', 5, 'Drop some paint into the wet circle first.']];
      const dryAt = stages.filter((s) => s === 'dry').length, dampAt = stages.filter((s) => s === 'damp').length, pool = stages.filter((s) => s === 'puddle').length;
      const spill = sheet.spill(ROUND, 24, 70);
      return [
        ['Timing', !wetFirst || dryAt >= 2 ? 10 : grade(dampAt + pool + dryAt, 3.5, 0), !wetFirst ? 'The paper was dry when the colour went on. Wet the circle with clean water first.' : dryAt >= 2 ? 'The water had already dried, or did not reach the middle. Wet the whole circle, then paint at once.' : pool > 1 ? 'There were puddles. Use a little less water and wait until the shine is even.' : dampAt > 1 ? 'The shine had gone. Drop the colour in a little earlier.' : 'You came in while the paper was evenly shiny.'],
        ['Soft edges', grade(soft, 0.3, 0.62), soft < 0.5 ? 'The shapes have hard edges. The paper needs to be wetter where the paint lands.' : 'The colour melts into the paper.'],
        ['Strength', grade(top, 0.08, 0.3), top < 0.2 ? 'The colour is weak. Use thicker paint: the wet paper thins it.' : 'The colour kept its strength.'],
        ['Room to breathe', share > 0.9 ? grade(share, 1.1, 0.85) : grade(share, 0.02, 0.14), share > 0.9 ? 'The whole circle filled up. Use fewer drops and leave white paper.' : share < 0.1 ? 'There is very little colour. Add a few more drops.' : 'There is still white paper around the colour.'],
        ['Stays in the circle', grade(spill, 0.15, 0.02), spill > 0.06 ? 'Paint escaped from the circle. Keep the drops away from the edge.' : 'Nothing escaped.'],
      ];
    },
  },

  glaze: {
    title: 'Glazing', skill: 'Lay a second clear colour over a dry one.',
    why: 'Light passes through both layers, like two sheets of coloured glass. Yellow under blue gives a green that glows more than most mixed greens. It is also how you add shadows without mud.',
    steps: ['Paint the upright band in Lemon yellow.', 'Let it dry completely. Use Dry it, or wait until the Wetness view shows no colour.', 'Paint the band across in Phthalo blue, thin and wet.', 'One pass only. Do not scrub, or the first layer will lift.'],
    look: 'On real paper, touch it with the back of your hand. If it feels cool, it is still damp.',
    faults: [['The colours ran together', 'The first layer was not dry.'], ['Muddy overlap', 'You brushed the same spot several times and lifted the first layer.']],
    real: 'Paint a grid: three upright bands in yellow, red and blue. When it is bone dry, cross them with the same three. Keep it as your glazing chart.',
    setup: { tool: 'paint', shape: 'flat', size: 40, water: 0.6, strength: 0.6, mix: { lemon: 1 } }, guide: [{ box: DOWN, label: 'First' }, { box: ACROSS, label: 'Second' }], watch: [[512, 384], [512, 330], [512, 440]],
    *demo(h) {
      h.pick(this.setup); for (const x of [472, 552]) yield* h.stroke([[x, DOWN[1]], [x, DOWN[3]]], 14); yield* h.untilDry();
      h.pick({ mix: { phthalo: 1 }, strength: 0.42 }); for (const y of [344, 424]) yield* h.stroke([[ACROSS[0], y], [ACROSS[2], y]], 14);
    },
    check(sheet, log) {
      const A = sheet.layers([452, 170, 572, 280]).map((v, c) => (v + sheet.layers([452, 488, 572, 600])[c]) / 2), left = sheet.layers([230, 325, 400, 443]), right = sheet.layers([624, 325, 794, 443]), B = left.map((v, c) => (v + right[c]) / 2), O = sheet.layers(inset(CROSS, 20)), size = (v) => Math.hypot(...v);
      if (size(A) < 0.05 || size(B) < 0.05) return [['Two layers', 10, `The ${size(A) < 0.05 ? 'upright' : 'crossing'} band is missing. Paint both.`]];
      const key = (n) => JSON.stringify(n.mix), paint = log.filter((n) => n.tool === 'paint'), second = paint.find((n) => key(n) !== key(paint[0])), wet = second ? second.watch.filter((s) => s !== 'dry').length : 3;
      const want = A.map((v, c) => v + B[c]), miss = size(O.map((v, c) => v - want[c])) / size(want), same = 1 - A.reduce((t, v, c) => t + v * B[c], 0) / (size(A) * size(B));
      const near = [sheet.layers([398, 325, 422, 443]), sheet.layers([602, 325, 626, 443])], unit = A.map((v) => v / size(A)), bleed = Math.max(...near.map((v) => v.reduce((t, x, c) => t + (x - B[c]) * unit[c], 0))) / size(A);
      return [
        ['Dry first layer', wet ? [40, 20, 5][wet - 1] : 100, wet ? 'The first layer was still damp when the second went on. Wait until it is completely dry.' : 'You waited until the first layer was dry.'],
        ['Both layers show', grade(miss, 0.6, 0.22), miss > 0.3 ? 'The overlap is not the sum of both colours. One soft pass is enough. Do not scrub.' : 'Both colours shine through in the overlap.'],
        ['No bleeding', grade(bleed, 0.45, 0.12), bleed > 0.2 ? 'The first colour leaked into the second band. That happens when it is damp or gets rubbed.' : 'The first colour stayed in its band.'],
        ['Two colours', grade(same, 0.01, 0.12), same < 0.08 ? 'The two bands are nearly the same colour. Pick two different ones to see the glaze.' : 'The two colours are clearly different.'],
      ];
    },
  },

  drybrush: {
    title: 'Dry brush', skill: 'Drag a nearly dry brush so the paper sparkles through.',
    why: 'Sun on water, bark, grass and old wood. The paint only touches the peaks of the paper and leaves the hollows white.',
    steps: ['Take thick paint: Cream or Butter. Set Water to Nearly dry.', 'Use rough or medium paper. Smooth paper has no peaks to catch the paint.', 'Drag the brush along the box in one light, quick movement.', 'Leave it alone. A second stroke fills the sparkle in.'],
    look: 'About half the paper should still be white, in small broken specks.',
    faults: [['Solid stroke', 'The brush was too wet. On real paper, touch it to a towel first.'], ['Hardly any mark', 'Too little paint, or the brush ran dry before the end.']],
    real: 'Load a brush, dab it on a towel, then drag it sideways over rough paper. Try it with less and less paint until the mark breaks up.',
    setup: { tool: 'paint', shape: 'round', size: 34, water: 0.1, strength: 0.9, mix: { sienna: 1, ultra: 1 } }, paper: 'rough', guide: [{ box: DRY }],
    *demo(h) { h.pick(this.setup); yield* h.stroke([[180, 336], [844, 336]], 20); yield* h.stroke([[180, 412], [844, 412]], 20); },
    check(sheet) {
      const box = [DRY[0] + 40, DRY[1] + 14, DRY[2] - 40, DRY[3] - 14], v = sheet.cover(box), parts = Array.from({ length: 6 }, (_, i) => sheet.cover([box[0] + i * 107, box[1], box[0] + (i + 1) * 107, box[3]])), missing = parts.filter((p) => p < 0.08).length;
      let ink = 0, n = 0; for (let y = box[1]; y < box[3]; y += 3) for (let x = box[0]; x < box[2]; x += 3) { const d = sheet.density[y * 1024 + x]; if (d > 0.035) { ink += d; n++; } } const tone = n ? ink / n : 0;
      if (v < 0.03) return [['Sparkle', 5, 'There is almost nothing there yet. Drag the brush along the whole box.']];
      return [
        ['Sparkle', v > 0.55 ? grade(v, 0.92, 0.7) : grade(v, 0.08, 0.28), v > 0.74 ? 'Too solid. Use less water and move faster, one stroke only.' : v < 0.22 ? 'Too thin. Use a little more water, or overlap two strokes side by side.' : 'White paper sparkles all through the stroke.'],
        ['Strong marks', grade(tone, 0.06, 0.2), tone < 0.15 ? 'The marks are pale. Use thicker paint: Cream or Butter.' : 'The marks are strong and clear.'],
        ['Whole length', grade(missing, 4, 0), missing ? 'The stroke fades out before the end. Load the brush again or use a shorter stroke.' : 'It carries through to the end.'],
      ];
    },
  },

  match: {
    title: 'Match the colour', skill: 'See what a colour is made of, then mix it.',
    why: 'You need to answer three questions about any colour: which hue, how light, how dull. This drill trains your eye for all three. The targets change every time.',
    steps: ['Look at the first target. Which paint is closest to it?', 'Pick that paint, then add a second one with its + button. The mix shows its parts.', 'Set Paint so it is as light or dark as the target. It will dry paler.', 'Fill the box below the target. Then do the other two.'],
    look: 'Decide on light or dark first, then on hue. Most mismatches are in lightness.',
    faults: [['Too dull', 'Too many paints in the mix. Two are enough here.'], ['Right hue, wrong depth', 'Change Paint, not the recipe.']],
    real: 'Take a leaf, a stone and a piece of fruit. Mix each colour, paint a swatch and hold it next to the real thing.',
    setup: { tool: 'paint', shape: 'flat', size: 40, water: 0.6, strength: 0.5, mix: { lemon: 1 } },
    round(rnd = Math.random) { const left = [...TARGETS]; return THREE.map(() => ({ mix: left.splice(Math.floor(rnd() * left.length), 1)[0], strength: 0.42 + 0.3 * rnd(), water: 0.6 })); },
    guide: (t) => THREE.flatMap((box, i) => [{ box: [box[0], 170, box[2], 330], fill: css(driesTo(t[i])), label: 'Target' }, { box, label: 'Your mix' }]),
    *demo(h, t) { h.pick(this.setup); for (const [i, b] of THREE.entries()) { h.pick(t[i]); for (const y of [b[1] + 40, b[1] + 110, b[3] - 40]) yield* h.stroke([[b[0] + 2, y], [b[2] - 2, y]], 9); } },
    check(sheet, log, t) {
      return THREE.map((b, i) => {
        const name = ['First colour', 'Second colour', 'Third colour'][i]; if (fills(sheet, b) < 0.5) return [name, 0, 'This box is still empty.'];
        const got = lab(sheet.colour(inset(b, 26))), want = lab(driesTo(t[i])), off = difference(got, want), [dL, da, db] = got.map((v, k) => v - want[k]), big = Math.max(Math.abs(dL), Math.abs(da), Math.abs(db));
        const say = off < 9 ? 'Very close.' : big === Math.abs(dL) ? (dL > 0 ? 'Too light. Raise Paint.' : 'Too dark. Lower Paint.') : big === Math.abs(da) ? (da > 0 ? 'Too red. Use less red, or add a little of a green or blue.' : 'Too green. Add a little red.') : (db > 0 ? 'Too yellow. Use less yellow or brown, or add a little blue.' : 'Too blue. Use less blue, or add a little yellow or brown.');
        return [name, grade(off, 42, 7), say];
      });
    },
  },
};

/** One mark out of a hundred: a weak part pulls the whole down. */
export function total(parts) { const s = parts.map((p) => p[1]); return Math.round(0.5 * mean(s) + 0.5 * Math.min(...s)); }
