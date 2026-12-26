// The page: lessons on the left, paper in the middle, brush and paints below. All painting goes through Studio.
import { Studio, Hand, DIM, thickOf, strengthName, waterName } from './studio.js';
import { PAPERS } from './sim.js';
import { PIGMENTS, layerColour, amountsOf, css } from './pigments.js';
import { LEVELS, LESSONS, total } from './data/lessons.js';
import { Sheet } from './measure.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], SVG = 'http://www.w3.org/2000/svg';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const canvas = $('#paint'), TICKS = 60, STEPS = 2;              // 60 ticks a second, 2 steps each at normal speed

let studio; try { studio = new Studio(canvas); } catch (e) { $('#fail').textContent = `${e.message} Try a current version of Chrome, Edge, Firefox or Safari on another device.`; $('#fail').hidden = false; throw e; }
const sim = studio.sim, hand = new Hand(studio);

// mode: free = no lesson, read = lesson open but not started, try = painting for a score, demo = example running, done = checked
const S = { mode: 'free', id: null, targets: null, wetness: false, speed: 1, helped: false, demo: null, drying: null, waiting: false };
let dirty = true, pointer = null, mine = null, penSeen = false;

// ---- progress, kept in this browser ---------------------------------------------------------------------------------
const KEY = 'watercolor-lab', progress = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const record = (id) => (progress[id] ||= { dots: 0, best: 0 }), remember = () => { try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* private window: progress lasts until the tab closes */ } };
const dots = (id) => { const n = progress[id]?.dots || 0, d = el('span', { className: 'dots' }, ...[0, 1, 2].map((i) => el('i', { className: i < n ? 'on' : '' }))); d.role = 'img'; d.ariaLabel = `${n} of 3 dots`; return d; };

// ---- lessons ----------------------------------------------------------------------------------------------------------
function showPath() {
  $('#levels').replaceChildren(...LEVELS.flatMap((lv, i) => [el('h3', { textContent: `${i + 1}. ${lv.name}` }), ...lv.lessons.map((id) => { const b = el('button', { type: 'button', className: 'go' }, el('b', { textContent: LESSONS[id].title }), el('span', { className: 'what', textContent: LESSONS[id].skill }), dots(id)); b.dataset.lesson = id; b.onclick = () => leave(() => open(id)); return b; })]));
  $('#path').hidden = false; $('#lesson').hidden = true;
}
function open(id) {
  const L = LESSONS[id], lv = LEVELS.findIndex((l) => l.lessons.includes(id)); S.id = id; S.targets = L.round?.() ?? null;
  $('#lTag').textContent = `${lv + 1}. ${LEVELS[lv].name}`; $('#lTitle').textContent = L.title; $('#lSkill').textContent = L.skill; $('#lWhy').textContent = L.why; $('#lLook').textContent = L.look; $('#lReal').textContent = L.real;
  $('#lSteps').replaceChildren(...L.steps.map((t) => el('li', { textContent: t }))); $('#lFaults').replaceChildren(...L.faults.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })]));
  $('#path').hidden = true; $('#lesson').hidden = false; $('#rail').scrollTop = 0; sheetFor('read');
}
/** Put a fresh sheet on the board for the open lesson, or for free painting. */
function sheetFor(mode) {
  const L = LESSONS[S.id]; stopDemo(); S.mode = mode; S.drying = null; S.helped = S.wetness; studio.watch = L?.watch || [];
  studio.newSheet(L ? L.paper || 'cold' : $('#paper').value); drawGuides(); $('#result').hidden = true; note(mode === 'read' ? 'Watch the example, or press Start' : ''); sync(); touch();
}
function drawGuides() {
  const L = LESSONS[S.id], list = !L ? [] : typeof L.guide === 'function' ? L.guide(S.targets) : L.guide, g = $('#guides'); g.replaceChildren();
  const add = (tag, at, text) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); if (text) e.textContent = text; g.append(e); };
  for (const { box: [x0, y0, x1, y1], label, under, round, fill } of list) {
    if (round) add('ellipse', { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2, class: 'line' }); else add('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, class: 'line', ...(fill && { style: `fill:${fill};stroke:none;opacity:1` }) });
    if (label) add('text', { x: x0, y: under ? y1 + 22 : y0 - 8, class: 'word' }, label);
  }
}
/** Before throwing a free painting away, ask. */
function leave(then) {
  if (S.mode !== 'free' || !studio.log.length) { then(); return; }
  const d = $('#ask'); d.returnValue = 'cancel'; d.onclose = () => { if (d.returnValue === 'save') { save(); leave(then); } else if (d.returnValue === 'go') then(); }; d.showModal();
}

