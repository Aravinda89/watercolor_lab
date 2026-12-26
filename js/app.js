// The page: lessons on the left, paper in the middle, brush and paints below. All painting goes through Studio.
import { Studio, Hand, DIM, thickOf, strengthName, waterName } from './studio.js';
import { PAPERS } from './sim.js';
import { PIGMENTS, layerColour, amountsOf, css } from './pigments.js';
import { LEVELS, LESSONS, total } from './data/lessons.js';
import { PAINTINGS } from './data/paintings.js';
import { Sheet, stepViews } from './measure.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], SVG = 'http://www.w3.org/2000/svg';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const canvas = $('#paint'), TICKS = 60, STEPS = 2;              // 60 ticks a second, 2 steps each at normal speed

let studio; try { studio = new Studio(canvas); } catch (e) { $('#fail').textContent = `${e.message} Try a current version of Chrome, Edge, Firefox or Safari on another device.`; $('#fail').hidden = false; throw e; }
const sim = studio.sim, hand = new Hand(studio);

// mode: free = no lesson, read = lesson open but not started, try = painting for a score, demo = example running, done = checked
// In a painting, step is the number of the open step (null = its overview), under the colours of the sheet when that step began, marks the scores so far.
const S = { mode: 'free', id: null, targets: null, wetness: false, speed: 1, helped: false, demo: null, drying: null, waiting: false, caption: '', step: null, under: null, marks: [], finished: false, saved: false };
const ALL = { ...LESSONS, ...PAINTINGS }, painting = () => PAINTINGS[S.id], step = () => (S.step === null ? undefined : painting()?.steps[S.step]);
let dirty = true, pointer = null, mine = null, penSeen = false;

// ---- progress, kept in this browser ---------------------------------------------------------------------------------
const KEY = 'watercolor-lab', progress = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const record = (id) => (progress[id] ||= { dots: 0, best: 0 }), remember = () => { try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* private window: progress lasts until the tab closes */ } };
const dots = (id) => { const n = progress[id]?.dots || 0, d = el('span', { className: 'dots' }, ...[0, 1, 2].map((i) => el('i', { className: i < n ? 'on' : '' }))); d.role = 'img'; d.ariaLabel = `${n} of 3 dots`; return d; };

