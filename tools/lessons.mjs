// Tests that the lessons and the steps of the paintings judge fairly. Three painters try every one:
//
//   example   the demo of the lesson itself: must score 80 or more
//   shaky     the demo with a trembling hand and uneven speed, like a careful learner: must score 60 or more
//   mistakes  typical beginner errors: must score under 60, and the advice must be about that error
//
//   npm run lessons                          everything: about five minutes
//   npm run lessons -- --only=flat,hills     some lessons or paintings
//   npm run lessons -- --raw                 also print every measured value with its worst and best limit, for tuning
//
// Scores are printed, and one picture with every sheet goes to tools/out/lessons.png.
import fs from 'node:fs';
import path from 'node:path';
import { openPage } from './page.mjs';
import { ROOT } from './static.mjs';

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(','), OUT = path.join(ROOT, 'tools', 'out'), t0 = Date.now(); fs.mkdirSync(OUT, { recursive: true });

// [lesson, what goes wrong, the part of the score that must be low, how it is painted]. Runs inside the page.
const MISTAKES = [
  ['strength', 'same mix in every box', 'Even steps', function* (h, L) { h.pick({ ...L.setup, strength: 0.5 }); for (let i = 0; i < 5; i++) for (const y of [284, 348, 412, 476]) yield* h.stroke([[79 + i * 178, y], [233 + i * 178, y]], 9); }],
  ['flat', 'each stroke dries first', 'Even tone', function* (h, L) { h.pick(L.setup); for (let i = 0; i < 6; i++) { const y = 218 + i * 66.4; yield* h.stroke([[202, y], [822, y]], 12); yield* h.until('dry', 512, y); } }],
  ['flat', 'goes back in while damp', 'Even tone', function* (h, L) { yield* L.demo(h); yield* h.until('damp', 512, 400); h.pick({ shape: 'round', size: 30, water: 1 }); yield* h.stroke([[300, 300], [700, 420]], 12); yield* h.stroke([[320, 480], [640, 330]], 12); }],
  ['graded', 'never thins the paint', 'Fades to nothing', function* (h, L) { h.pick(L.setup); h.studio.level(true); for (let i = 0; i < 8; i++) { const y = 214 + i * 48.6; yield* h.stroke([[202, y], [822, y]], 13); } }],
  ['graded', 'three big jumps, dry between', 'Smooth fade', function* (h, L) { h.pick({ ...L.setup, size: 70 }); for (let i = 0; i < 3; i++) { h.pick({ strength: 0.7 - i * 0.3 }); const y = 244 + i * 140; yield* h.stroke([[202, y], [822, y]], 13); yield* h.until('dry', 512, y); } }],
  ['soften', 'comes back too late', 'Soft lower edge', function* (h, L) { h.pick(L.setup); yield* h.stroke([[210, 290], [814, 290]], 14); yield* h.untilDry(); h.pick({ tool: 'water', water: 0.42, size: 26 }); yield* h.stroke([[205, 344], [820, 344]], 14); }],
  ['soften', 'softens both sides', 'Crisp upper edge', function* (h, L) { yield* L.demo(h); h.pick({ tool: 'water', water: 0.44 }); for (const y of [250, 218, 186]) yield* h.stroke([[205, y], [820, y]], 14); }],
  ['wetwet', 'paints on dry paper', 'Timing', function* (h) { h.pick({ tool: 'paint', shape: 'round', size: 24, water: 0.5, strength: 0.85, mix: { rose: 1 } }); for (const [x, y] of [[465, 335], [550, 330], [508, 400]]) yield* h.dab(x, y, 12); }],
  ['wetwet', 'waits until it is dry', 'Timing', function* (h, L) { h.pick(L.setup); for (const [y, r] of [[250, 118], [320, 165], [390, 172], [460, 155], [520, 110]]) yield* h.stroke([[512 - r, y], [512 + r, y]], 14); yield* h.untilDry(); h.pick({ tool: 'paint', shape: 'round', size: 22, water: 0.5 }); for (const [x, y] of [[465, 335], [550, 330], [508, 400]]) yield* h.dab(x, y, 12); }],
  ['glaze', 'does not wait', 'Dry first layer', function* (h, L) { h.pick(L.setup); for (const x of [472, 552]) yield* h.stroke([[x, 144], [x, 624]], 14); h.pick({ mix: { phthalo: 1 }, strength: 0.42 }); for (const y of [344, 424]) yield* h.stroke([[202, y], [822, y]], 14); }],
  ['drybrush', 'brush far too wet', 'Sparkle', function* (h, L) { h.pick({ ...L.setup, water: 0.6 }); yield* h.stroke([[180, 336], [844, 336]], 20); yield* h.stroke([[180, 412], [844, 412]], 20); }],
  ['match', 'the same grey everywhere', '', function* (h, L) { h.pick({ ...L.setup, mix: { neutral: 1 }, strength: 0.3 }); for (let i = 0; i < 3; i++) for (const y of [400, 470, 540]) yield* h.stroke([[124 + i * 280, y], [340 + i * 280, y]], 9); }],
];