// ---- the example --------------------------------------------------------------------------------------------------------
function watch() { const keep = structuredClone(studio.brush), L = LESSONS[S.id]; if (L.round) S.targets = L.round(); sheetFor('demo'); S.keep = keep; S.demo = L.demo(hand, S.targets); note('Example'); $('#watch').textContent = 'Stop example'; sync(); showSheet(); }
function stopDemo(finished = false) {
  if (!S.demo) return; S.demo = null; S.waiting = false; studio.pen = null; hand.at = null; studio.level(false); if (S.keep) studio.pick(S.keep); S.keep = null; $('#watch').textContent = 'Watch example'; if (finished) { S.mode = 'read'; note('Your turn. Press Start for a fresh sheet'); } sync();
}
function demoTick() {
  const { value, done } = S.demo.next(); if (done) { stopDemo(true); return 0; }
  const wait = value === 'wait'; if (wait !== S.waiting) { S.waiting = wait; note(wait ? 'Example: waiting for the paper, sped up' : 'Example'); } sync(); return wait ? 10 : STEPS;
}

// ---- judging --------------------------------------------------------------------------------------------------------------
function check() { S.mode = 'done'; note('Letting it dry first'); sync(); S.drying = () => { note(''); judge(); }; }
function judge() {
  const id = S.id, L = LESSONS[id], parts = L.check(new Sheet(sim.readColour()), studio.log, S.targets), score = total(parts), rec = record(id), good = score >= 80; let filled = false;
  if (good && rec.dots < 3 && !(rec.dots === 2 && S.helped)) { rec.dots++; filled = true; } rec.best = Math.max(rec.best, score); remember();
  const weak = [...parts].sort((a, b) => a[1] - b[1])[0];
  const next = !good ? `Next time: ${weak[2]}` : rec.dots === 3 ? 'All three dots. This skill is reliable. Do the task on real paper, then move on.' : filled ? (rec.dots === 2 ? 'Good. For the last dot, turn the Wetness view off and do not use Undo.' : 'Good. Do it again on a fresh sheet to be sure it was not luck.') : 'Good work. For the last dot, do it with the Wetness view off and without Undo.';
  const R = $('#result'); R.replaceChildren(
    Object.assign(el('div', { className: `score${good ? ' good' : ''}` }, el('b', { textContent: score }), el('span', { textContent: 'out of 100' }), dots(id))), el('p', { className: 'next', textContent: next }),
    ...parts.map(([name, v, say]) => { const m = el('meter', { min: 0, max: 100, value: v, className: v < 60 ? 'low' : '' }); m.ariaLabel = name; return el('div', { className: 'part' }, el('div', {}, el('span', { textContent: name }), el('span', { textContent: v })), m, el('p', { textContent: say })); }));
  R.hidden = false; sync(); if (matchMedia('(max-width: 900px)').matches) R.scrollIntoView({ block: 'center' }); else $('#rail').scrollTop = 0; touch();
}

