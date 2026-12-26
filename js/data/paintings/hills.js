// Sky and hills: layers that get darker as they come closer.
import { grade, mean, median, spread } from '../../measure.js';
import { F, X0, X1, rise, along, points, depth, darks, onShiny } from './common.js';

// the ridges, as y for every x
const far = (x) => 344 - 40 * Math.sin((x - 20) / 118) - 20 * Math.sin(x / 61 + 0.8);
const mid = (x) => 456 + 32 * Math.sin(x / 170 + 1.2) - 13 * Math.sin(x / 73);
const near = (x) => 622 - 62 * rise(260, 800, x) + 8 * Math.sin(x / 90);
const TREES = [[690, 128], [752, 168], [806, 112]];                 // x of the trunk, height

/** Steps 2 and 3 are the same move on two hills. */
function hill(line, base, tone) {
  return ({ layer, sheet }) => {
    const e = layer.edge(line, X0, X1), body = layer.along(layer.tone, line, 18, 46, X0, X1), foot = layer.along(layer.tone, line, base - 14, base + 14, X0, X1);
    if (body < 0.03 || e.share < 0.4) return [['Hill', 5, 'Paint the hill first: one long stroke just under the pencil line.']];
    // the biggest sudden drop on the way down, in thirteen strips
    const left = foot / body, step = median(Array.from({ length: 13 }, (_, i) => { const x = X0 + i * 67, drop = []; for (let d = 40; d < base + 40; d += 10) drop.push(layer.along(layer.tone, line, d, d + 10, x, x + 67)); return Math.max(...drop.slice(1).map((v, k) => drop[k] - v)); })) / body;
    return [
      ['Crisp top', grade(e.width, 24, 8), e.width > 14 ? 'The top edge went soft. Keep clean water away from it, and paint it on dry paper.' : 'The top stands out cleanly.'],
      ['Mist at the foot', Math.min(grade(left, 0.6, 0.15), grade(step, 0.5, 0.26)), step > 0.38 ? 'There is a hard edge at the bottom. Bring the clean, damp brush in sooner, while the paint is still shiny.' : left > 0.3 ? 'The colour runs down too far. Stop higher up and let clean water carry it into nothing.' : 'The foot melts into mist.'],
      ['Follows the line', Math.min(grade(e.wander, 40, 10), grade(e.share, 0.6, 1)), e.share < 0.95 ? 'Part of the ridge is missing. Carry the stroke across to the tape on both sides.' : e.wander > 22 ? 'The ridge is far from your pencil line. Go slower and let the top of the brush touch the line.' : 'The ridge sits on the line.'],
      tone(body, sheet),
    ];
  };
}
export const hills = {
  title: 'Sky and hills', level: 'Medium', skill: 'Layers that get darker as they come closer.',
  why: 'Things far away look pale, bluish and soft at the foot. Things close by are dark, warm and sharp. Paint those differences and flat paper turns into miles of land.',
  look: 'Every layer has to be darker than the one behind it. Look at the finished picture through half-closed eyes: you should count four clear tones.',
  real: 'Tape a postcard to a board and draw the three ridges lightly in pencil. Use the same order: sky, far hills, middle hills, near hill, trees. Let it dry fully between steps, about ten minutes each. A hairdryer helps. Paint it three times in one week.',
  paper: 'cold', frame: F, alt: 'Blue sky fading to a warm horizon, two misty blue ridges, and a dark green hill with three pine trees',
  lines: [{ points: points(far), until: 1 }, { points: points(mid), until: 2 }, { points: points(near), until: 3 }, ...TREES.map(([x, tall]) => ({ points: [[x, near(x) + 4], [x, near(x) - tall]], until: 4 }))],
  steps: [
    {
      title: 'Sky', uses: ['graded'],
      do: ['Press Tilt board. Start with Sky blue and paint one stroke across the top. Paint over the tape: the paper under it stays white.', 'Work down in overlapping strokes. Lower Paint a little for each one.', 'When you reach the far hills, the blue should be almost gone. Change to Warm light and carry on without a pause.', 'Go straight over the pencil lines, all the way down to the tape. The warm colour will glow through everything you paint later.', 'Lay the board flat again.'],
      look: 'Pale colour at the horizon is what makes the sky look deep. Be brave with water down there.',
      faults: [['Stripes', 'The strokes did not overlap, or the edge had dried. Load more water and keep going.'], ['Too much blue behind the hills', 'Thin the paint sooner. The hills need a pale background.']],
      brushes: [['Sky blue', { tool: 'paint', shape: 'flat', size: 50, water: 0.72, strength: 0.58, mix: { ultra: 1, phthalo: 1 } }], ['Warm light', { tool: 'paint', shape: 'flat', size: 50, water: 0.7, strength: 0.16, mix: { ochre: 2, rose: 1 } }]],
      *demo(h) {
        const [[, blue], [, warm]] = this.brushes; h.pick(blue); h.studio.level(true);
        for (let i = 0; i < 9; i++) { const y = F[1] + 46 + i * 74; h.pick(i > 3 ? warm : { strength: 0.58 - i * 0.12 }); yield* h.stroke([[F[0] - 6, y], [F[2] + 6, y]], 16); }
        yield* h.wait(300); h.studio.level(false);
      },
      check({ layer }) {
        // Red light is what blue paint takes away, so the warm strokes do not count as blue.
        const n = 40, h = (440 - F[1] - 16) / n, rows = Array.from({ length: n }, (_, i) => layer.layers([X0, F[1] + 16 + i * h, X1, F[1] + 16 + (i + 1) * h])[0]), top = mean(rows.slice(0, 8)), end = mean(rows.slice(-8));
        if (top < 0.12) return [['Blue on top', 8, 'The top of the sky is almost bare. Begin with a strong blue.']];
        const step = rows.slice(1).map((v, i) => (rows[i] - v) / top), big = Math.max(...step), wrong = step.slice(6).filter((v) => v < -0.05).length, full = layer.cover([X0, F[1] + 8, X1, 330]);
        return [
          ['Smooth fade', Math.min(grade(big, 0.27, 0.1), grade(wrong, 4, 0)), wrong > 1 ? 'The sky gets darker again further down. Thin the paint for every new stroke.' : big > 0.18 ? 'There is a visible step in the sky. Make smaller changes and overlap the strokes.' : 'The blue fades without a step.'],
          ['Pale horizon', grade(end / top, 0.5, 0.15), end / top > 0.24 ? 'There is still a lot of blue at the horizon. Lower Paint sooner, or change to Warm light earlier.' : 'The horizon glows.'],
          ['Blue on top', grade(top, 0.15, 0.65), top < 0.5 ? 'The top could be stronger. Paint dries paler than it looks.' : 'A good strong blue at the top.'],
          ['No gaps', grade(full, 0.8, 0.98), full < 0.94 ? 'Some paper shines through in the sky. Overlap the strokes and use more water.' : 'The sky is well covered.'],
        ];
      },
    },
    {
      title: 'Far hills', uses: ['soften', 'strength'],
      do: ['Take Pale violet. Paint one long stroke with its top edge on the upper pencil line.', 'Add one more stroke just below it, touching the first.', 'Straight away, take Clean, damp and run along the bottom edge. Do it again a little lower, so the colour melts into mist.', 'Leave the top edge alone. It has to stay crisp.'],
      look: 'You have a few seconds only. Know where your second brush is before you start.',
      faults: [['A hard line at the foot', 'The edge had dried. Next time bring the damp brush in sooner.'], ['The hills jump forward', 'They are too dark. Far away means pale: use less paint.']],
      brushes: [['Pale violet', { tool: 'paint', shape: 'round', size: 30, water: 0.62, strength: 0.34, mix: { ultra: 2, rose: 1 } }], ['Clean, damp', { tool: 'water', shape: 'round', size: 28, water: 0.44 }]],
      *demo(h) {
        const [[, violet], [, damp]] = this.brushes; h.pick(violet); for (const d of [30, 66]) yield* h.stroke(along(far, d), 18);
        h.pick(damp); for (const d of [104, 134, 162]) yield* h.stroke(along(far, d), 18);
      },
      check: hill(far, 150, (v) => ['Far away', v > 0.2 ? grade(v, 0.55, 0.3) : grade(v, 0.03, 0.1), v > 0.36 ? 'Too dark for something so far away. Use less paint, more like tea.' : v < 0.08 ? 'You can hardly see the hills. Use a little more paint.' : 'Pale enough to look far away.']),
    },
    {
      title: 'Middle hills', uses: ['glaze', 'soften'],
      do: ['The first hills are dry now, so this layer will sit cleanly on top of them.', 'Take Blue green. It is darker than the far hills. Paint along the second pencil line, then one stroke below it.', 'Soften the foot with Clean, damp, just as before.'],
      look: 'Compare the two ridges. The nearer one must be clearly darker, or they melt into one.',
      faults: [['Both ridges look the same', 'The jump in paint was too small. Go one step up, from Coffee to Milk.'], ['The first hills smear', 'They were not dry, or you brushed the same spot too often.']],
      brushes: [['Blue green', { tool: 'paint', shape: 'round', size: 30, water: 0.62, strength: 0.6, mix: { ultra: 2, ochre: 1, phthalo: 1 } }], ['Clean, damp', { tool: 'water', shape: 'round', size: 28, water: 0.44 }]],
      *demo(h) {
        const [[, green], [, damp]] = this.brushes; h.pick(green); for (const d of [30, 66]) yield* h.stroke(along(mid, d), 18);
        h.pick(damp); for (const d of [104, 134, 162]) yield* h.stroke(along(mid, d), 18);
      },
      check: hill(mid, 150, (v, sheet) => { const k = depth(sheet, mid) / Math.max(depth(sheet, far), 0.02); return ['Nearer than the last', k > 5 ? grade(k, 9, 6) : grade(k, 1.05, 1.45), k < 1.3 ? 'It is hardly darker than the hills behind it. Use more paint.' : k > 6 ? 'That is a very big jump. Leave some darkness for the near hill.' : 'It clearly stands in front of the far hills.']; }),
    },
    {
      title: 'Near hill', uses: ['wetwet', 'flat'],
      do: ['Take Warm green and the big brush. Paint along the third pencil line, then fill everything below it down to the tape.', 'Work quickly, so that the whole hill is still shiny when you finish.', 'Take Bushes, a thick dark mix. Touch it into the wet paint in six or more places and lift off. Do not stir.', 'Put more bushes low down and fewer near the top.'],
      look: 'The bushes should spread into soft clumps. If they stay small and sharp, the hill was already drying.',
      faults: [['Sharp dark dots', 'The hill was no longer shiny. Fill it faster, or use more water.'], ['The bushes disappear', 'The dark mix was too thin. The wet hill adds water of its own.']],
      brushes: [['Warm green', { tool: 'paint', shape: 'flat', size: 40, water: 0.7, strength: 0.7, mix: { lemon: 2, ultra: 2, sienna: 1 } }], ['Bushes', { tool: 'paint', shape: 'round', size: 26, water: 0.55, strength: 1, mix: { ultra: 2, lemon: 1, sienna: 1 } }]],
      *demo(h) {
        const [[, green], [, bush]] = this.brushes; h.pick(green); for (const d of [40, 100, 160]) yield* h.stroke(along(near, d), 18); yield* h.wait(20);
        h.pick(bush); for (const [x, y] of [[110, 690], [205, 664], [300, 700], [420, 672], [520, 690], [600, 640], [700, 688], [860, 640], [930, 690]]) yield* h.dab(x, y, 9);
      },
      check({ layer, sheet, log }) {
        const e = layer.edge(near, X0, X1, 60), k = depth(sheet, near) / Math.max(depth(sheet, mid), 0.02), full = mean(Array.from({ length: 58 }, (_, i) => { const x = F[0] + i * 16; return layer.cover([x, near(x + 8) + 16, x + 16, F[3] - 6]); }));
        if (full < 0.4) return [['Hill filled', grade(full, 0, 1) >> 1, 'Fill everything below the third pencil line, down to the tape.']];
        const paint = log.filter((n) => n.tool === 'paint'), drops = paint.filter((n) => n.strength > paint[0].strength + 0.1), wet = onShiny(drops), low = Array.from({ length: 78 }, (_, i) => { const x = X0 + (i % 26) * 33, y = 640 + Math.floor(i / 26) * 25; return sheet.layers([x, y, x + 33, y + 25])[0]; }), clumps = spread(low) / mean(low);
        return [
          ['Soft bushes', drops.length < 3 ? 15 : Math.min(grade(wet, 0.3, 0.9), grade(clumps, 0.04, 0.12)), drops.length < 3 ? 'Touch in some bushes with the thick dark mix while the hill is still shiny.' : wet < 0.7 ? 'The hill was already drying when the bushes went in. Fill it faster and drop them in at once.' : clumps < 0.09 ? 'The bushes hardly show. Use thicker paint for them.' : 'The bushes melt into the hill.'],
          ['Nearest and darkest', grade(k, 1.03, 1.35), k < 1.25 ? 'The near hill should be clearly darker than the hills behind it. Use more paint.' : 'It stands well in front.'],
          ['Hill filled', grade(full, 0.75, 0.98), full < 0.94 ? 'There are bare spots in the hill. Use more water and overlap the strokes.' : 'The hill is well filled.'],
          ['Crisp top', Math.min(grade(e.width, 28, 12), grade(e.wander, 40, 14)), e.wander > 22 ? 'The top of the hill is far from the pencil line. Go slower along the edge.' : e.width > 18 ? 'The top edge is soft. The paper has to be dry before you start this hill.' : 'The hill has a clean edge.'],
        ];
      },
    },
    {
      title: 'Trees and grass', uses: ['strength'],
      do: ['Take Tree dark. For each pencil line, pull the trunk from the top down.', 'Add branches in a zigzag: narrow at the top, wider below. Leave gaps so that light comes through.', 'Take Grass, the smallest brush. Pull some short, quick blades from the tip down, in loose groups along the bottom.', 'Then stop. Most paintings are spoiled by the last ten strokes.'],
      look: 'The trees are the darkest thing in the picture, in front of the palest mist. That is why the eye goes there first.',
      faults: [['Trees like green balloons', 'Leave gaps between the branches and use a smaller brush.'], ['Grey trees', 'Use the thickest paint: butter.']],
      brushes: [['Tree dark', { tool: 'paint', shape: 'round', size: 5, water: 0.55, strength: 0.97, mix: { ultra: 2, sienna: 1, phthalo: 1 } }], ['Grass', { tool: 'paint', shape: 'round', size: 3, water: 0.45, strength: 1, mix: { ultra: 2, sienna: 1, lemon: 1 } }]],
      *demo(h) {
        const [[, tree], [, grass]] = this.brushes;
        for (const [x, tall] of TREES) {
          const y = near(x) + 6, top = y - tall, n = Math.round(tall / 15); h.pick({ ...tree, size: 3 }); yield* h.stroke([[x, top], [x, y]], 9); h.pick({ size: 4.5 });
          // down the tree in short zigzags, a fresh brush for every four branches
          for (let k = 0; k < n - 1; k += 4) { const zig = [[x, top + 6 + k * 14]]; for (let i = k; i < Math.min(k + 4, n - 1); i++) { const w = 5 + i * 3.6, yy = top + 8 + i * 14, side = i % 2 ? 1 : -1; zig.push([x + side * w, yy + 8], [x, yy + 7], [x - side * w * 0.8, yy + 11], [x, yy + 13]); } yield* h.stroke(zig, 7); }
        }
        h.pick(grass); for (const [x, big] of [[86, 1], [150, 0.7], [262, 0.9], [420, 0.7], [508, 1.1], [610, 0.7], [868, 1], [934, 1.2]]) for (const [dx, lean, tall] of [[-10, -20, 40], [-3, -7, 58], [5, 6, 66], [12, 17, 50], [19, 30, 34]]) yield* h.stroke([[x + dx + lean * big, 718 - tall * big], [x + dx + lean * 0.35, 718 - tall * big * 0.5], [x + dx, 718]], 14);
      },
      check({ layer, sheet }) {
        const zone = [640, 400, 856, 541], v = darks(sheet, zone), top = mean(v.slice(0, 60)), back = mean(v.slice(-1600)), share = layer.cover(zone);
        const pieces = Array.from({ length: 24 }, (_, i) => layer.cover([zone[0] + i * 9, zone[1], zone[0] + (i + 1) * 9, zone[3]])).filter((c) => c > 0.04).length, floor = [X0, 650, X1, F[3] - 6], grass = layer.cover(floor);
        let air = 0; for (let x = X0; x < X1; x += 8) if (x < zone[0] || x > zone[2]) air = Math.max(air, 0) + layer.cover([x, F[1] + 10, x + 8, near(x) - 90]) * 8; air /= X1 - X0;
        if (share < 0.01) return [['Trees', 5, 'Paint the trees first, on the three upright pencil lines.']];
        return [
          ['Darkest darks', grade(top - back, 0.6, 1.2), top - back < 1.05 ? 'The trees are not dark enough. Use Butter and very little water.' : 'The trees stand out strongly against the mist.'],
          ['Light between branches', Math.min(share > 0.4 ? grade(share, 0.75, 0.45) : grade(share, 0.02, 0.08), grade(pieces, 2, 8)), share > 0.52 ? 'The trees have become one dark mass. Use a smaller brush and leave gaps.' : pieces < 6 || share < 0.06 ? 'There is not much tree yet. Add branches on all three trunks.' : 'The trees look airy.'],
          ['Grass', grass > 0.3 ? grade(grass, 0.7, 0.4) : grade(grass, 0.01, 0.1), grass > 0.45 ? 'The grass has covered the hill. A few loose groups are enough.' : grass < 0.07 ? 'There is hardly any grass. Pull some quick blades with the smallest brush.' : 'The grass is light and loose.'],
          ['Knowing when to stop', grade(air, 0.12, 0.02), air > 0.05 ? 'There are extra marks in the sky or on the far hills. Leave the quiet parts quiet.' : 'You left the quiet parts alone.'],
        ];
      },
    },
  ],
};
