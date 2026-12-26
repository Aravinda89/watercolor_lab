// Uses the page like a person: mouse, keyboard, lessons, a phone. The judging itself is tested by lessons.mjs.
//
//   npm run check                          all parts, side by side
//   npm run check -- --only=desk,phone     some parts: desk, lesson, examples, painting, paintings, lake, phone
//
// Pictures go to tools/out/page_*.png.
import fs from 'node:fs';
import path from 'node:path';
import { openPage } from './page.mjs';
import { ROOT } from './static.mjs';

const OUT = path.join(ROOT, 'tools', 'out'), t0 = Date.now(), all = []; fs.mkdirSync(OUT, { recursive: true });

const PARTS = {
  // free painting: every control does something
  async desk({ page, must, drag, ink, shoot }) {
    await drag([[200, 200], [700, 260]]); must(await ink() > 0, 'a mouse stroke leaves no paint'); must(await page.evaluate(() => lab.studio.log.length) === 1, 'the stroke is not in the diary');
    const wet = await page.evaluate(() => lab.sim.wetAt(450, 230).stage); must(wet === 'wet', `a fresh stroke is "${wet}", not wet`);
    await page.click('#wetness'); must(await page.isVisible('#legend'), 'no legend in the Wetness view'); await drag([[200, 400], [500, 400]]); await page.mouse.move(700, 420); await page.waitForTimeout(300); await shoot('wetness'); await page.click('#wetness');
    await page.click('#undo'); must(await page.evaluate(() => lab.studio.log.length) === 1, 'Undo did not take the stroke back'); await page.keyboard.press('Control+z'); must(await ink() === 0, 'paint is left after undoing everything');
    await page.click('[data-pan="lemon"] .take'); await page.click('[data-pan="phthalo"] .add'); must(await page.textContent('#recipe') === '1 Lemon yellow + 1 Phthalo blue', 'the + button does not mix');
    await page.keyboard.press('4'); must(await page.textContent('#recipe') === 'Rose', 'key 4 does not pick Rose'); await page.keyboard.press('l'); must(await page.isDisabled('#sStrength'), 'Lift should switch the Paint slider off'); await page.keyboard.press('p');
    await page.locator('#sWater').fill('0.1'); must(await page.textContent('#oWater') === 'Nearly dry', 'the Water slider shows the wrong name'); await page.locator('#sWater').fill('0.6');
    await page.click('#tilt'); must(await page.evaluate(() => lab.studio.tilted), 'the board does not tilt'); await page.click('#tilt');
    await drag([[300, 300], [600, 300]]); await page.click('[data-speed="0"]'); await page.waitForTimeout(80); const a = await page.evaluate(() => lab.studio.time); await page.waitForTimeout(200); must(await page.evaluate(() => lab.studio.time) === a, 'time goes on after Pause'); await page.click('[data-speed="1"]');
    await page.click('#dry'); await page.waitForFunction(() => !lab.sim.active, null, { timeout: 20000 }).catch(() => must(false, 'Dry it does not finish')); must(await ink() > 0, 'the paint vanished while drying');
    await page.click('[data-lesson="flat"]'); must(await page.isVisible('#ask'), 'a painting is thrown away without asking'); await page.click('#ask [value="cancel"]'); must(await page.isVisible('#path') && await ink() > 0, 'Keep painting did not keep the painting');
    await page.click('[data-lesson="flat"]'); await page.click('#ask [value="go"]'); await page.waitForSelector('#lesson:not([hidden])').catch(() => {}); must(await page.textContent('#lTitle') === 'Flat wash', 'the lesson did not open'); must(await ink() === 0, 'the lesson did not start on a clean sheet');
  },
  // one lesson from start to dot, painted with the mouse, checked straight after the last stroke
  async lesson({ page, must, drag, shoot }) {
    const run = async () => {
      await page.click('#start'); await page.click('#setup'); await drag([[215, 290], [810, 290]], 30); await page.click('[data-tool="water"]'); await page.locator('#sWater').fill('0.44'); await page.locator('#sSize').fill('26');
      for (const y of [330, 362, 394]) await drag([[205, y], [820, y]], 26); await page.click('#check'); await page.waitForSelector('#result:not([hidden])', { timeout: 20000 }); return Number(await page.textContent('.score b'));
    };
    await page.click('[data-lesson="soften"]'); must(await page.isHidden('#check'), 'Check is offered before Start'); const first = await run(); console.log(`  lesson: mouse-painted score ${first}`);
    must(first >= 80, `a good attempt scored ${first}`); must(await page.locator('#result .dots i.on').count() === 1, 'no dot was filled'); await shoot('lesson');
    await run(); await page.click('#start'); await page.click('#wetness'); await page.click('#wetness'); await page.evaluate(() => { lab.S.helped = true; }); await run().then(() => {});
    must(await page.evaluate(() => lab.progress.soften.dots) === 3, 'three good attempts did not fill three dots');
    await page.reload(); must(await page.locator('[data-lesson="soften"] .dots i.on').count() === 3, 'progress is lost after a reload');
    await page.evaluate(() => { lab.progress.soften.dots = 2; }); await page.click('[data-lesson="soften"]'); await page.click('#wetness'); await run(); must(await page.evaluate(() => lab.progress.soften.dots) === 2, 'the last dot was filled with the Wetness view on');
  },
  // every lesson opens complete, and its example starts, stops and gives the brush back
  async examples({ page, must, ink, shoot }) {
    for (const id of await page.evaluate(() => Object.keys(lab.LESSONS))) {
      await page.click(`[data-lesson="${id}"]`); const before = await page.evaluate(() => JSON.stringify(lab.studio.brush));
      must(await page.locator('#lSteps li').count() >= 3 && await page.locator('#lFaults dt').count() >= 2 && (await page.textContent('#lReal')).length > 40, `${id}: text is missing`); must(await page.locator('#guides > *').count() > 0, `${id}: no pencil outline`);
      await page.click('#watch'); await page.waitForTimeout(900); must(await ink() > 0 || await page.evaluate(() => lab.sim.active), `${id}: the example does not paint`); if (id === 'match') await shoot('example'); await page.click('#watch');
      must(await page.evaluate(() => JSON.stringify(lab.studio.brush)) === before, `${id}: the example changed your brush`); await page.click('#back');
    }
    await page.click('[data-lesson="strength"]'); await page.click('#watch'); await page.waitForFunction(() => !lab.S.demo, null, { timeout: 30000 }).catch(() => must(false, 'the example does not end')); must((await page.textContent('#note')).startsWith('Your turn'), 'no hint after the example'); await shoot('after_example');
  },
  // one practice painting: every step from Start to the finished picture. The first step goes by mouse, the others are painted by the example's hand
  async painting({ page, must, drag, ink, shoot }) {
    const text = (s) => page.textContent(s), quick = () => page.evaluate(() => { for (const y of lab.PAINTINGS[lab.S.id].steps[lab.S.step].demo(lab.hand)) lab.studio.tick(y === 'wait' ? 8 : 2); lab.hand.at = null; lab.studio.level(false); lab.sim.probeNow(); lab.sync(); });
    const checkStep = async () => { await page.click('#check'); await page.waitForSelector('#result:not([hidden])', { timeout: 30000 }); return Number(await text('.score b')); };
    // the sum over many cells: a step adds hundreds; going back is exact to about 1
    const paper = () => page.evaluate(() => { const px = lab.sim.readColour(); let t = 0; for (let i = 0; i < px.length; i += 101) t += px[i]; return t; });
    await page.click('[data-lesson="hills"]'); must(await page.locator('#lSteps li').count() === 5 && await page.locator('#lUses .go').count() >= 5, 'the overview is not complete'); must(await page.locator('#guides .tape').count() === 1 && await page.locator('#guides .pencil').count() === 6, 'no tape or pencil lines');
    must(await page.waitForFunction(() => document.querySelector('#lPic img').naturalWidth === 640, null, { timeout: 5000 }).then(() => true, () => false), 'the picture of the finished painting does not load'); await shoot('painting_overview');
    await page.click('#start'); must((await text('#lTag')).includes('step 1 of 5') && await text('#start') === 'Start this step', 'the first step did not open'); must(await page.isHidden('#check'), 'Check is offered before the step has started');
    await page.click('#start'); await page.click('#tilt'); await page.evaluate(() => { lab.S.hold = false; });
    for (let i = 0; i < 9; i++) { if (i === 4) await page.click('#ready button:nth-child(2)'); if (i < 4) await page.locator('#sStrength').fill((0.58 - i * 0.12).toFixed(2)); await drag([[30, 90 + i * 74], [994, 90 + i * 74]], 24); } await shoot('painting_step');
    const first = await checkStep(); console.log(`  painting: mouse-painted sky scored ${first}`); must(first >= 80, `a good sky scored ${first}`); must(await page.locator('#result .dots').count() === 0, 'a single step shows dots'); await shoot('painting_checked'); must(await page.evaluate(() => { const r = document.querySelector('#tray').getBoundingClientRect(); return r.bottom <= innerHeight + 1; }), 'the brushes and paints run off the bottom of the window');
    const before = await paper(); await page.click('#result .actions button:nth-child(1)'); must(await text('#lTitle') === 'Far hills' && await page.locator('#guides .pencil').count() === 6, 'the second step did not open'); must(await page.isDisabled('#undo'), 'Undo reaches back into the step before');
    // the example of a step paints on the person's own sheet, and gives it back
    await page.click('#watch'); await page.waitForTimeout(900); must(await page.evaluate(() => lab.sim.active), 'the example of a step does not paint'); await page.click('#watch'); await page.click('#start'); must(Math.abs(await paper() - before) < 8, 'after the example the sheet is not as it was'); must(!await page.evaluate(() => lab.S.helped), 'watching before painting counted as help');
    await page.keyboard.press('b'); must(await page.evaluate(() => lab.studio.brush.tool) === 'water', 'key B does not take the next ready brush'); await page.keyboard.press('b');
    await quick(); must(await checkStep() >= 80, 'the far hills scored too low'); await page.click('#result .actions button:nth-child(2)'); must(Math.abs(await paper() - before) < 8, 'Do this step again did not take the step back'); must(await page.evaluate(() => lab.S.helped), 'repeating a step does not count as help');
    for (let i = 1; i < 5; i++) { await quick(); const s = await checkStep(); must(s >= 80, `step ${i + 1} scored ${s}`); if (i < 4) { await page.click('#result .actions button:nth-child(1)'); await page.click('#start'); } }
    await page.click('#back'); must(await page.isVisible('#ask'), 'a painting is thrown away without asking'); await page.click('#ask [value="cancel"]');
    await page.click('#result .actions button:nth-child(1)'); must(await page.locator('#guides > *').count() === 0, 'tape or pencil is left on the finished painting'); must(await page.locator('#result .part').count() === 5 && await page.evaluate(() => lab.progress.hills?.dots) === 1, 'the finished painting did not fill a dot'); await shoot('painting_done');
    await page.click('#back'); await page.click('#ask [value="go"]'); await page.waitForSelector('#path:not([hidden])').catch(() => {}); must(await page.isVisible('#path') && await ink() === 0, 'the sheet is not empty after leaving'); must(await page.locator('[data-lesson="hills"] .dots i.on').count() === 1, 'the path does not show the dot'); must(await page.isHidden('#ready'), 'ready brushes are left on the desk');
    // free painting must not be under tape any more
    await drag([[4, 4], [60, 30]]); must(await page.evaluate(() => lab.sim.wetAt(20, 12).film) > 0.1, 'the tape is still on the free sheet');
    // the whole example, from the overview
    await page.evaluate(() => lab.studio.newSheet('cold')); await page.click('[data-lesson="hills"]'); await page.click('#watch'); await page.waitForFunction(() => lab.S.caption.includes('step 2'), null, { timeout: 40000 }).catch(() => must(false, 'the whole example does not reach step 2')); await page.click('#watch'); must(await text('#start') === 'Start painting', 'the example cannot be stopped');
  },
  // all paintings: from easy to hard on the path, and each one opens complete
  async paintings({ page, must, shoot }) {
    const all = await page.evaluate(() => Object.entries(lab.PAINTINGS).map(([id, P]) => ({ id, title: P.title, level: P.level, lines: P.lines.length, steps: P.steps.map((s) => ({ title: s.title, brushes: s.brushes.length, text: s.do.length >= 3 && s.look.length > 20 && s.faults.length >= 2 })) })));
    const shown = await page.locator('#levels [data-lesson]').evaluateAll((b) => b.map((e) => [e.dataset.lesson, e.textContent])), last = shown.slice(-all.length); must(last.map((e) => e[0]).join() === all.map((P) => P.id).join(), `the path shows the paintings as ${last.map((e) => e[0])}`); must(all.map((P) => P.level).join() === 'Easy,Medium,Hard,Very hard', 'the paintings do not go from easy to hard'); await page.locator('[data-lesson="lake"]').scrollIntoViewIfNeeded(); await shoot('path');
    for (const [i, P] of all.entries()) {
      must(last[i]?.[1].includes(`${P.level}, ${P.steps.length} steps`), `${P.id}: the path does not show how hard it is`); await page.click(`[data-lesson="${P.id}"]`);
      must(await page.textContent('#lTitle') === P.title && (await page.textContent('#lTag')).includes(P.level) && await page.locator('#lSteps li').count() === P.steps.length && (await page.textContent('#lReal')).length > 40, `${P.id}: the overview is not complete`); must(await page.locator('#guides .pencil').count() === P.lines, `${P.id}: pencil lines are missing`);
      const bad = await page.evaluate(async ([id, n]) => { const out = []; for (let i = 1; i <= n; i++) { const m = new Image(); m.src = `img/${id}-${i}.jpg`; await m.decode().catch(() => {}); if (m.naturalWidth !== 640) out.push(i); } return out; }, [P.id, P.steps.length]); must(!bad.length, `${P.id}: no picture of step ${bad}`); await page.waitForTimeout(150); await shoot(`overview_${P.id}`);
      P.steps.forEach((s) => must(s.text, `${P.id}, ${s.title}: text is missing`)); await page.click('#start'); must(await page.textContent('#lTitle') === P.steps[0].title && await page.locator('#ready button').count() === P.steps[0].brushes, `${P.id}: the first step did not open`); await shoot(`step_${P.id}`);
      await page.click('#back'); if (await page.isVisible('#ask')) await page.click('#ask [value="go"]'); await page.waitForSelector('#path:not([hidden])');
    }
  },
  // the hard painting from start to finish, painted by the example's hand. It is the only one with a step that takes paint away
  async lake({ page, must, shoot }) {
    await page.click('[data-lesson="lake"]'); await page.click('#start'); const n = await page.evaluate(() => lab.PAINTINGS.lake.steps.length);
    for (let i = 0; i < n; i++) {
      await page.click('#start'); must(await page.locator('#ready button[aria-pressed="true"]').count() === 1, `lake, step ${i + 1}: the first ready brush is not in the hand`);
      await page.evaluate(() => { for (const y of lab.PAINTINGS.lake.steps[lab.S.step].demo(lab.hand)) lab.studio.tick(y === 'wait' ? 8 : 2); lab.hand.at = null; lab.sim.probeNow(); lab.sync(); });
      await page.click('#check'); await page.waitForSelector('#result:not([hidden])', { timeout: 30000 }); const s = Number(await page.textContent('.score b')); must(s >= 80, `lake, step ${i + 1} scored ${s}`); if (i === 3) await shoot('lake_lifted'); await page.click('#result .actions button:nth-child(1)');
    }
    must(await page.locator('#result .part').count() === n && await page.evaluate(() => lab.progress.lake?.dots) === 1, 'the finished lake did not fill a dot'); await shoot('lake_done');
  },
  async phone({ page, must, ink, shoot }) {
    const wide = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.id || e.className || e.tagName).slice(0, 5).join(', ')); must(!wide, `too wide for a phone: ${wide}`); await shoot('phone');
    await page.locator('[data-lesson="wetwet"]').click(); await page.click('#start'); const b = await page.locator('#paint').boundingBox(); must(b.y >= 0 && b.y + b.height < 844 && b.width > 300, 'the paper is not in view after Start');
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(200); must(await ink() > 0, 'a finger tap leaves no paint'); await page.waitForTimeout(100); await shoot('phone_lesson');
    await page.click('#back'); await page.click('[data-lesson="hills"]'); await page.click('#start'); const t = await page.locator('#lTitle').boundingBox(); must(t.y >= 0 && t.y < 300, 'the text of the step is not in view'); const w = await page.evaluate(() => document.documentElement.scrollWidth); must(w <= 390, `the painting is ${w} wide on a phone`);
    await page.click('#start'); const p = await page.locator('#paint').boundingBox(); must(p.y >= 0 && p.y + p.height < 844, 'the paper is not in view after Start this step'); must(await page.isVisible('#ready'), 'no ready brushes on a phone'); await shoot('phone_painting');
  },
};

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',') || Object.keys(PARTS);
await Promise.all(only.map(async (name) => {
  const phone = name === 'phone', { page, errors, shut } = await openPage(phone ? { width: 390, height: 844, touch: true } : {}), t = Date.now(); page.setDefaultTimeout(15000);
  const must = (ok, text) => { if (!ok) errors.push(text); };
  const drag = async (pts, n = 20) => { const b = await page.locator('#paint').boundingBox(), at = ([x, y]) => [b.x + x / 1024 * b.width, b.y + y / 768 * b.height]; await page.mouse.move(...at(pts[0])); await page.mouse.down(); for (const p of pts.slice(1)) await page.mouse.move(...at(p), { steps: n }); await page.mouse.up(); };
  const ink = () => page.evaluate(async () => { for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame); let t = 0; for (const i of [1, 2, 3, 4]) { const px = lab.sim.read(i); for (let k = 0; k < px.length; k += 7) t += px[k]; } return Math.round(t); });
  // Hold the clock while the picture is taken: a screenshot of a running simulation takes very long.
  const shoot = async (n) => { await page.evaluate(() => { lab.S.hold = true; }); await page.waitForTimeout(60); await page.evaluate(() => lab.sim.draw(lab.S.wetness)); const t = Date.now(); await page.screenshot({ path: path.join(OUT, `page_${n}.png`), timeout: 60000 }); if (Date.now() - t > 5000) console.log(`  picture ${n} took ${Date.now() - t} ms`); await page.evaluate(() => { lab.S.hold = false; lab.go(); }); };
  try { await page.waitForFunction(() => window.lab); await PARTS[name]({ page, must, drag, ink, shoot }); } catch (e) { errors.push(e.message.split('\n').slice(0, 2).join(' ')); }
  console.log(`${errors.length ? 'x' : ' '} ${name}: ${((Date.now() - t) / 1000).toFixed(1)} s`); all.push(...errors.map((e) => `${name}: ${e}`)); await shut();
}));
if (all.length) { console.error('\nFAILED\n  ' + all.join('\n  ')); process.exit(1); } console.log(`OK (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
