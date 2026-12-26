// Measures a finished sheet. Plain arithmetic on the colours of the dry paper; no graphics, no page.
import { DIM } from './sim.js';
import { PAPER } from './pigments.js';

/** 0 at `bad`, 100 at `good`, straight line between; works in both directions. */
export const grade = (v, bad, good) => Math.round(100 * Math.min(1, Math.max(0, (v - bad) / (good - bad))));
export const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
export const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
export const spread = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) ** 2))); };

/** Linear RGB to CIE Lab: L 0..100 light, a green to red, b blue to yellow. */
export function lab([r, g, b]) {
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export const difference = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

const box = (b) => [Math.max(0, Math.round(b[0])), Math.max(0, Math.round(b[1])), Math.min(DIM.w, Math.round(b[2])), Math.min(DIM.h, Math.round(b[3]))];
const W1 = DIM.w + 1;
/** Running totals, so the average of any rectangle takes four look-ups. */
function totals(of) {
  const t = new Float64Array(W1 * (DIM.h + 1));
  for (let y = 0; y < DIM.h; y++) { let row = 0; for (let x = 0; x < DIM.w; x++) { row += of(y * DIM.w + x); t[(y + 1) * W1 + x + 1] = t[y * W1 + x + 1] + row; } }
  return (b) => { const [x0, y0, x1, y1] = box(b), n = (x1 - x0) * (y1 - y0); return n > 0 ? (t[y1 * W1 + x1] - t[y0 * W1 + x1] - t[y1 * W1 + x0] + t[y0 * W1 + x0]) / n : 0; };
}

/** What the check of a painting step gets. now and before: Sim.readColour after and before the step. */
export const stepViews = (now, before, log) => ({ layer: new Sheet(now, before), sheet: new Sheet(now), log, get lifted() { return new Sheet(before, now); } });

/** A dry sheet. All boxes are [x0, y0, x1, y1] in cells. "Tone" is optical density: 0 bare paper, about 0.3 a middle tone, over 1 very dark. */
export class Sheet {
  /** px: what Sim.readColour gives. under: the same from before the last layer; then every tone is that of the new layer alone (colour stays that of the sheet). */
  constructor(px, under = null) {
    const full = (p, i, c) => Math.max(0, -Math.log10(Math.max(p[i * 4 + c], 1e-4) / PAPER[c])), d = under ? (i, c) => Math.max(0, full(px, i, c) - full(under, i, c)) : (i, c) => full(px, i, c);
    this.density = new Float32Array(DIM.w * DIM.h); for (let i = 0; i < this.density.length; i++) this.density[i] = Math.max(d(i, 0), d(i, 1), d(i, 2));
    this.tone = totals((i) => this.density[i]); this.cover = totals((i) => (this.density[i] > 0.035 ? 1 : 0));
    const ch = [0, 1, 2].map((c) => totals((i) => px[i * 4 + c])), dc = [0, 1, 2].map((c) => totals((i) => d(i, c)));
    this.colour = (b) => ch.map((f) => f(b)); this.layers = (b) => dc.map((f) => f(b));
  }
  /** Average tones of a box cut into nx by ny tiles, row by row. */
  tiles([x0, y0, x1, y1], nx, ny) { const w = (x1 - x0) / nx, h = (y1 - y0) / ny; return Array.from({ length: ny }, (_, j) => Array.from({ length: nx }, (_, i) => this.tone([x0 + i * w, y0 + j * h, x0 + (i + 1) * w, y0 + (j + 1) * h]))); }
  /** Share of the ring of paper round a box that has paint on it, leaving a small gap for a shaky line. */
  spill([x0, y0, x1, y1], gap = 14, wide = 60) {
    const ring = [[x0 - wide, y0 - wide, x1 + wide, y0 - gap], [x0 - wide, y1 + gap, x1 + wide, y1 + wide], [x0 - wide, y0 - gap, x0 - gap, y1 + gap], [x1 + gap, y0 - gap, x1 + wide, y1 + gap]], area = (b) => { const [a, c, d, e] = box(b); return Math.max(0, d - a) * Math.max(0, e - c); };
    return ring.reduce((t, b) => t + this.cover(b) * area(b), 0) / (ring.reduce((t, b) => t + area(b), 0) || 1);
  }
  /** How many cells the paint takes to fade from 80% to 20% of its tone, going up or down from the middle of a stroke. Median over strips. */
  fade([x0, y0, x1, y1], up) {
    const widths = [];
    for (let x = x0; x + 16 <= x1; x += 16) {
      const line = []; for (let y = y0; y < y1; y += 2) line.push(this.tone([x, y, x + 16, y + 2])); if (up) line.reverse();
      const body = median([...line].sort((a, b) => b - a).slice(0, 25)); if (body < 0.05) continue;
      let last = -1, first = -1; line.forEach((v, i) => { if (v > body * 0.8) last = i; }); for (let i = last; i < line.length; i++) if (line[i] < body * 0.2) { first = i; break; }
      widths.push(first < 0 ? y1 - y0 : (first - last) * 2);
    }
    return { width: median(widths), strips: widths.length };
  }
  /**
   * The edge of a shape that lies below a line y = line(x), as in a hill. Looks up to `reach` cells above and below the line.
   * width: cells from 80% to 20% of the tone. off: how far the edge is from the line (above is negative). share: how much of the length has paint at all.
   */
  edge(line, x0, x1, reach = 90) {
    const widths = [], offs = []; let n = 0;
    for (let x = x0; x + 16 <= x1; x += 16) {
      n++; const at = []; for (let d = reach; d > -reach; d -= 2) { let t = 0; for (let i = 0; i < 16; i += 2) { const y = Math.round(line(x + i)) + d; t += this.tone([x + i, y - 2, x + i + 2, y]); } at.push(t / 8); }
      const body = median([...at].sort((a, b) => b - a).slice(0, 25)); if (body < 0.04) continue;
      let last = -1, first = at.length; at.forEach((v, i) => { if (v > body * 0.8) last = i; }); for (let i = last; i < at.length; i++) if (at[i] < body * 0.2) { first = i; break; }
      widths.push((first - last) * 2); offs.push(reach - (first + last));
    }
    return { width: median(widths), off: median(offs), wander: median(offs.map(Math.abs)), share: n ? widths.length / n : 0 };
  }
  /** Average of a measure (say this.tone) in a band that follows a line, from d0 to d1 cells below it. */
  along(of, line, d0, d1, x0, x1) { const v = []; for (let x = x0; x + 8 <= x1; x += 8) { const y = line(x + 4); v.push(of([x, y + d0, x + 8, y + d1])); } return mean(v); }
  /** Share of a painted patch that is pale halo rather than solid colour: near 0 for a crisp shape, over 0.6 for a soft one. */
  softness([x0, y0, x1, y1]) {
    const v = this.tiles([x0, y0, x1, y1], Math.round((x1 - x0) / 6), Math.round((y1 - y0) / 6)).flat(), top = [...v].sort((a, b) => b - a)[Math.floor(v.length * 0.01)] || 0, any = v.filter((t) => t > top * 0.12).length, solid = v.filter((t) => t > top * 0.55).length;
    return { soft: any ? 1 - solid / any : 0, share: v.filter((t) => t > 0.03).length / v.length, top };
  }
}