// ---- controls -------------------------------------------------------------------------------------------------------------
$('#pans').append(...PIGMENTS.map((p, i) => {
  const shade = (a) => css(layerColour(amountsOf({ [p.id]: 1 }, a))), take = el('button', { type: 'button', className: 'take', title: `${p.name} (${i + 1}). ${p.note}` }), add = el('button', { type: 'button', className: 'add', textContent: '+', title: `Add a part of ${p.name} to the mix (Shift+${i + 1})` });
  take.ariaLabel = p.name; add.ariaLabel = `Add ${p.name} to the mix`; take.style.background = `linear-gradient(100deg, ${shade(1.6)} 15%, ${shade(0.6)} 50%, ${shade(0.18)} 90%)`; take.onclick = () => usePaint(p.id); add.onclick = () => usePaint(p.id, true);
  const d = el('div', { className: 'pan' }, take, add); d.dataset.pan = p.id; return d;
}));
$('#paper').append(...Object.entries(PAPERS).map(([id, p]) => el('option', { value: id, textContent: p.name }))); $('#paper').value = 'cold';
function usePaint(id, more) { const mix = more && studio.brush.tool === 'paint' ? { ...studio.brush.mix } : {}; if (more && (mix[id] || 0) >= 6) return; mix[id] = (mix[id] || 0) + 1; change({ mix, tool: 'paint' }); }
function change(c) { if (S.demo) return; studio.pick(c); sync(); }
const names = Object.fromEntries(PIGMENTS.map((p) => [p.id, p.name]));
let shown = '';
/** Make every control show the state of the studio. Does nothing when nothing changed. */
function sync() {
  const b = studio.brush, key = JSON.stringify([b, S.mode, S.wetness, S.speed, studio.tilted, studio.log.length > 0, !!S.drying]); if (key === shown) return; shown = key;
  $$('[data-tool]').forEach((e) => e.ariaPressed = e.dataset.tool === b.tool); $$('[data-shape]').forEach((e) => e.ariaPressed = e.dataset.shape === b.shape); $$('[data-speed]').forEach((e) => e.ariaPressed = +e.dataset.speed === S.speed);
  $('#wetness').ariaPressed = S.wetness; $('#legend').hidden = !S.wetness; $('#tilt').ariaPressed = studio.tilted; $('#sheet').classList.toggle('tilted', studio.tilted);
  $$('.pan').forEach((e) => e.classList.toggle('on', b.tool === 'paint' && !!b.mix[e.dataset.pan]));
  $('#puddle').style.background = b.tool === 'paint' ? css(layerColour(amountsOf(b.mix, thickOf(b.strength) * 1.5))) : '#dfe9ec'; const parts = Object.entries(b.mix);
  $('#recipe').textContent = b.tool === 'water' ? 'Clean water, no paint' : b.tool === 'lift' ? 'Damp, clean brush: rub to take paint off' : parts.length === 1 ? names[parts[0][0]] : parts.map(([id, n]) => `${n} ${names[id]}`).join(' + ');
  $('#sWater').value = b.water; $('#sStrength').value = b.strength; $('#sSize').value = b.size; $('#oWater').textContent = waterName(b.water); $('#oStrength').textContent = strengthName(b.strength); $('#oSize').textContent = Math.round(b.size);
  $('#sStrength').disabled = b.tool !== 'paint'; $('#sStrength').closest('label').classList.toggle('off', b.tool !== 'paint'); $('#sWater').disabled = b.tool === 'lift'; $('#sWater').closest('label').classList.toggle('off', b.tool === 'lift');
  const busy = !!S.demo || S.mode === 'done' || S.mode === 'read'; $('#sheet').classList.toggle('busy', busy); $('#check').hidden = S.mode !== 'try'; $('#check').disabled = !studio.log.length; $('#undo').disabled = busy || !studio.log.length || !!S.drying; $('#dry').disabled = busy || !!S.drying; $('#paperPick').hidden = !!S.id; $('#fresh').hidden = !!S.id;
  $('#start').textContent = S.mode === 'done' || S.mode === 'try' ? 'Fresh sheet' : 'Start';
}
/** On a phone the lessons are above the paper: bring the paper up. */
function showSheet() { if (matchMedia('(max-width: 900px)').matches) $('main').scrollIntoView(); }
function note(t) { $('#note').textContent = t; $('#note').hidden = !t; }
function setWetness(on) { S.wetness = on; if (on) S.helped = true; sync(); touch(); }
function undo() { if ($('#undo').disabled) return; if (studio.undo()) { S.helped = true; sync(); touch(); } }
function save() { sim.draw(false); const a = el('a', { href: canvas.toDataURL('image/png'), download: `watercolor-${S.id || 'free'}.png` }); a.click(); touch(); }

