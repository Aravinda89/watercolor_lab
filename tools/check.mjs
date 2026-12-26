// Uses the page like a person: mouse, keyboard, lessons, a phone. The judging itself is tested by lessons.mjs.
//
//   npm run check                          all parts, side by side
//   npm run check -- --only=desk,phone     some parts: desk, lesson, examples, phone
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
  async phone({ page, must, ink, shoot }) {
    const wide = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.id || e.className || e.tagName).slice(0, 5).join(', ')); must(!wide, `too wide for a phone: ${wide}`); await shoot('phone');
    await page.locator('[data-lesson="wetwet"]').click(); await page.click('#start'); const b = await page.locator('#paint').boundingBox(); must(b.y >= 0 && b.y + b.height < 844 && b.width > 300, 'the paper is not in view after Start');
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(200); must(await ink() > 0, 'a finger tap leaves no paint'); await page.waitForTimeout(100); await shoot('phone_lesson');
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
