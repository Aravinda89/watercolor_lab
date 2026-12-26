// The painter's side: the brush in the hand, the clock, the board, and a diary of what was done.
import { Sim, DIM } from './sim.js';
import { amountsOf } from './pigments.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const TOOLS = { paint: 0, water: 1, lift: 2 };

/** Slider positions (0..1) to what the brush really carries. */
export const filmOf = (water) => 0.08 + 1.5 * water ** 1.3;                 // height of the film it leaves
export const thickOf = (strength) => 0.06 * 60 ** strength;                 // paint per unit of water
export const STRENGTHS = ['Tea', 'Coffee', 'Milk', 'Cream', 'Butter'], WATERS = ['Nearly dry', 'Damp', 'Wet', 'Dripping'];
export const strengthName = (s) => STRENGTHS[Math.min(4, Math.floor(s * 5))];
export const waterName = (w) => WATERS[w < 0.2 ? 0 : w < 0.45 ? 1 : w < 0.8 ? 2 : 3];

export const BRUSH = { tool: 'paint', shape: 'round', size: 22, water: 0.6, strength: 0.5, mix: { ultra: 1 } };

export class Studio {
  constructor(canvas) {
    this.sim = new Sim(canvas); this.brush = structuredClone(BRUSH); this.segs = []; this.pen = null;
    this.watch = []; this.time = 0; this.log = []; this.used = 0;                             // time in steps; used = share of the brush load gone
  }
  pick(change) { Object.assign(this.brush, structuredClone(change)); }
  newSheet(paper, tape = null) { this.sim.tape(tape); if (paper && paper !== this.sim.kind) this.sim.setPaper(paper); else this.sim.clear(); this.time = 0; this.log = []; this.segs = []; this.pen = null; this.level(false); this.sim.dryer = 1; }
  /** Prop the board up so that water runs down the sheet, or lay it flat. */
  level(tilted) { this.sim.tilt = tilted ? [0, 0.03] : [0, 0]; }
  get tilted() { return this.sim.tilt[1] > 0; }