// The same for the steps of a painting: [painting, number of the step, what goes wrong, part, how it is painted].
const SLIPS = [
  ['hills', 1, 'never thins the blue', 'Pale horizon', function* (h, st) { h.pick(st.brushes[0][1]); h.studio.level(true); for (let i = 0; i < 9; i++) yield* h.stroke([[42, 90 + i * 74], [982, 90 + i * 74]], 16); }],
  ['hills', 1, 'lets each stroke dry', 'Smooth fade', function* (h, st) { h.pick(st.brushes[0][1]); for (let i = 0; i < 4; i++) { const y = 90 + i * 98; h.pick({ strength: 0.62 - i * 0.14 }); yield* h.stroke([[42, y], [982, y]], 16); yield* h.until('dry', 512, y); } h.pick(st.brushes[1][1]); for (let i = 0; i < 4; i++) yield* h.stroke([[42, 470 + i * 70], [982, 470 + i * 70]], 16); }],
  ['hills', 2, 'does not soften the foot', 'Mist at the foot', function* (h, st) { let n = 0; for (const y of st.demo(h)) { if (h.studio.brush.tool === 'water') return; yield y; } }],
  ['hills', 2, 'far too dark', 'Far away', function* (h, st) { yield* st.demo(alter(h, { brush: (b) => (b.tool === 'paint' ? { ...b, strength: 0.85 } : b) })); }],
  ['hills', 2, 'softens the top as well', 'Crisp top', function* (h, st) { yield* st.demo(h); h.pick(st.brushes[1][1]); const top = (x) => 344 - 40 * Math.sin((x - 20) / 118) - 20 * Math.sin(x / 61 + 0.8); for (const d of [8, -20, -44]) { const p = []; for (let x = 42; x < 990; x += 24) p.push([x, top(x) + d]); yield* h.stroke(p, 18); } }],
  ['hills', 3, 'as pale as the far hills', 'Nearer than the last', function* (h, st) { yield* st.demo(alter(h, { brush: (b) => (b.tool === 'paint' ? { ...b, strength: 0.26 } : b) })); }],
  ['hills', 4, 'bushes after it has dried', 'Soft bushes', function* (h, st) { for (const y of st.demo(h)) { yield y; if (h.studio.brush.size === st.brushes[1][1].size && h.studio.sim.active && !h.late) { h.late = true; yield* h.untilDry(); } } }],
  ['hills', 4, 'forgets the bushes', 'Soft bushes', function* (h, st) { for (const y of st.demo(h)) { if (h.studio.brush.size === st.brushes[1][1].size) return; yield y; } }],
  ['hills', 5, 'trees like balloons', 'Light between branches', function* (h, st) { h.pick({ ...st.brushes[0][1], size: 30 }); for (const x of [690, 752, 806]) yield* h.stroke([[x, 430], [x, 550]], 8); }],
  ['hills', 5, 'pale trees', 'Darkest darks', function* (h, st) { yield* st.demo(alter(h, { brush: (b) => (b.strength > 0.5 ? { ...b, strength: 0.3 } : b) })); }],
  ['hills', 5, 'does not stop', 'Knowing when to stop', function* (h, st) { yield* st.demo(h); h.pick({ size: 9 }); for (let i = 0; i < 9; i++) yield* h.stroke([[90 + i * 58, 130], [130 + i * 58, 400]], 14); }],

  ['sea', 1, 'never thins the violet', 'Glowing horizon', function* (h, st) { h.pick(st.brushes[0][1]); h.studio.level(true); for (let i = 0; i < 9; i++) yield* h.stroke([[42, 90 + i * 74], [982, 90 + i * 74]], 16); }],
  ['sea', 2, 'sparkle with a wet brush', 'Sparkle', function* (h, st) { yield* st.demo(alter(h, { brush: (b) => (b.water < 0.2 ? { ...b, water: 0.65 } : b) })); }],
  ['sea', 2, 'the same blue everywhere', 'Darker towards you', function* (h, st) { yield* st.demo(alter(h, { brush: (b) => ({ ...b, strength: b.water < 0.2 ? 1 : 0.14 }) })); }],
  ['sea', 3, 'grey shapes', 'Really dark', function* (h, st) { yield* st.demo(alter(h, { brush: (b) => (b.strength ? { ...b, strength: 0.35 } : b) })); }],
  ['sea', 3, 'brush far too big', 'The boat', function* (h, st) { yield* st.demo(alter(h, { brush: (b) => ({ ...b, size: b.size * 3.5 }) })); }],
  ['sea', 3, 'adds birds and waves', 'Kept simple', function* (h, st) { yield* st.demo(h); h.pick({ size: 7 }); for (let i = 0; i < 8; i++) { yield* h.stroke([[90 + i * 110, 110 + (i % 3) * 40], [120 + i * 110, 130 + (i % 3) * 40], [150 + i * 110, 110 + (i % 3) * 40]], 8); yield* h.stroke([[80 + i * 110, 520 + (i % 4) * 40], [160 + i * 110, 520 + (i % 4) * 40]], 8); } }],

  ['pear', 1, 'paints over the highlight', 'White highlight', function* (h, st) { let n = 0; for (const y of st.demo(h)) { yield y; if (!n && h.studio.log.length === 3) { n = 1; } } h.pick(st.brushes[0][1]); yield* h.stroke([[390, 420], [440, 420]], 8); }],
  ['pear', 1, 'red after it has dried', 'Soft blush', function* (h, st) { let late = false; for (const y of st.demo(h)) { yield y; if (!late && h.studio.brush.mix.scarlet) { late = true; h.studio.up(); yield* h.untilDry(); } } }],
  ['pear', 2, 'does not soften the shadow', 'Soft turn', function* (h, st) { yield* st.demo(alter(h, { points: (p, b) => (b.tool === 'water' ? null : p) })); }],
  ['pear', 2, 'shadow all over', 'Light side kept', function* (h, st) { yield* st.demo(h); h.pick(st.brushes[0][1]); for (const x of [360, 400, 440]) yield* h.stroke([[x, 420], [x, 570]], 12); }],
  ['pear', 3, 'stops far from the outline', 'Clean outline', function* (h, st) { h.pick(st.brushes[1][1]); for (let y = 70; y < 510; y += 48) { if (y < 170) { yield* h.stroke([[42, y], [982, y]], 20); continue; } yield* h.stroke([[42, y], [290, y]], 20); yield* h.stroke([[982, y], [650, y]], 20); } }],
  ['pear', 3, 'runs into the pear', 'Clean outline', function* (h, st) { yield* st.demo(alter(h, { points: (p) => p.map(([x, y]) => [x < 470 ? x + 34 : x - 34, y]) })); }],
  ['pear', 4, 'the pear floats', 'Stands on the table', function* (h, st) { yield* st.demo(alter(h, { points: (p, b) => (b.size > 5 ? p.map(([x, y]) => [x + 40, y + 34]) : p) })); }],
  ['pear', 4, 'shadow equally dark to the end', 'Fades away', function* (h, st) { h.pick(st.brushes[0][1]); yield* h.stroke([[474, 632], [600, 616], [806, 602]], 11); yield* h.stroke([[536, 618], [640, 598], [806, 592]], 11); h.pick(st.brushes[2][1]); yield* h.stroke([[474, 212], [480, 186], [498, 158]], 5); }],

  ['lake', 1, 'paints on dry paper', 'Shiny paper', function* (h, st) { yield* st.demo(alter(h, { points: (p, b) => (b.tool === 'water' ? null : p) })); }],
  ['lake', 1, 'clouds everywhere', 'Light at the shore', function* (h, st) { yield* st.demo(h); h.pick(st.brushes[1][1]); for (const y of [270, 340, 400, 460]) yield* h.stroke([[60, y], [964, y]], 18); }],
  ['lake', 2, 'paints on dry paper', 'Soft trees', function* (h, st) { yield* st.demo(alter(h, { points: (p, b) => (b.tool === 'water' ? null : p) })); }],
  ['lake', 2, 'forgets the reflection', 'Reflection', function* (h, st) { yield* st.demo(alter(h, { points: (p, b) => (b.tool === 'paint' && p[0][1] > 396 ? null : p) })); }],
  ['lake', 3, 'forgets the reflections', 'Mirror length', function* (h, st) { yield* st.demo(alter(h, { points: (p, b) => (b.size === 11 ? null : p) })); }],
  ['lake', 3, 'reflections on dry paper', 'Softer than the trees', function* (h, st) { yield* st.demo(alter(h, { brush: (b) => (b.size === 11 ? { ...b, water: 0.6, size: 11 } : b), points: (p, b) => (b.tool === 'water' ? null : p) })); }],
  ['lake', 4, 'rubs only once', 'Light comes back', function* (h, st) { yield* st.demo(alter(h, { points: (p) => p.slice(0, 2) })); }],
  ['lake', 4, 'sloping lines', 'Level', function* (h, st) { yield* st.demo(alter(h, { points: (p) => p.map(([x, y]) => [x, y + (x - 190) * 0.6]) })); }],
  ['lake', 5, 'a fence', 'Not a fence', function* (h, st) { h.pick(st.brushes[0][1]); for (let i = 0; i < 8; i++) yield* h.stroke([[745 + i * 26, 470], [745 + i * 26, 730]], 18); }],
  ['lake', 5, 'thick stalks', 'Thin and dark', function* (h, st) { yield* st.demo(alter(h, { brush: (b) => ({ ...b, size: b.size * 4 }) })); }],
];

