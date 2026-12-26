// Technique sheets: paints every effect the simulation should show, and saves pictures to tools/out/.
//
//   npm run sheet                            all technique scenes, side by side
//   npm run sheet -- --only=timing,layers    some of them
//   npm run sheet -- --paper=rough           smooth, cold or rough
//   npm run sheet -- --only=hills --keep     a practice painting after every step; --keep also replaces the pictures the page shows (img/)
//   npm run sheet -- --speed                 only measure how fast the simulation runs
//
// Look at these after changing js/shaders.js, js/sim.js or js/pigments.js.
import fs from 'node:fs';
import path from 'node:path';
import { openPage } from './page.mjs';
import { ROOT } from './static.mjs';
import { PAINTINGS } from '../js/data/paintings.js';

const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const paper = arg('paper', 'cold'), OUT = path.join(ROOT, 'tools', 'out'); fs.mkdirSync(OUT, { recursive: true });

// Each scene runs inside the page. `mid(name)` keeps a picture of that moment.
const SCENES = {
  strokes: async ({ s, h, play }) => {
    play((function* () {
      const P = (mix, strength, water, size = 24) => h.pick({ tool: 'paint', shape: 'round', mix, strength, water, size });
      ['lemon', 'ochre', 'scarlet', 'rose', 'ultra', 'phthalo', 'sienna', 'neutral'].forEach((id, i) => { window.at = [id, i]; });
      const ids = ['lemon', 'ochre', 'scarlet', 'rose', 'ultra', 'phthalo', 'sienna', 'neutral'];
      for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) { P({ [ids[i]]: 1 }, 0.25 + k * 0.28, 0.6, 20); yield* h.stroke([[50 + k * 110, 50 + i * 54], [125 + k * 110, 50 + i * 54]]); }
      P({ sienna: 1 }, 0.8, 0.08); yield* h.stroke([[430, 60], [960, 60]], 16); P({ ultra: 1 }, 0.8, 0.16); yield* h.stroke([[430, 120], [960, 120]], 16);
      P({ neutral: 1 }, 0.6, 0.6, 16); yield* h.stroke([[430, 190, 0.1], [600, 170, 0.9], [780, 210, 0.3], [960, 180, 0.02]]);
      P({ phthalo: 1 }, 0.5, 1); yield* h.stroke([[430, 260], [960, 260]]);
      const mixes = [{ lemon: 3, phthalo: 1 }, { lemon: 1, ultra: 1 }, { rose: 1, ultra: 1 }, { scarlet: 1, ultra: 1 }, { lemon: 2, scarlet: 1 }, { ultra: 1, sienna: 1 }, { phthalo: 1, sienna: 2 }, { ochre: 2, rose: 1 }];
      for (let i = 0; i < 8; i++) { P(mixes[i], 0.55, 0.6, 26); yield* h.stroke([[440 + (i % 4) * 135, 350 + (i >> 2) * 75], [520 + (i % 4) * 135, 350 + (i >> 2) * 75]]); }
      h.pick({ shape: 'flat', size: 26, mix: { ultra: 2, rose: 1 }, strength: 0.45, water: 0.7 }); for (let i = 0; i < 5; i++) yield* h.stroke([[60, 530 + i * 42], [470, 530 + i * 42]], 14);
      h.pick({ mix: { ochre: 1 } }); for (let i = 0; i < 5; i++) yield* h.stroke([[540, 530 + i * 42], [960, 530 + i * 42]], 14);
    })()); s.dryNow();
  },
  timing: async ({ s, h, play }) => {
    const names = { wet: 60, damp: 380, dry: 700 };
    play((function* () {
      const drops = function* (x) { h.pick({ tool: 'paint', shape: 'round', size: 16, mix: { rose: 1 }, water: 0.6, strength: 0.7 }); yield* h.dab(x + 60, 90, 8); h.pick({ mix: { phthalo: 1 } }); yield* h.dab(x + 190, 90, 8); h.pick({ mix: { ultra: 1 } }); yield* h.stroke([[x + 40, 200], [x + 220, 200]]); };
      for (const stage of ['damp', 'wet']) { h.pick({ tool: 'water', shape: 'flat', size: 50, water: 0.55 }); const x = names[stage]; for (const y of [80, 170, 230]) yield* h.stroke([[x, y], [x + 260, y]], 14); if (stage === 'damp') yield* h.until('damp', x + 130, 150); yield* drops(x); }
      yield* drops(names.dry);
      // blooms: a wash, then drops of clean water while it is wet, damp and dry
      const washAt = function* (x) { h.pick({ tool: 'paint', shape: 'flat', size: 50, mix: { phthalo: 2, rose: 1 }, water: 0.55, strength: 0.5 }); for (const y of [420, 510, 600]) yield* h.stroke([[x, y], [x + 260, y]], 14); };
      yield* washAt(700); yield* h.untilDry(); yield* washAt(380); yield* h.until('damp', 510, 510); yield* washAt(60);
      for (const x of [60, 380, 700]) { h.pick({ tool: 'water', shape: 'round', size: 16, water: 1 }); yield* h.dab(x + 80, 460, 14); h.pick({ size: 26 }); yield* h.dab(x + 180, 550, 14); }
      yield* h.wait(150);
    })()); await window.mid('timing_wet'); await window.mid('timing_wetness', true); s.dryNow();
  },
  layers: async ({ s, h, play }) => {
    play((function* () {
      const P = (mix, strength, water, size = 34, shape = 'round') => h.pick({ tool: 'paint', shape, mix, strength, water, size });
      P({ lemon: 1 }, 0.6, 0.6); yield* h.stroke([[100, 60], [100, 300]]); P({ rose: 1 }, 0.5, 0.6); yield* h.stroke([[200, 60], [200, 300]]); P({ ultra: 1 }, 0.5, 0.6); yield* h.stroke([[300, 60], [300, 300]]);
      P({ ultra: 1 }, 0.6, 0.6, 45, 'flat'); for (const y of [90, 175, 260]) yield* h.stroke([[430, y], [670, y]], 14); P({ phthalo: 1 }, 0.5, 0.6, 45, 'flat'); for (const y of [90, 175, 260]) yield* h.stroke([[720, y], [960, y]], 14);
      yield* h.untilDry();
      P({ phthalo: 1 }, 0.35, 0.6); yield* h.stroke([[50, 140], [350, 140]]); P({ sienna: 1 }, 0.4, 0.6); yield* h.stroke([[50, 235], [350, 235]]);
      h.pick({ tool: 'lift', size: 24, water: 0.3 }); for (const x of [470, 760]) for (let i = 0; i < 4; i++) yield* h.stroke([[x, 170], [x + 160, 170]], 8);
      s.level(true); P({ phthalo: 1 }, 0.6, 0.75, 32, 'flat'); for (let i = 0; i < 7; i++) { h.pick({ strength: 0.6 - i * 0.1 }); yield* h.stroke([[60, 400 + i * 46], [460, 400 + i * 46]], 16); }
      for (let i = 0; i < 7; i++) { P({ ultra: 1, sienna: 1 }, 0.5, 0.75, 32, 'flat'); yield* h.stroke([[540, 400 + i * 46], [960, 400 + i * 46]], 16); }
      yield* h.wait(300);
    })()); await window.mid('layers_wet'); s.level(false); s.dryNow();
  },
};