// ---- lessons ----------------------------------------------------------------------------------------------------------
function showPath() {
  $('#levels').replaceChildren(...LEVELS.flatMap((lv, i) => [el('h3', { textContent: `${i + 1}. ${lv.name}` }), ...lv.lessons.map((id) => { const b = el('button', { type: 'button', className: 'go' }, el('b', { textContent: ALL[id].title }), el('span', { className: 'what', textContent: PAINTINGS[id] ? `${ALL[id].level}, ${ALL[id].steps.length} steps. ${ALL[id].skill}` : ALL[id].skill }), dots(id)); b.dataset.lesson = id; b.onclick = () => leave(() => open(id)); return b; })]));
  $('#path').hidden = false; $('#lesson').hidden = true;
}
/** Write a lesson, a painting or one step of a painting in the left column. What it does not have is hidden. */
function describe({ title, skill = '', why = '', look = '', real = '', faults = [] }, { tag, list, picture, uses = [] }) {
  $('#lTag').textContent = tag; $('#lTitle').textContent = title; $('#lSkill').textContent = skill; $('#lSkill').hidden = !skill;
  for (const [at, text] of [['#lWhy', why], ['#lLook', look], ['#lReal', real]]) { $(at).textContent = text; $(at).parentElement.hidden = !text; }
  $('#lSteps').replaceChildren(...list.map((t) => el('li', { textContent: t }))); $('#lFaults').replaceChildren(...faults.flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })])); $('#lFaults').parentElement.hidden = !faults.length;
  $('#lUses').replaceChildren(...uses.map(practise)); $('#uses').hidden = !uses.length;
  $('#lPic').hidden = !picture; if (picture) { Object.assign($('#lPic img'), picture); $('#lPic figcaption').textContent = picture.title; $('#lPic img').title = ''; }
  $('#path').hidden = true; $('#lesson').hidden = false; $('#rail').scrollTop = 0;
}
/** A button that opens a lesson, with its dots. */
const practise = (id) => { const b = el('button', { type: 'button', className: 'go' }, el('b', { textContent: LESSONS[id].title }), dots(id)); b.dataset.practise = id; b.onclick = () => leave(() => open(id)); return b; };
function open(id) {
  const L = ALL[id]; S.id = id; S.targets = L.round?.() ?? null; if (PAINTINGS[id]) overview(); else describe(L, { tag: levelOf(id), list: L.steps }); sheetFor('read');
}
const levelOf = (id) => { const i = LEVELS.findIndex((l) => l.lessons.includes(id)); return `${i + 1}. ${LEVELS[i].name}`; };
/** Put a fresh sheet on the board for the open lesson, or for free painting. */
function sheetFor(mode) {
  const L = ALL[S.id]; stopDemo(); S.mode = mode; S.drying = null; S.helped = S.wetness; S.step = null; S.marks = []; S.finished = S.saved = false; studio.watch = L?.watch || [];
  studio.newSheet(L ? L.paper || 'cold' : $('#paper').value, L?.frame); drawGuides(); $('#result').hidden = true; note(mode === 'read' ? `Watch the example, or press ${painting() ? 'Start painting' : 'Start'}` : ''); sync(); touch();
}
/** Pencil outlines. In a painting: the tape, and the lines that step number `from` and later ones need. */
function drawGuides(from = S.step ?? 0) {
  const L = LESSONS[S.id], P = painting(), list = !L ? [] : typeof L.guide === 'function' ? L.guide(S.targets) : L.guide, g = $('#guides'); g.replaceChildren();
  const add = (tag, at, text) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); if (text) e.textContent = text; g.append(e); };
  for (const { box: [x0, y0, x1, y1], label, under, round, fill } of list) {
    if (round) add('ellipse', { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2, class: 'line' }); else add('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, class: 'line', ...(fill && { style: `fill:${fill};stroke:none;opacity:1` }) });
    if (label) add('text', { x: x0, y: under ? y1 + 22 : y0 - 8, class: 'word' }, label);
  }
  if (P && !S.finished) {
    const [x0, y0, x1, y1] = P.frame; add('path', { d: `M0 0H${DIM.w}V${DIM.h}H0ZM${x0} ${y0}H${x1}V${y1}H${x0}Z`, class: 'tape' });
    for (const l of P.lines) if (l.until >= from) add('polyline', { points: l.points.map((p) => p.map(Math.round).join()).join(' '), class: 'pencil' });
  }
}
/** Is there something on the sheet that took the person time? */
const atRisk = () => (S.mode === 'free' && studio.log.length > 0) || S.step > 0 || (S.step === 0 && (S.mode === 'done' || (S.mode === 'try' && studio.log.length > 0))) || (S.finished && !!S.marks.length && !S.saved);
/** Before throwing a painting away, ask. */
function leave(then) {
  if (!atRisk()) { then(); return; }
  const d = $('#ask'); d.returnValue = 'cancel'; d.onclose = () => { if (d.returnValue === 'save') { save(); leave(then); } else if (d.returnValue === 'go') then(); }; d.showModal();
}

