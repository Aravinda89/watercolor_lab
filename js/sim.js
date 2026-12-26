// The sheet of paper: water and paint, stepped on the graphics chip. Knows nothing about lessons or the page.
import { PIGMENTS, PAPER } from './pigments.js';
import * as SH from './shaders.js';

export const DIM = { w: 1024, h: 768 };              // cells; every length in the project is in cells
const BLOCK = 16, PW = DIM.w / BLOCK, PH = DIM.h / BLOCK, UNDO = 6;
const NAMES = ['W', 'F0', 'F1', 'D0', 'D1'];

export const PAPERS = {
  smooth: { name: 'Smooth (hot pressed)', size: 3, rough: 0.04, relief: 0.05 },
  cold: { name: 'Medium (cold pressed)', size: 5, rough: 0.12, relief: 0.13 },
  rough: { name: 'Rough', size: 8, rough: 0.24, relief: 0.24 },
};

/** The four states a painter has to recognise. h = water film, s = damp inside the paper. */
export const STAGES = ['dry', 'damp', 'wet', 'puddle'];
export const stageOf = (h, s) => (h > 1.15 ? 'puddle' : h > 0.12 ? 'wet' : h > 0 || s > 0.25 ? 'damp' : 'dry');

export class Sim {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('This browser has no WebGL 2, which the paint simulation needs.');
    if (!gl.getExtension('EXT_color_buffer_float') || gl.getParameter(gl.MAX_DRAW_BUFFERS) < 5) throw new Error('This graphics chip cannot run the paint simulation.');
    this.canvas = canvas; this.programs = {};
    for (const [name, fs] of Object.entries({ paper: SH.PAPER_FS, flux: SH.FLUX_FS, step: SH.STEP_FS, brush: SH.BRUSH_FS, copy: SH.COPY_FS, colour: SH.COLOUR_FS, probe: SH.PROBE_FS, view: SH.VIEW_FS })) this.programs[name] = this.#program(name, fs);
    gl.bindVertexArray(gl.createVertexArray());
    this.a = this.#target(5, gl.RGBA32F); this.b = this.#target(5, gl.RGBA32F);
    this.q = this.#target(1, gl.RGBA32F); this.paper = this.#target(1, gl.RGBA16F, DIM.w, DIM.h, true); this.colour = this.#target(1, gl.RGBA16F, DIM.w, DIM.h, true);
    this.probeT = this.#target(1, gl.RGBA32F, PW, PH); this.grid = new Float32Array(PW * PH * 4); this.pbo = gl.createBuffer(); this.fence = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, this.grid.byteLength, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    this.saved = []; this.pool = []; this.kept = null; this.inside = [0, 0, DIM.w, DIM.h];
    this.tilt = [0, 0]; this.dryer = 1; this.seed = 1; this.setPaper('cold');
  }

  // ---- set-up -------------------------------------------------------------------------------------------------
  #program(name, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, SH.VERT], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Shader "${name}": ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Shader "${name}": ${gl.getProgramInfoLog(p)}`);
    const at = {}, samplers = [];
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i), key = u.name.replace('[0]', ''); at[key] = { loc: gl.getUniformLocation(p, u.name), type: u.type }; if (u.type === gl.SAMPLER_2D) samplers.push(key); }
    return { p, at, samplers };
  }
  #target(n, format, w = DIM.w, h = DIM.h, smooth = false) {
    const gl = this.gl, fbo = gl.createFramebuffer(), tex = []; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    for (let i = 0; i < n; i++) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
      const f = smooth ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); tex.push(t);
    }
    gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('This graphics chip cannot run the paint simulation.');
    return { fbo, tex, w, h };
  }
  /** Run one program into a target (null = the canvas), optionally only inside a rectangle [x0, y0, x1, y1]. */
  #run(name, target, values, rect) {
    const gl = this.gl, { p, at, samplers } = this.programs[name];
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.fbo ?? null); gl.viewport(0, 0, target?.w ?? this.canvas.width, target?.h ?? this.canvas.height); gl.useProgram(p);
    samplers.forEach((s, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, values[s]); gl.uniform1i(at[s].loc, i); });
    for (const [key, u] of Object.entries(at)) {
      if (u.type === gl.SAMPLER_2D) continue; const v = values[key]; if (v === undefined) throw new Error(`Shader "${name}" needs ${key}`);
      if (u.type === gl.FLOAT) gl.uniform1f(u.loc, v); else if (u.type === gl.INT || u.type === gl.BOOL) gl.uniform1i(u.loc, v); else if (u.type === gl.INT_VEC4) gl.uniform4iv(u.loc, v);
      else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.loc, v); else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.loc, v); else gl.uniform4fv(u.loc, v);
    }
    if (rect) { gl.enable(gl.SCISSOR_TEST); gl.scissor(rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]); }
    gl.drawArrays(gl.TRIANGLES, 0, 3); if (rect) gl.disable(gl.SCISSOR_TEST);
  }
  #state(t) { return Object.fromEntries(NAMES.map((n, i) => [n, t.tex[i]])); }
  #swap() { [this.a, this.b] = [this.b, this.a]; }

  // ---- the sheet ----------------------------------------------------------------------------------------------
  /** Masking tape round a picture: [x0, y0, x1, y1] is what stays free, null takes the tape off. Only for a dry sheet. */
  tape(box) { this.inside = box ? [...box] : [0, 0, DIM.w, DIM.h]; }
  setPaper(kind) { this.kind = kind; this.#run('paper', this.paper, { uSize: PAPERS[kind].size, uSeed: this.seed }); this.clear(); }
  clear() {
    const gl = this.gl;
    for (const t of [this.a, this.b]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); for (let i = 0; i < 5; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0]); }
    this.rect = null; this.grid.fill(0); this.fence = null; this.stale = false; this.known = true; this.pool.push(...this.saved.splice(0));
  }
  /** Water or damp anywhere on the sheet. Only this area is simulated: outside it both copies of the state are equal. */
  get active() { return !!this.rect; }
  #grow(x0, y0, x1, y1) {
    const r = this.rect || [DIM.w, DIM.h, 0, 0];
    this.rect = [Math.max(0, Math.min(r[0], Math.floor(x0))), Math.max(0, Math.min(r[1], Math.floor(y0))), Math.min(DIM.w, Math.max(r[2], Math.ceil(x1))), Math.min(DIM.h, Math.max(r[3], Math.ceil(y1)))];
  }

  // ---- painting -----------------------------------------------------------------------------------------------
  /** segs: [{ x0, y0, x1, y1, r0, r1, film, angle }]; colour: eight strengths; tool: 0 paint, 1 clean water, 2 lift. */
  brush(segs, { colour, tool, flat }) {
    this.stale = true; this.known = false;                                   // the last probe no longer describes the sheet
    for (let at = 0; at < segs.length; at += 24) {
      const some = segs.slice(at, at + 24), S = new Float32Array(96), T = new Float32Array(96);
      some.forEach((s, i) => { S.set([s.x0, s.y0, s.x1, s.y1], i * 4); T.set([s.r0, s.r1, s.film, s.angle ?? 0], i * 4); const r = Math.max(s.r0, s.r1) + 40; this.#grow(Math.min(s.x0, s.x1) - r, Math.min(s.y0, s.y1) - r, Math.max(s.x0, s.x1) + r, Math.max(s.y0, s.y1) + r); });
      this.#run('brush', this.b, { ...this.#state(this.a), P: this.paper.tex[0], uSeg: S, uTip: T, uCount: some.length, uTool: tool, uFlat: flat ? 1 : 0, uFilm: 0, uIn: this.inside, uCol0: colour.slice(0, 4), uCol1: colour.slice(4), ...this.#stain() }, this.rect);
      this.#swap();
    }
  }
  #stain() { const v = (k) => PIGMENTS.map((p) => p[k]); return { uStain0: v('stain').slice(0, 4), uStain1: v('stain').slice(4) }; }

  /** Let time pass. */
  step(n = 1) {
    if (!this.rect) return;
    const v = (k) => PIGMENTS.map((p) => p[k]), pap = PAPERS[this.kind], P = this.paper.tex[0], uIn = this.inside;
    const fixed = { P, Q: this.q.tex[0], uIn, uDiff: 0.095, uGrain: 0.014, uEvap: 0.00016 * this.dryer, uEdge: 9, uDampDry: 0.00034 * this.dryer, ...this.#stain(), uSpread0: v('spread').slice(0, 4), uSpread1: v('spread').slice(4), uGran0: v('gran').slice(0, 4), uGran1: v('gran').slice(4) };
    for (let i = 0; i < n; i++) {
      this.#run('flux', this.q, { W: this.a.tex[0], P, uRough: pap.rough, uFlow: 0.2, uTilt: this.tilt, uIn }, this.rect);
      this.#run('step', this.b, { ...this.#state(this.a), ...fixed }, this.rect); this.#swap();
    }
  }

  /** With no film left nothing can move any more, so the last of the damp can go in one step. Same result, much sooner. */
  finishDrying() { const d = this.dryer; this.dryer = 1e4; this.step(1); this.dryer = d; this.probeNow(); }
  /** Any water film left? True as well while the last probe is out of date. */
  get film() { if (!this.known) return true; for (let i = 0; i < this.grid.length; i += 4) if (this.grid[i] > 0) return true; return false; }

  // ---- undo: also brings back how wet the paper was --------------------------------------------------------------
  save() {
    const t = this.pool.pop() || (this.saved.length >= UNDO ? this.saved.shift() : this.#target(5, this.gl.RGBA16F));
    this.#copyTo(t); this.saved.push(t);
  }
  undo() { const t = this.saved.pop(); if (!t) return false; this.#copyFrom(t); this.pool.push(t); return true; }
  #copyTo(t) { this.#run('copy', t, this.#state(this.a)); t.rect = this.rect && [...this.rect]; }
  #copyFrom(t) { for (const to of [this.a, this.b]) this.#run('copy', to, this.#state(t)); this.rect = t.rect && [...t.rect]; this.fence = null; this.probeNow(); }
  /** One bookmark, for the steps of a painting: `keep` marks the sheet as it is now, `back` returns to it as often as you like. Undo cannot reach past either. */
  keep() { this.pool.push(...this.saved.splice(0)); this.#copyTo(this.kept ||= this.#target(5, this.gl.RGBA16F)); }
  back() { this.pool.push(...this.saved.splice(0)); this.#copyFrom(this.kept); }

  // ---- reading the sheet ----------------------------------------------------------------------------------------
  #probe() { this.#run('probe', this.probeT, { W: this.a.tex[0] }); }
  /** After a probe: widen the simulated area to all wet blocks, or stop when the sheet is dry. */
  #settle() {
    let x0 = PW, y0 = PH, x1 = -1, y1 = -1;
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const i = (y * PW + x) * 4; if (this.grid[i] > 0 || this.grid[i + 1] > 0) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
    if (x1 < 0) { if (this.rect) { this.#run('copy', this.b, this.#state(this.a), this.rect); this.rect = null; } } else this.#grow((x0 - 2) * BLOCK, (y0 - 2) * BLOCK, (x1 + 3) * BLOCK, (y1 + 3) * BLOCK);
  }
  probeNow() { const gl = this.gl; this.fence = null; this.stale = false; this.known = true; this.#probe(); gl.readPixels(0, 0, PW, PH, gl.RGBA, gl.FLOAT, this.grid); this.#settle(); }
  /** Same without waiting for the graphics chip. Call once a frame. An answer from before the last brush stroke is thrown away. */
  probeSoon() {
    const gl = this.gl;
    if (this.fence) {
      const s = gl.clientWaitSync(this.fence, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(this.fence); this.fence = null;
      if (this.stale) return; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.grid); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.known = true; this.#settle(); return;
    }
    this.stale = false; this.#probe(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.readPixels(0, 0, PW, PH, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  }
  /** Average film and damp around a point, read straight away. */
  wetAt(x, y, r = 5) {
    const gl = this.gl, x0 = Math.max(0, Math.min(DIM.w - 1, Math.round(x - r))), y0 = Math.max(0, Math.min(DIM.h - 1, Math.round(y - r))), w = Math.min(2 * r + 1, DIM.w - x0), h = Math.min(2 * r + 1, DIM.h - y0), px = new Float32Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.a.fbo); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(x0, y0, w, h, gl.RGBA, gl.FLOAT, px);
    let film = 0, damp = 0; for (let i = 0; i < px.length; i += 4) { film += px[i]; damp += px[i + 1]; } const n = w * h; return { film: film / n, damp: damp / n, stage: stageOf(film / n, damp / n) };
  }
  /** Wetness stage near a point from the last probe: cheap, a fraction of a second old. */
  stageNear(x, y) { const i = (Math.min(PH - 1, Math.max(0, y / BLOCK | 0)) * PW + Math.min(PW - 1, Math.max(0, x / BLOCK | 0))) * 4; return stageOf(this.grid[i + 2], this.grid[i + 3]); }
  /** One state texture as floats: 0 water, 1-2 floating paint, 3-4 settled paint. */
  read(i) { const gl = this.gl, px = new Float32Array(DIM.w * DIM.h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, this.a.fbo); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, DIM.w, DIM.h, gl.RGBA, gl.FLOAT, px); gl.readBuffer(gl.COLOR_ATTACHMENT0); return px; }
  /** The sheet's colours as they are when dry: linear RGB and wetness for every cell. */
  readColour() { const gl = this.gl, px = new Float32Array(DIM.w * DIM.h * 4); this.#colour(true); gl.bindFramebuffer(gl.FRAMEBUFFER, this.colour.fbo); gl.readPixels(0, 0, DIM.w, DIM.h, gl.RGBA, gl.FLOAT, px); return px; }

  // ---- drawing --------------------------------------------------------------------------------------------------
  #colour(dry) { this.#run('colour', this.colour, { ...this.#state(this.a), uK: PIGMENTS.flatMap((p) => p.K), uS: PIGMENTS.flatMap((p) => p.S), uPaper: PAPER, uDry: dry ? 1 : 0 }); }
  draw(wetness = false) { this.#colour(false); this.#run('view', null, { C: this.colour.tex[0], P: this.paper.tex[0], uRes: [this.canvas.width, this.canvas.height], uDimf: [DIM.w, DIM.h], uRelief: PAPERS[this.kind].relief, uWetness: wetness ? 1 : 0 }); }
}