const lanes = await Promise.all([0, 1, 2].map(() => openPage({ width: 1024, height: 768, at: 'tools/blank.html' }))), errors = [], results = [];
const raw = process.argv.includes('--raw'); if (raw) for (const o of lanes) await o.page.route('**/js/measure.js', async (r) => { const a = await r.fetch(), t = await a.text(); await r.fulfill({ response: a, body: t.replace('grade = (v, bad, good) =>', 'grade = (v, bad, good) => (globalThis.raw ||= []).push([v, bad, good]) &&') }); });
const ready = await Promise.all(lanes.map((o) => o.page.evaluate(`(async () => {
  const { Studio, Hand } = await import('/js/studio.js'), { LESSONS, total } = await import('/js/data/lessons.js'), { Sheet, stepViews } = await import('/js/measure.js'), { PAINTINGS } = await import('/js/data/paintings.js');
  const s = new Studio(document.querySelector('#c')), MISTAKES = [${MISTAKES.map((m) => `[${JSON.stringify(m[0])}, ${JSON.stringify(m[1])}, ${JSON.stringify(m[2])}, ${m[3]}]`).join(',')}];
  const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  class Shaky extends Hand { constructor(st, r) { super(st); this.r = r; }
    *stroke(points, speed) { const out = []; let [x, y, p] = points[0], ox = (this.r() - 0.5) * 10, oy = (this.r() - 0.5) * 10; out.push([x + ox, y + oy, p]); for (const [tx, ty, tp] of points.slice(1)) { const n = Math.max(1, Math.round(Math.hypot(tx - x, ty - y) / 60)); for (let i = 1; i <= n; i++) { ox = ox * 0.7 + (this.r() - 0.5) * 9; oy = oy * 0.7 + (this.r() - 0.5) * 9; out.push([x + (tx - x) * i / n + ox, y + (ty - y) * i / n + oy, tp]); } x = tx; y = ty; } yield* super.stroke(out, speed * (0.6 + 0.6 * this.r())); yield* this.wait(20 + Math.floor(this.r() * 50)); } }
  window.attempt = (id, who) => {
    const L = LESSONS[id], r = seeded(7), t = L.round?.(r), h = who === 'shaky' ? new Shaky(s, r) : new Hand(s); s.newSheet(L.paper || 'cold'); s.watch = L.watch || []; let n = 0;
    for (const y of typeof who === 'number' ? MISTAKES[who][3](h, L) : L.demo(h, t)) { s.tick(y === 'wait' ? 8 : 2); if (++n % 10 === 0) s.sim.probeNow(); }
    s.level(false); s.dryNow(); const parts = L.check(new Sheet(s.sim.readColour()), s.log, t); s.sim.draw(); const c = document.createElement('canvas'); c.width = 512; c.height = 384; c.getContext('2d').drawImage(s.sim.canvas, 0, 0, 512, 384); return { parts, score: total(parts), raw: globalThis.raw?.splice(0), url: c.toDataURL('image/jpeg', 0.9) };
  };
  // A painting: every painter starts a step from the same sheet; the example comes last and is what the next step is painted on.
  // alter: a hand that follows the example but gets something wrong. brush changes a brush setting, points the way of a stroke (null: leaves it out)
  const alter = (h, { brush = (b) => b, points = (p) => p }) => ({ studio: h.studio, dab: (...a) => h.dab(...a), wait: (n) => h.wait(n), untilDry: () => h.untilDry(), pick: (b) => h.pick(brush({ ...b })), *stroke(p, v) { const q = points(p, h.studio.brush); if (q) yield* h.stroke(q, v); } }), SLIPS = [${SLIPS.map((m) => `[${JSON.stringify(m[0])}, ${m[1]}, ${JSON.stringify(m[2])}, ${JSON.stringify(m[3])}, ${m[4]}]`).join(',')}];
  let before = null;
  window.begin = (id) => { const P = PAINTINGS[id]; s.newSheet(P.paper, P.frame); s.keep(); before = s.sim.readColour(); return P.steps.map((st) => st.title); };
  window.step = (id, i, who) => {
    const st = PAINTINGS[id].steps[i], h = who === 'shaky' ? new Shaky(s, seeded(7)) : new Hand(s); s.back(); let n = 0;
    for (const y of typeof who === 'number' ? SLIPS[who][4](h, st) : st.demo(h)) { s.tick(y === 'wait' ? 8 : 2); if (++n % 10 === 0) s.sim.probeNow(); }
    s.level(false); s.dryNow(); const px = s.sim.readColour(), parts = st.check(stepViews(px, before, s.log)); s.sim.draw(); const c = document.createElement('canvas'); c.width = 512; c.height = 384; c.getContext('2d').drawImage(s.sim.canvas, 0, 0, 512, 384);
    if (who === 'example') { s.keep(); before = px; } return { parts, score: total(parts), raw: globalThis.raw?.splice(0), url: c.toDataURL('image/jpeg', 0.9) };
  };
  return { lessons: Object.keys(LESSONS), paintings: Object.keys(PAINTINGS) };
})()`).catch((e) => { errors.push(e.message); return { lessons: [], paintings: [] }; })));

