// Tests that the lessons judge fairly. Three painters try every lesson:
//
//   example   the demo of the lesson itself: must score 80 or more
//   shaky     the demo with a trembling hand and uneven speed, like a careful learner: must score 60 or more
//   mistakes  typical beginner errors: must score under 60, and the advice must be about that error
//
//   npm run lessons                          everything
//   npm run lessons -- --only=flat,glaze     some lessons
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

const lanes = await Promise.all([0, 1].map(() => openPage({ width: 1024, height: 768, at: 'tools/blank.html' }))), errors = [], results = [];
const ready = await Promise.all(lanes.map((o) => o.page.evaluate(`(async () => {
  const { Studio, Hand } = await import('/js/studio.js'), { LESSONS, total } = await import('/js/data/lessons.js'), { Sheet } = await import('/js/measure.js');
  const s = new Studio(document.querySelector('#c')), MISTAKES = [${MISTAKES.map((m) => `[${JSON.stringify(m[0])}, ${JSON.stringify(m[1])}, ${JSON.stringify(m[2])}, ${m[3]}]`).join(',')}];
  const seeded = (a) => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  class Shaky extends Hand { constructor(st, r) { super(st); this.r = r; }
    *stroke(points, speed) { const out = []; let [x, y, p] = points[0], ox = (this.r() - 0.5) * 10, oy = (this.r() - 0.5) * 10; out.push([x + ox, y + oy, p]); for (const [tx, ty, tp] of points.slice(1)) { const n = Math.max(1, Math.round(Math.hypot(tx - x, ty - y) / 60)); for (let i = 1; i <= n; i++) { ox = ox * 0.7 + (this.r() - 0.5) * 9; oy = oy * 0.7 + (this.r() - 0.5) * 9; out.push([x + (tx - x) * i / n + ox, y + (ty - y) * i / n + oy, tp]); } x = tx; y = ty; } yield* super.stroke(out, speed * (0.6 + 0.6 * this.r())); yield* this.wait(20 + Math.floor(this.r() * 50)); } }
  window.attempt = (id, who) => {
    const L = LESSONS[id], r = seeded(7), t = L.round?.(r), h = who === 'shaky' ? new Shaky(s, r) : new Hand(s); s.newSheet(L.paper || 'cold'); s.watch = L.watch || []; let n = 0;
    for (const y of typeof who === 'number' ? MISTAKES[who][3](h, L) : L.demo(h, t)) { s.tick(y === 'wait' ? 8 : 2); if (++n % 10 === 0) s.sim.probeNow(); }
    s.level(false); s.dryNow(); const parts = L.check(new Sheet(s.sim.readColour()), s.log, t); s.sim.draw(); const c = document.createElement('canvas'); c.width = 512; c.height = 384; c.getContext('2d').drawImage(s.sim.canvas, 0, 0, 512, 384); return { parts, score: total(parts), url: c.toDataURL('image/jpeg', 0.9) };
  };
  return Object.keys(LESSONS);
})()`).catch((e) => { errors.push(e.message); return []; })));

const jobs = ready[0].filter((id) => !only || only.includes(id)).flatMap((id) => [[id, 'example'], [id, 'shaky'], ...MISTAKES.flatMap((m, i) => (m[0] === id ? [[id, i]] : []))]), order = new Map(jobs.map((j, i) => [j, i])), queue = [...jobs];
if (!errors.length) await Promise.all(lanes.map(async (o) => {
  for (let job; (job = queue.shift());) {
    const [id, who] = job, m = MISTAKES[who], name = m ? m[1] : who;
    try {
      const r = await o.page.evaluate(([id, who]) => window.attempt(id, who), job), low = m && r.parts.find((p) => p[0] === m[2]);
      const bad = m ? (r.score >= 60 ? 'scores too high' : m[2] && !(low?.[1] < 50) ? `"${m[2]}" should be low` : '') : r.score < (who === 'example' ? 80 : 60) ? 'scores too low' : ''; if (bad) errors.push(`${id}, ${name}: ${bad}`);
      results.push({ i: order.get(job), id, name, bad, ...r });
    } catch (e) { errors.push(`${id}, ${name}: ${e.message.split('\n')[0]}`); }
  }
}));
results.sort((a, b) => a.i - b.i);
for (const r of results) console.log(`${r.bad ? 'x' : ' '} ${String(r.score).padStart(3)}  ${r.id}: ${r.name}\n${r.parts.map((p) => `         ${String(p[1]).padStart(3)} ${p[0]}: ${p[2]}`).join('\n')}`);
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