  // ---- strokes ------------------------------------------------------------------------------------------------
  /** pressure 0..1 from a pen, or null for a mouse or finger. */
  down(x, y, pressure = null) {
    const b = this.brush, [x0, y0, x1, y1] = this.sim.inside, at = this.sim.wetAt(clamp(x, x0 + 6, x1 - 6), clamp(y, y0 + 6, y1 - 6));   // a stroke may begin on the tape
    this.sim.save(); this.used = 0;
    this.pen = { x, y, p: pressure, gone: 0, angle: 0, turned: false, r: this.#radius(pressure, 0, 0) };
    this.note = { t: this.time, tool: b.tool, shape: b.shape, size: b.size, water: b.water, strength: b.strength, mix: { ...b.mix }, stage: at.stage, watch: this.watch.map(([a, c]) => this.sim.wetAt(a, c, 7).stage), x, y, box: [x, y, x, y] }; this.log.push(this.note);
  }
  move(x, y, pressure = null) {
    const p = this.pen; if (!p) return; const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); if (d < 0.75) { p.p = pressure; return; }
    const b = this.brush, dir = Math.atan2(dy, dx);
    if (!p.turned) { p.angle = dir; p.turned = true; } else { let turn = dir - p.angle; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); p.angle += turn * clamp(d / b.size, 0.05, 1); }
    p.gone += d; const r = this.#radius(pressure, p.gone, d); this.used += d / ((240 + 24.5 * b.size) * (0.6 + 0.8 * b.water));   // a small brush holds more for its width than a big one
    this.segs.push({ x0: p.x, y0: p.y, x1: x, y1: y, r0: p.r, r1: r, film: this.film, angle: p.angle }); p.x = x; p.y = y; p.r = r; p.p = pressure; p.moved = true;
    const k = this.note.box; k[0] = Math.min(k[0], x); k[1] = Math.min(k[1], y); k[2] = Math.max(k[2], x); k[3] = Math.max(k[3], y);
  }
  up() { if (this.pen && !this.pen.moved && this.brush.shape === 'round') this.#dab(); this.pen = null; }
  /** Water the brush can still give: a stroke that goes on too long runs dry. */
  get film() { return filmOf(this.brush.water) * (1 - 0.85 * ease(0.45, 1.15, this.used)); }
  #radius(pressure, gone, d) {
    const { size, shape } = this.brush; if (shape === 'flat') return size * (pressure == null ? 1 : 0.7 + 0.3 * pressure);
    return Math.max(1.2, size * (pressure == null ? ease(-0.9, 1, gone / size) * (1 - 0.2 * ease(14, 60, d)) : 0.12 + 0.95 * pressure ** 0.8));
  }
  /** Holding still presses the hairs down: the mark widens and keeps taking water from the brush. */
  #dab() {
    const p = this.pen; if (this.brush.shape === 'flat' && !p.turned) return; if (p.p == null) p.r = Math.min(this.brush.size, p.r + this.brush.size * 0.05);
    this.segs.push({ x0: p.x, y0: p.y, x1: p.x, y1: p.y, r0: p.r, r1: p.r, film: this.film, angle: p.angle });
  }

  // ---- time ---------------------------------------------------------------------------------------------------
  /** One frame: put down what the brush did since the last frame, then let `steps` steps pass. Returns whether the sheet changed. */
  tick(steps) {
    const b = this.brush; if (this.pen && !this.segs.length) this.#dab();
    const painted = this.segs.length > 0;
    if (painted) {
      this.sim.brush(this.segs, { tool: TOOLS[b.tool], flat: b.shape === 'flat', colour: b.tool === 'paint' ? amountsOf(b.mix, thickOf(b.strength)) : new Array(8).fill(0) }); this.segs = [];
    }
    const live = this.sim.active; if (live && steps) { this.sim.step(steps); this.time += steps; }
    return painted || (live && steps > 0);
  }
  undo() { this.pen = null; this.segs = []; const ok = this.sim.undo(); if (ok) { const n = this.log.pop(); if (n) this.time = n.t; } return ok; }
  /** Start of a step in a painting: `back` returns to this moment. The diary starts afresh. */
  keep() { this.sim.keep(); this.log = []; this.kept = this.time; }
  back() { this.pen = null; this.segs = []; this.log = []; this.time = this.kept; this.level(false); this.sim.back(); }
  /** Let everything dry at the normal pace, all at once. For tests; the page does the same a bit per frame. */
  dryNow(max = 40000) { for (let n = 0; this.sim.active && n < max; n += 200) { this.sim.step(200); this.time += 200; this.sim.probeNow(); if (this.sim.active && !this.sim.film) this.sim.finishDrying(); } }
}

/** A hand that paints by itself: every method is a generator that yields once a frame. Used by the examples and the tests. */
export class Hand {
  constructor(studio) { this.studio = studio; }
  pick(change) { this.studio.pick(change); }
  /** Follow points at `speed` cells a frame. Points are [x, y] or [x, y, pressure]. */
  *stroke(points, speed = 10) {
    const s = this.studio, [first, ...rest] = points; this.at = first; s.down(first[0], first[1], first[2] ?? null); yield;
    let [x, y, p = null] = first;
    for (const [tx, ty, tp = null] of rest) {
      const d = Math.hypot(tx - x, ty - y), n = Math.max(1, Math.round(d / speed)), sx = x, sy = y, sp = p;
      for (let i = 1; i <= n; i++) { x = sx + (tx - sx) * i / n; y = sy + (ty - sy) * i / n; p = tp == null ? null : sp + (tp - sp) * i / n; this.at = [x, y]; s.move(x, y, p); yield; }
    }
    s.up(); this.at = null; yield;
  }
  *dab(x, y, frames = 5) { const s = this.studio; this.at = [x, y]; s.down(x, y); for (let i = 0; i < frames; i++) yield; s.up(); this.at = null; yield; }
  *wait(frames) { for (let i = 0; i < frames; i++) yield; }
  /** Wait until the paper at a point has reached a stage. Yields 'wait' so the page may speed the clock up. */
  *until(stage, x, y, max = 9000) { for (let i = 0; i < max; i++) { if (i % 8 === 0 && this.studio.sim.wetAt(x, y, 8).stage === stage) return; yield 'wait'; } }
  /** The same, but as fast as the graphics chip can: between the steps of a painting. */
  *dry() { while (this.studio.sim.active) yield 'dry'; }
  *untilDry(max = 9000) { for (let i = 0; i < max && this.studio.sim.active; i++) yield 'wait'; }
}

export { DIM };