const jobs = ready[0].lessons.filter((id) => !only || only.includes(id)).flatMap((id) => [[id, 'example'], [id, 'shaky'], ...MISTAKES.flatMap((m, i) => (m[0] === id ? [[id, i]] : []))]), order = new Map(jobs.map((j, i) => [j, i])), queue = [...jobs];
/** Compare one attempt with what this painter deserves. part: the part that has to be low after a mistake. */
async function judge(i, id, name, who, part, run) {
  try {
    const { raw: seen, ...r } = await run(), low = part && r.parts.find((p) => p[0] === part), slip = typeof who === 'number';
    const bad = slip ? (r.score >= 60 ? 'scores too high' : part && !(low?.[1] < 50) ? `"${part}" should be low` : '') : r.score < (who === 'example' ? 80 : 60) ? 'scores too low' : ''; if (bad) errors.push(`${id}, ${name}: ${bad}`);
    results.push({ i, id, name, bad, seen, ...r });
  } catch (e) { errors.push(`${id}, ${name}: ${e.message.split('\n')[0]}`); }
}
const lesson = async (o) => { for (let id; (id = paintings.shift());) await painting(o, id); for (let job; (job = queue.shift());) { const [id, who] = job, m = MISTAKES[who]; await judge(order.get(job), id, m ? m[1] : who, who, m?.[2], () => o.page.evaluate(([id, who]) => window.attempt(id, who), job)); } };
/** The steps of a painting build on each other, so one lane paints it from start to finish. (Sharing it was not faster: the graphics chip is the limit.) */
const paintings = ready[0].paintings.filter((p) => !only || only.includes(p));
const painting = async (o, id) => {
  let at = 1000 * (1 + ready[0].paintings.indexOf(id)); for (const [i, title] of (await o.page.evaluate((p) => window.begin(p), id)).entries())
    for (const who of ['shaky', ...SLIPS.flatMap((m, k) => (m[0] === id && m[1] === i + 1 ? [k] : [])), 'example']) { const m = SLIPS[who]; await judge(at++, id, `${title}: ${m ? m[2] : who}`, who, m?.[3], () => o.page.evaluate((a) => window.step(...a), [id, i, who])); }
};
if (!errors.length) await Promise.all(lanes.map(lesson));
results.sort((a, b) => a.i - b.i);
for (const r of results) console.log(`${r.bad ? 'x' : ' '} ${String(r.score).padStart(3)}  ${r.id}: ${r.name}\n${r.parts.map((p) => `         ${String(p[1]).padStart(3)} ${p[0]}: ${p[2]}`).join('\n')}${r.seen ? `\n             ${r.seen.map(([v, a, b]) => `${v.toFixed(3)} (${a} to ${b})`).join('  ')}` : ''}`);
if (results.length) {
  const url = await lanes[0].page.evaluate(async (rs) => {
    const n = 5, w = 384, h = 316, c = document.createElement('canvas'); c.width = n * w; c.height = Math.ceil(rs.length / n) * h; const g = c.getContext('2d'); g.fillStyle = '#ccc'; g.fillRect(0, 0, c.width, c.height); g.font = '16px sans-serif'; g.fillStyle = '#111';
    for (const [i, r] of rs.entries()) { const im = new Image(); im.src = r.url; await im.decode(); const x = (i % n) * w, y = Math.floor(i / n) * h; g.drawImage(im, x + 2, y + 24, w - 4, h - 28); g.fillText(`${r.score}  ${r.id}: ${r.name}`, x + 6, y + 18); } return c.toDataURL();
  }, results.map(({ url, score, id, name }) => ({ url, score, id, name })));
  fs.writeFileSync(path.join(OUT, 'lessons.png'), Buffer.from(url.split(',')[1], 'base64'));
}
for (const o of lanes) { errors.push(...o.errors); await o.shut(); }
console.log(`${results.length} attempts in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
if (errors.length) { console.error('\nFAILED\n  ' + errors.join('\n  ')); process.exit(1); } console.log('OK');