for (const id of Object.keys(PAINTINGS)) SCENES[id] = `async ({ s, h, play }) => { const { PAINTINGS } = await import('/js/data/paintings.js'), P = PAINTINGS.${id}; s.newSheet(P.paper, P.frame); for (const [i, st] of P.steps.entries()) { play(st.demo(h)); s.level(false); s.dryNow(); await mid('${id}-' + (i + 1)); } }`;

/** One hidden page with a studio, a hand and a player. */
async function open() {
  const o = await openPage({ width: 1024, height: 768, at: 'tools/blank.html' });
  await o.page.evaluate(async (paper) => {
    const { Studio, Hand } = await import('/js/studio.js'), s = new Studio(document.querySelector('#c')), h = new Hand(s); s.newSheet(paper);
    const play = (g) => { let n = 0; for (const y of g) { s.tick(y === 'wait' ? 8 : 2); if (++n % 10 === 0) s.sim.probeNow(); } };
    // where the time goes: painting, drying, taking pictures
    const spent = window.spent = { paint: 0, dry: 0, picture: 0 }, timed = (k, f) => (...a) => { const t = performance.now(); f(...a); s.sim.wetAt(5, 5); spent[k] += performance.now() - t; };
    s.dryNow = timed('dry', s.dryNow.bind(s)); window.kit = { s, h, play: timed('paint', play) };
  }, paper).catch((e) => o.errors.push(e.message));
  return o;
}