// ---- paintings: several steps on one sheet ------------------------------------------------------------------------------
// overview -> begin -> openStep (read) -> startStep (try) -> check -> judgeStep (done) -> openStep of the next one ... -> finish
const picture = (id, n, title) => ({ src: `img/${id}-${n}.jpg`, alt: n === PAINTINGS[id].steps.length ? PAINTINGS[id].alt : `The painting after step ${n}`, title });
function overview() { const P = painting(), n = P.steps.length; describe(P, { tag: `${levelOf(S.id)}. ${P.level}, ${n} steps`, list: P.steps.map((s) => s.title), uses: [...new Set(P.steps.flatMap((s) => s.uses))], picture: picture(S.id, n, 'What you will paint. This one was painted by the example.') }); }
function begin() { sheetFor('read'); openStep(0); }
function openStep(i) {
  S.step = i; S.mode = 'read'; S.helped ||= S.wetness; studio.level(false); studio.keep(); S.under = sim.readColour(); const st = step(), P = painting();
  describe(st, { tag: `${P.title}, step ${i + 1} of ${P.steps.length}`, list: st.do, picture: picture(S.id, i + 1, 'After this step') });
  $('#ready').replaceChildren(...st.brushes.map(([name, set]) => { const b = el('button', { type: 'button', textContent: name }); b.onclick = () => change(set); return b; })); studio.pick(st.brushes[0][1]);
  drawGuides(); $('#result').hidden = true; note('Read the step, then press Start this step'); sync(); touch(); if (matchMedia('(max-width: 900px)').matches) $('#lesson').scrollIntoView();
}
/** Paint the open step, from how the sheet was when it began. A second go counts as help. */
function startStep() {
  if (S.mode === 'done' || (S.mode === 'try' && studio.log.length)) S.helped = true; stopDemo(); studio.back(); S.mode = 'try'; studio.pick(step().brushes[0][1]); $('#result').hidden = true; note(''); sync(); touch(); showSheet();
}
function judgeStep() {
  const P = painting(), i = S.step, px = sim.readColour(), parts = step().check(stepViews(px, S.under, studio.log)), score = total(parts), weak = weakest(parts), last = i === P.steps.length - 1; S.marks[i] = score;
  result({ score, next: score >= 80 ? (last ? 'Good. That was the last step.' : 'Good. The sheet is dry, so you can go on.') : `${weak[2]} You can go on, or do this step again.`, parts, buttons: [[last ? 'Take off the tape' : 'Next step', last ? finish : () => openStep(i + 1)], ['Do this step again', startStep]] });
}
function finish() {
  const P = painting(), marks = P.steps.map((s, i) => [s.title, S.marks[i], '']), score = total(marks), { good, filled, n } = award(S.id, score), weak = P.steps[S.marks.indexOf(Math.min(...S.marks))];
  overview(); S.step = null; S.finished = true; drawGuides(); $('#lPic').hidden = true;
  const next = !good ? `Weakest step: ${weak.title}. Practise the skill behind it, then paint the picture again.` : n === 3 ? 'All three dots. Now paint it on real paper, with your own colours.' : filled ? (n === 2 ? 'Good. For the last dot, paint it without the Wetness view, without Undo and without repeating a step.' : 'Good. Paint it again on a fresh sheet. It will come more easily.') : 'Good work. For the last dot, paint it without the Wetness view, without Undo and without repeating a step.';
  result({ score, id: S.id, next, parts: marks, buttons: [['Save picture', save]], more: good ? [] : weak.uses }); note('');
}

// ---- the example --------------------------------------------------------------------------------------------------------
function* whole(P) { for (const [i, st] of P.steps.entries()) { S.caption = `Example, step ${i + 1} of ${P.steps.length}: ${st.title}`; note(S.caption); drawGuides(i); yield* st.demo(hand); yield* hand.dry(); } S.finished = true; drawGuides(); }
function watch() {
  const keep = structuredClone(studio.brush), L = ALL[S.id], st = step(); if (L.round) S.targets = L.round();
  if (st) { if (S.mode === 'try' && studio.log.length) S.helped = true; stopDemo(); studio.back(); S.mode = 'demo'; $('#result').hidden = true; } else sheetFor('demo');
  S.caption = 'Example'; S.keep = keep; S.demo = st ? st.demo(hand) : painting() ? whole(L) : L.demo(hand, S.targets); note(S.caption); $('#watch').textContent = 'Stop example'; sync(); showSheet();
}
function stopDemo(finished = false) {
  if (!S.demo) return; S.demo = null; S.waiting = false; S.drying = null; studio.pen = null; hand.at = null; studio.level(false); if (S.keep) studio.pick(S.keep); S.keep = null; $('#watch').textContent = 'Watch example'; if (finished) { S.mode = 'read'; note(step() ? 'Your turn. Press Start this step to get your own sheet back' : painting() ? 'Your turn. Press Start painting for a fresh sheet' : 'Your turn. Press Start for a fresh sheet'); } sync();
}
function demoTick() {
  const { value, done } = S.demo.next(); if (done) { stopDemo(true); return 0; }
  if (value === 'dry') { if (!S.drying) { note('Example: letting it dry completely, sped up'); S.drying = () => {}; } return 0; }
  const wait = value === 'wait'; if (wait !== S.waiting) { S.waiting = wait; note(wait ? 'Example: waiting for the paper, sped up' : S.caption); } sync(); return wait ? 10 : STEPS;
}