$('#free').onclick = () => { S.id = null; leave(() => sheetFor('free')); showSheet(); };
$('#back').onclick = () => { S.id = null; sheetFor('free'); showPath(); };
$('#start').onclick = () => { if (LESSONS[S.id].round) S.targets = LESSONS[S.id].round(); sheetFor('try'); showSheet(); };
$('#watch').onclick = () => (S.demo ? stopDemo(true) : watch()); $('#setup').onclick = () => { stopDemo(true); change(LESSONS[S.id].setup); };
$('#check').onclick = check; $('#undo').onclick = undo; $('#save').onclick = save; $('#fresh').onclick = () => leave(() => sheetFor(S.mode));
$('#paper').onchange = (e) => leave(() => sheetFor('free')) ?? ($('#ask').open && $('#ask').addEventListener('close', () => { e.target.value = sim.kind; }, { once: true }));
$('#dry').onclick = () => { if (!sim.active) return; note('Drying'); S.drying = () => note(''); sync(); };
$('#wetness').onclick = () => setWetness(!S.wetness); $('#tilt').onclick = () => { if (!S.demo) { studio.level(!studio.tilted); sync(); } };
$$('[data-speed]').forEach((e) => e.onclick = () => { S.speed = +e.dataset.speed; sync(); }); $$('[data-tool]').forEach((e) => e.onclick = () => change({ tool: e.dataset.tool })); $$('[data-shape]').forEach((e) => e.onclick = () => change({ shape: e.dataset.shape }));
for (const [id, k] of [['#sWater', 'water'], ['#sStrength', 'strength'], ['#sSize', 'size']]) $(id).oninput = (e) => change({ [k]: +e.target.value });
addEventListener('keydown', (e) => {
  if ($('#ask').open || /^(INPUT|SELECT)$/.test(e.target.tagName) && e.key !== 'z') return; const k = e.key.toLowerCase(), n = +(e.code.match(/^Digit([1-8])$/)?.[1] || 0);
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (n) usePaint(PIGMENTS[n - 1].id, e.shiftKey); else if (k === 'w') setWetness(!S.wetness); else if (k === 't') $('#tilt').click(); else if (k === 'p') change({ tool: 'paint' }); else if (k === 'c') change({ tool: 'water' }); else if (k === 'l') change({ tool: 'lift' });
  else if (k === '[' || k === ']') change({ size: Math.min(70, Math.max(3, studio.brush.size + (k === ']' ? 3 : -3))) }); else if (k === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); S.speed = S.speed ? 0 : 1; sync(); }
});