const t0 = Date.now(), errors = [];
if (process.argv.includes('--speed')) {
  const o = await open(); errors.push(...o.errors);
  if (!errors.length) console.log(await o.page.evaluate(() => {
    const { s, h, play } = window.kit, gl = s.sim.gl, e = gl.getExtension('WEBGL_debug_renderer_info');
    h.pick({ tool: 'water', shape: 'flat', size: 70, water: 0.8 }); play((function* () { for (let y = 60; y < 760; y += 120) yield* h.stroke([[20, y], [1000, y]], 60); })());
    s.sim.wetAt(5, 5); const t = performance.now(); s.sim.step(1500); s.sim.wetAt(5, 5); return `${e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''}\nwhole sheet wet: ${Math.round(1.5e6 / (performance.now() - t))} steps a second (120 needed)`;
  })); await o.shut();
} else await Promise.all(arg('only', Object.keys(SCENES).filter((k) => !PAINTINGS[k]).join(',')).split(',').map(async (name) => {
  // The canvas hands over its own pixels: a browser screenshot of it took over 30 s.
  const o = await open(), shoot = (n, url) => fs.writeFileSync(path.join(OUT, `${n}.png`), Buffer.from(url.split(',')[1], 'base64'));
  if (!o.errors.length) {
    await o.page.exposeFunction('shoot', shoot); await o.page.exposeFunction('keep', (n, url) => { if (process.argv.includes('--keep')) { fs.mkdirSync(path.join(ROOT, 'img'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'img', `${n}.jpg`), Buffer.from(url.split(',')[1], 'base64')); } });
    await o.page.evaluate(`(async () => { window.mid = async (n, wetness = false) => { const t = performance.now(); kit.s.sim.draw(wetness); const c = document.querySelector('#c'), k = document.createElement('canvas'), g = k.getContext('2d'); k.width = 640; k.height = 480; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, 640, 480); await shoot(n, c.toDataURL()); if (/-\\d$/.test(n)) await keep(n, k.toDataURL('image/jpeg', 0.86)); /* both copies before the first await: after it the canvas is empty */ spent.picture += performance.now() - t; }; await (${SCENES[name]})(kit); await mid('${name}'); })()`).catch((e) => o.errors.push(e.message));
    const sp = await o.page.evaluate(() => ({ ...window.spent, steps: window.kit.s.time })); console.log(`${name}: ${((Date.now() - t0) / 1000).toFixed(1)} s (painting ${(sp.paint / 1000).toFixed(1)}, drying ${(sp.dry / 1000).toFixed(1)}, pictures ${(sp.picture / 1000).toFixed(1)}; ${sp.steps} steps)`);
  }
  errors.push(...o.errors.map((e) => `${name}: ${e}`)); await o.shut();
}));
if (errors.length) { console.error('FAILED\n  ' + errors.join('\n  ')); process.exit(1); }