// ---- judging --------------------------------------------------------------------------------------------------------------
function check() { S.mode = 'done'; note('Letting it dry first'); sync(); S.drying = () => { note(''); judge(); }; }
const weakest = (parts) => [...parts].sort((a, b) => a[1] - b[1])[0];
/** Count a score towards the three dots. The last dot has to be earned without help. */
function award(id, score) {
  const rec = record(id), good = score >= 80, filled = good && rec.dots < 3 && !(rec.dots === 2 && S.helped); if (filled) rec.dots++; rec.best = Math.max(rec.best, score); remember(); return { good, filled, n: rec.dots };
}
function judge() {
  if (step()) { judgeStep(); return; }
  const id = S.id, parts = LESSONS[id].check(new Sheet(sim.readColour()), studio.log, S.targets), score = total(parts), { good, filled, n } = award(id, score);
  const next = !good ? `Next time: ${weakest(parts)[2]}` : n === 3 ? 'All three dots. This skill is reliable. Do the task on real paper, then move on.' : filled ? (n === 2 ? 'Good. For the last dot, turn the Wetness view off and do not use Undo.' : 'Good. Do it again on a fresh sheet to be sure it was not luck.') : 'Good work. For the last dot, do it with the Wetness view off and without Undo.';
  result({ score, id, next, parts });
}
/** The card with a score. id: whose dots to show. buttons: [text, what it does]. more: lessons to practise. */
function result({ score, id, next, parts, buttons = [], more = [] }) {
  const R = $('#result'), act = el('div', { className: 'actions' }, ...buttons.map(([text, go], i) => { const b = el('button', { type: 'button', textContent: text, className: i ? '' : 'primary' }); b.onclick = go; return b; })); act.hidden = !buttons.length;
  R.replaceChildren(
    el('div', { className: `score${score >= 80 ? ' good' : ''}` }, el('b', { textContent: score }), el('span', { textContent: 'out of 100' }), ...(id ? [dots(id)] : [])), el('p', { className: 'next', textContent: next }), act, ...more.map(practise),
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
  const b = studio.brush, st = step(), key = JSON.stringify([b, S.mode, S.wetness, S.speed, studio.tilted, studio.log.length > 0, !!S.drying, S.id, S.step, S.finished]); if (key === shown) return; shown = key;
  $$('[data-tool]').forEach((e) => e.ariaPressed = e.dataset.tool === b.tool); $$('[data-shape]').forEach((e) => e.ariaPressed = e.dataset.shape === b.shape); $$('[data-speed]').forEach((e) => e.ariaPressed = +e.dataset.speed === S.speed);
  $('#wetness').ariaPressed = S.wetness; $('#legend').hidden = !S.wetness; $('#tilt').ariaPressed = studio.tilted; $('#sheet').classList.toggle('tilted', studio.tilted);
  $$('.pan').forEach((e) => e.classList.toggle('on', b.tool === 'paint' && !!b.mix[e.dataset.pan]));
  $('#puddle').style.background = b.tool === 'paint' ? css(layerColour(amountsOf(b.mix, thickOf(b.strength) * 1.5))) : '#dfe9ec'; const parts = Object.entries(b.mix);
  $('#recipe').textContent = b.tool === 'water' ? 'Clean water, no paint' : b.tool === 'lift' ? 'Damp, clean brush: rub to take paint off' : parts.length === 1 ? names[parts[0][0]] : parts.map(([id, n]) => `${n} ${names[id]}`).join(' + ');
  $('#sWater').value = b.water; $('#sStrength').value = b.strength; $('#sSize').value = b.size; $('#oWater').textContent = waterName(b.water); $('#oStrength').textContent = strengthName(b.strength); $('#oSize').textContent = Math.round(b.size);
  $('#sStrength').disabled = b.tool !== 'paint'; $('#sStrength').closest('label').classList.toggle('off', b.tool !== 'paint'); $('#sWater').disabled = b.tool === 'lift'; $('#sWater').closest('label').classList.toggle('off', b.tool === 'lift');
  const busy = !!S.demo || S.mode === 'done' || S.mode === 'read'; $('#sheet').classList.toggle('busy', busy); $('#check').hidden = S.mode !== 'try'; $('#check').disabled = !studio.log.length; $('#undo').disabled = busy || !studio.log.length || !!S.drying; $('#dry').disabled = busy || !!S.drying; $('#paperPick').hidden = !!S.id; $('#fresh').hidden = !!S.id;
  $('#start').textContent = st ? (S.mode === 'try' ? 'Start step again' : 'Start this step') : painting() ? (S.mode === 'done' ? 'Paint it again' : 'Start painting') : S.mode === 'done' || S.mode === 'try' ? 'Fresh sheet' : 'Start';
  $('#watch').textContent = S.demo ? 'Stop example' : st ? 'Watch this step' : 'Watch example'; $('#watch').title = st ? 'Shows the step on your painting, then puts it back as it was when the step began' : ''; $('#check').textContent = st ? 'Check this step' : 'Check my work'; $('#setup').hidden = !!painting(); $('#actions').hidden = !!st && S.mode === 'done';
  $('#ready').hidden = !st; if (st) [...$('#ready').children].forEach((e, i) => { e.ariaPressed = holds(st.brushes[i][1], b); });
}
/** Is this ready brush the one in the hand? Water, strength and size may have been changed. */
const holds = (r, b) => r.tool === b.tool && r.shape === b.shape && (r.tool !== 'paint' || JSON.stringify(r.mix) === JSON.stringify(b.mix));
/** On a phone the lessons are above the paper: bring the paper up. */
function showSheet() { if (matchMedia('(max-width: 900px)').matches) $('main').scrollIntoView(); }
function note(t) { $('#note').textContent = t; $('#note').hidden = !t; }
function setWetness(on) { S.wetness = on; if (on) S.helped = true; sync(); touch(); }
function undo() { if ($('#undo').disabled) return; if (studio.undo()) { S.helped = true; sync(); touch(); } }
function save() { sim.draw(false); const a = el('a', { href: canvas.toDataURL('image/png'), download: `watercolor-${S.id || 'free'}.png` }); a.click(); S.saved = true; touch(); }

$('#free').onclick = () => { S.id = null; leave(() => sheetFor('free')); showSheet(); };
$('#back').onclick = () => leave(() => { stopDemo(); S.id = null; sheetFor('free'); showPath(); });
$('#start').onclick = () => { if (step()) { startStep(); return; } if (painting()) { leave(begin); return; } if (LESSONS[S.id].round) S.targets = LESSONS[S.id].round(); sheetFor('try'); showSheet(); };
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
  else if (k === 'b' && step()) { const all = step().brushes; change(all[(all.findIndex((r) => holds(r[1], studio.brush)) + 1) % all.length][1]); }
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
window.lab = { S, studio, sim, hand, progress, LESSONS, PAINTINGS, LEVELS, open, judge, sync, touch, go: () => { last = performance.now(); requestAnimationFrame(frame); } };