// ---- brush on paper ----------------------------------------------------------------------------------------------------------
const cell = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * DIM.w, (e.clientY - r.top) / r.height * DIM.h]; }, force = (e) => (e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : null);
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'pen') penSeen = true; if (e.button !== 0 || mine !== null || S.demo || S.drying || S.mode === 'done' || S.mode === 'read' || (penSeen && e.pointerType === 'touch')) return;   // with a pen in use, a touch is a resting palm
  e.preventDefault(); mine = e.pointerId; canvas.setPointerCapture(mine); const [x, y] = cell(e); pointer = [x, y]; studio.down(x, y, force(e)); note(''); sync();
});
canvas.addEventListener('pointermove', (e) => { if (penSeen && e.pointerType === 'touch') return; pointer = cell(e); if (e.pointerId !== mine) return; const all = e.getCoalescedEvents?.() || []; for (const c of all.length ? all : [e]) { const [x, y] = cell(c); studio.move(x, y, force(c)); } });
const lift = (e) => { if (e.pointerId !== mine) return; mine = null; studio.up(); if (e.pointerType === 'touch') pointer = null; };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift); canvas.addEventListener('pointerleave', (e) => { if (e.pointerId !== mine) pointer = null; }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const TELL = { puddle: 'Puddle: paint floats wherever the water goes', wet: 'Shiny: paint will spread far', damp: 'Damp: soft edges. Extra water makes a bloom', dry: 'Dry: crisp edges' };
function drawCursor() {
  const at = S.demo ? hand.at : S.mode === 'free' || S.mode === 'try' ? pointer : null, g = $('#cursor'), b = studio.brush; g.toggleAttribute('hidden', !at); if (!at) return; const [x, y] = at, p = studio.pen, flat = b.shape === 'flat', ang = p?.turned ? p.angle : 0;
  const ring = $('#cRing'), bar = $('#cFlat'), load = $('#cLoad'); ring.toggleAttribute('hidden', flat); bar.toggleAttribute('hidden', !flat); ring.setAttribute('cx', x); ring.setAttribute('cy', y); ring.setAttribute('r', b.size);
  const nx = -Math.sin(ang) * b.size, ny = Math.cos(ang) * b.size; for (const [k, v] of Object.entries({ x1: x - nx, y1: y - ny, x2: x + nx, y2: y + ny })) bar.setAttribute(k, v);
  // the arc shows how much water the brush still holds
  const left = p ? Math.max(0, 1 - studio.used / 1.15) : 1, R = b.size + 7, a = Math.PI * 1.5 * left; load.setAttribute('d', p && !flat && left > 0.02 ? `M${x} ${y - R} A${R} ${R} 0 ${a > Math.PI ? 1 : 0} 1 ${x + R * Math.sin(a)} ${y - R * Math.cos(a)}` : '');
  if (S.wetness && !p) $('#under').textContent = TELL[sim.stageNear(x, y)];
}

// ---- size and time -------------------------------------------------------------------------------------------------------------
function fit() {
  const st = $('#stage'), cs = getComputedStyle(st), w = st.clientWidth - parseFloat(cs.paddingLeft) * 2, room = matchMedia('(max-width: 900px)').matches ? Infinity : st.clientHeight - parseFloat(cs.paddingTop) * 2, width = Math.max(200, Math.min(w, room * DIM.w / DIM.h)), px = Math.min(2048, Math.round(width * devicePixelRatio)); $('#sheet').style.width = `${width}px`; if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round(px * DIM.h / DIM.w); } touch();
}
new ResizeObserver(fit).observe($('#stage'));
const touch = () => { dirty = true; };

let last = performance.now(), owed = 0, batch = 40;
function frame(now) {
  if (!S.hold) requestAnimationFrame(frame); const dt = Math.max(0, Math.min(0.1, (now - last) / 1000)); last = now;   // a frame can carry a time from before a slow start: never count backwards
  
  if (S.drying) {
    // All the drying at the normal physics, as many steps a frame as this graphics chip manages.
    batch = Math.max(10, Math.min(200, batch * (dt > 0.035 ? 0.8 : 1.1))); sim.step(Math.round(batch)); studio.time += Math.round(batch); sim.probeSoon(); if (sim.active && !sim.film) sim.finishDrying(); dirty = true;
    if (!sim.active) { const then = S.drying; S.drying = null; then(); sync(); }
  } else {
    owed = Math.min(owed + dt * TICKS, 4);
    for (; owed >= 1; owed--) { const steps = S.demo ? demoTick() : STEPS * S.speed; dirty = studio.tick(S.demo && !S.speed ? STEPS : steps) || dirty; }
    if (sim.active) sim.probeSoon();
  }
  drawCursor(); if (dirty) { dirty = false; sim.draw(S.wetness); }
}
showPath(); fit(); sync(); requestAnimationFrame(frame);

// for tools/check.mjs
window.lab = { S, studio, sim, progress, LESSONS, LEVELS, open, judge, sync, touch, go: () => { last = performance.now(); requestAnimationFrame(frame); } };
