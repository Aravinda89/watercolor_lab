// Evening sea: the easy one. Two washes and a few dark shapes.
import { grade, mean } from '../../measure.js';
import { F, X0, X1, rise, across, points, darkness, darks } from './common.js';

const H = 392;                                                        // the horizon
const cape = (x) => H - 84 * (1 - rise(70, 366, x)) - 5 * Math.sin(x / 19) * (1 - rise(200, 366, x));
const BOAT = { hull: [[606, 416], [622, 434], [684, 434], [704, 414]], main: [[660, 296], [660, 404], [706, 404], [660, 296]], jib: [[650, 318], [650, 404], [614, 404], [650, 318]] };
const ROUND_BOAT = [590, 284, 722, 446];

export const sea = {
  title: 'Evening sea', level: 'Easy', skill: 'Two washes and a few dark shapes make an evening.',
  why: 'A dark shape in front of a glowing sky always works. This is called a silhouette. It lets you practise big, calm washes without worrying about details.',
  look: 'Keep three tones apart: pale light on the horizon, middle tones for sky and water, and one dark tone for the land and the boat.',
  real: 'Tape a postcard to a board. Paint the sky and let it dry, then the sea, then the shapes. Use a ruler for the horizon only when you draw it, never when you paint. Try a second one in orange and blue.',
  paper: 'cold', frame: F, alt: 'Violet evening sky glowing yellow at the horizon, sparkling blue water, a dark headland and a small sailing boat',
  lines: [{ points: points(() => H), until: 1 }, { points: points(cape, F[0], 372), until: 2 }, ...Object.values(BOAT).map((p) => ({ points: p, until: 2 }))],
  steps: [
    {
      title: 'Evening sky', uses: ['graded'],
      do: ['Press Tilt board. Take Violet and paint one stroke across the top, over the tape.', 'Work down in overlapping strokes. Lower Paint a little for each one.', 'Just above the horizon, change to Sunlight and carry on without a pause.', 'Go on with Sunlight all the way down to the tape. Then lay the board flat.'],
      look: 'Violet and yellow turn brown when they mix a lot. Let the violet get really thin before the yellow begins.',
      faults: [['A brown band', 'The violet was still strong where the yellow began. Thin it sooner.'], ['Stripes', 'The strokes did not overlap, or the edge had dried.']],
      brushes: [['Violet', { tool: 'paint', shape: 'flat', size: 50, water: 0.72, strength: 0.52, mix: { rose: 2, ultra: 1 } }], ['Sunlight', { tool: 'paint', shape: 'flat', size: 50, water: 0.7, strength: 0.32, mix: { lemon: 3, scarlet: 1 } }]],
      *demo(h) {
        const [[, violet], [, sun]] = this.brushes; h.pick(violet); h.studio.level(true);
        for (let i = 0; i < 9; i++) { h.pick(i > 3 ? { ...sun, strength: i < 6 ? 0.34 : 0.2 } : { strength: 0.52 - i * 0.13 }); yield* h.stroke(across(F[1] + 46 + i * 74), 16); }
        yield* h.wait(300); h.studio.level(false);
      },
      check({ sheet, layer }) {
        const n = 30, d = (H - F[1] - 24) / n, rows = Array.from({ length: n }, (_, i) => darkness(sheet, [X0, F[1] + 16 + i * d, X1, F[1] + 16 + (i + 1) * d])), top = mean(rows.slice(0, 6)), end = mean(rows.slice(-6));
        if (top < 0.05) return [['Strong sky', 8, 'The top of the sky is almost bare. Begin with a strong violet.']];
        const step = rows.slice(1).map((v, i) => (rows[i] - v) / top), big = Math.max(...step), wrong = step.slice(4).filter((v) => v < -0.06).length, full = layer.cover([X0, F[1] + 8, X1, F[3] - 8]);
        return [
          ['Smooth fade', Math.min(grade(big, 0.34, 0.13), grade(wrong, 4, 0)), wrong > 1 ? 'The sky gets darker again further down. Thin the paint for every new stroke.' : big > 0.22 ? 'There is a visible step in the sky. Make smaller changes and overlap the strokes.' : 'The sky fades without a step.'],
          ['Glowing horizon', grade(end / top, 0.75, 0.4), end / top > 0.52 ? 'The horizon is too dark to glow. Thin the violet sooner, or change to Sunlight earlier.' : 'The horizon glows.'],
          ['Strong sky', grade(top, 0.08, 0.26), top < 0.2 ? 'The top could be stronger. Paint dries paler than it looks.' : 'A good strong evening sky.'],
          ['No gaps', grade(full, 0.8, 0.98), full < 0.94 ? 'Some bare paper shines through. Overlap the strokes and use more water.' : 'The wash covers the whole sheet.'],
        ];
      },
    },
    {
      title: 'Sea', uses: ['drybrush', 'flat'],
      do: ['Take Deep water, which is very pale to begin with. Start two finger widths below the horizon and paint from side to side, down to the tape.', 'Raise Paint clearly for each stroke. Water looks darker close to you.', 'Take Sparkle, a nearly dry brush. Pull it quickly along the horizon, from the left tape to the middle, then from the right tape to the middle.', 'Do the same just below, until you meet the deep water. Leave the middle lighter: that is the path of the sun.'],
      look: 'Broken specks of yellow should shine through the dry strokes. Do not go over them twice.',
      faults: [['No sparkle', 'The brush was too wet or went over the same place again.'], ['A sloping horizon', 'Move your whole arm, not your wrist. Look at the end of the line, not at the brush.']],
      brushes: [['Deep water', { tool: 'paint', shape: 'flat', size: 40, water: 0.7, strength: 0.2, mix: { ultra: 2, rose: 1, phthalo: 1 } }], ['Sparkle', { tool: 'paint', shape: 'flat', size: 18, water: 0.09, strength: 0.78, mix: { ultra: 2, rose: 1, phthalo: 1 } }]],
      *demo(h) {
        const [[, deep], [, dry]] = this.brushes; h.pick(deep); for (let i = 0; i < 4; i++) { h.pick({ strength: 0.2 + i * 0.15 }); yield* h.stroke(across(H + 124 + i * 62), 16); }
        h.pick(dry); for (const [y, gap] of [[H + 19, 80], [H + 52, 55], [H + 84, 30], [H + 112, 0]]) { yield* h.stroke([[F[0] - 6, y], [512 - gap, y]], 22); yield* h.stroke([[F[2] + 6, y], [512 + gap, y]], 22); }
      },
      check({ layer, sheet }) {
        const band = [X0, H + 6, X1, H + 66], broken = layer.cover(band), above = layer.cover([X0, H - 60, X1, H - 9]), e = layer.edge(() => H, X0, X1, 50), low = mean([0, 1, 2, 3].map((i) => layer.cover([X0 + i * 220, 560, X0 + (i + 1) * 220, F[3] - 8]))), k = darkness(sheet, [X0, 640, X1, F[3] - 8]) / Math.max(darkness(sheet, band), 0.02);
        if (low < 0.3 && broken < 0.05) return [['Water', 5, 'Paint the water first, from below the horizon down to the tape.']];
        return [
          ['Sparkle', broken > 0.6 ? grade(broken, 0.93, 0.72) : grade(broken, 0.08, 0.3), broken > 0.78 ? 'The sparkle is painted over. Use a nearly dry brush, quickly, once.' : broken < 0.22 ? 'There is hardly any paint near the horizon. Drag the dry brush along it.' : 'Light sparkles on the water.'],
          ['Level horizon', Math.min(grade(above, 0.2, 0.02), grade(e.wander, 26, 8)), above > 0.08 ? 'Water has run up into the sky. Let the top edge of the brush just touch the line.' : e.wander > 15 ? 'The water does not reach the horizon everywhere. Follow the line with the edge of the brush.' : 'The horizon is level and clean.'],
          ['Darker towards you', grade(k, 1, 2), k < 1.5 ? 'The water should get darker towards the bottom. Raise Paint for every stroke.' : 'The water gets deeper towards you.'],
          ['No gaps below', grade(low, 0.75, 0.98), low < 0.92 ? 'There are bare spots in the deep water. Use more water and overlap the strokes.' : 'The deep water is well covered.'],
        ];
      },
    },
    {
      title: 'Land and boat', uses: ['strength'],
      do: ['Take Dark shape. Fill the headland on the left, from the pencil line down to the horizon.', 'Take Fine brush. Paint the hull of the boat in one stroke, then fill the two sails.', 'Use the darkest, thickest paint you can: butter.', 'No windows, no ropes, no birds. A silhouette has no details.'],
      look: 'The outline says everything, so go slowly along the edges and quickly inside.',
      faults: [['Grey instead of dark', 'There was too much water in the brush. Raise Paint and lower Water.'], ['A blob instead of a boat', 'Leave a thin line of light between the two sails.']],
      brushes: [['Dark shape', { tool: 'paint', shape: 'round', size: 12, water: 0.55, strength: 0.95, mix: { ultra: 1, sienna: 1 } }], ['Fine brush', { tool: 'paint', shape: 'round', size: 4, water: 0.55, strength: 0.97, mix: { ultra: 1, sienna: 1 } }]],
      *demo(h) {
        const [[, dark], [, fine]] = this.brushes; h.pick(dark);
        for (let y = H - 11; y > cape(60) + 14; y -= 15) { let end = 60; while (end < 340 && cape(end + 10) + 13 < y) end += 4; yield* h.stroke([[F[0] - 26, y], [end, y]], 9); }
        h.pick({ size: 9 }); const top = []; for (let x = F[0] - 26; x < 272; x += 10) top.push([x, cape(Math.max(x, 48)) + 10]); yield* h.stroke(top, 7); h.pick({ size: 4 }); const tip = []; for (let x = 252; x < 340; x += 8) tip.push([x, Math.min(cape(x) + 5, H - 5)]); yield* h.stroke(tip, 6); yield* h.stroke([[256, H - 5], [360, H - 4]], 6); yield* h.stroke([[256, H - 12], [306, H - 10]], 6);
        h.pick(fine); yield* h.stroke([[610, 419], [700, 418]], 5); yield* h.stroke([[616, 426], [694, 426]], 5); yield* h.stroke([[624, 431], [684, 431]], 5);
        for (let y = 316; y < 400; y += 7) yield* h.stroke([[662, y], [662 + (y - 300) * 0.37, y + 1]], 4); yield* h.stroke([[663, 300], [663, 402]], 6); yield* h.stroke([[664, 401], [701, 401]], 5); yield* h.stroke([[664, 304], [702, 400]], 6);
        for (let y = 338; y < 400; y += 7) yield* h.stroke([[648, y], [648 - (y - 322) * 0.36, y + 1]], 4); yield* h.stroke([[647, 326], [647, 401]], 6); yield* h.stroke([[647, 401], [619, 401]], 5);
      },
      check({ layer, sheet }) {
        const land = [], edge = []; for (let x = F[0] + 8; x < 300; x += 8) { land.push(layer.cover([x, cape(x + 4) + 10, x + 8, H - 6])); edge.push(layer.cover([x, cape(x + 4) - 46, x + 8, cape(x + 4) - 14])); }
        const full = mean(land), over = mean(edge); if (full < 0.15) return [['Headland', 8, 'Fill the headland on the left first.']];
        const tone = darkness(sheet, [60, H - 40, 190, H - 8]), sail = layer.cover([661, 366, 684, 400]), sail2 = layer.cover([628, 374, 648, 400]), hull = layer.cover([626, 418, 684, 430]), boat = Math.min(sail, sail2, hull), top = mean(darks(sheet, ROUND_BOAT).slice(0, 80)), blob = layer.cover(ROUND_BOAT);
        const extra = (layer.cover([400, F[1] + 10, 570, F[3] - 10]) + layer.cover([740, F[1] + 10, X1, F[3] - 10]) + layer.cover([X0, F[1] + 10, 380, 250])) / 3;
        return [
          ['Really dark', Math.min(grade(tone, 0.45, 1), grade(top, 0.5, 1.1)), tone < 0.85 || top < 0.95 ? 'The shapes are not dark enough. Use Butter and less water.' : 'The shapes stand out against the light.'],
          ['Solid headland', Math.min(grade(full, 0.6, 0.93), grade(over, 0.4, 0.06)), over > 0.2 ? 'The headland has grown over its pencil line. Use a smaller brush along the edge.' : full < 0.9 ? 'There are holes in the headland. Fill it down to the horizon.' : 'The headland is solid and clean.'],
          ['The boat', Math.min(grade(boat, 0.15, 0.75), grade(blob, 0.6, 0.4)), blob > 0.48 ? 'The boat has become a blob. Use the fine brush and stay inside the lines.' : boat < 0.6 ? 'Part of the boat is missing. Fill the hull and both sails.' : 'You can tell at once that it is a boat.'],
          ['Kept simple', grade(extra, 0.05, 0.006), extra > 0.018 ? 'There are extra marks in the sky or the water. Leave the quiet parts quiet.' : 'No unnecessary marks.'],
        ];
      },
    },
  ],
};
