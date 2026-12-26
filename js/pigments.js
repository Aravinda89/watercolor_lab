// The eight paints. Each has how much red, green and blue light it absorbs (K) and scatters back (S) per unit
// of paint, as in the Kubelka-Munk theory of paint layers. All values are tuned by eye, not measured from real tubes.
//
//   stain   0 = lifts off dry paper easily, 1 = stays
//   gran    0 = smooth, 1 = heavy grains that settle in the hollows of the paper
//   spread  how readily it runs in wet paper (1 = average)
export const PIGMENTS = [
  { id: 'lemon', name: 'Lemon yellow', K: [0.03, 0.10, 2.10], S: [0.12, 0.14, 0.01], stain: 0.5, gran: 0.05, spread: 1.0, note: 'Cool, clear yellow. Makes the brightest greens.' },
  { id: 'ochre', name: 'Yellow ochre', K: [0.16, 0.50, 1.75], S: [0.20, 0.15, 0.03], stain: 0.4, gran: 0.35, spread: 0.7, note: 'Soft earth yellow. Slightly cloudy, good for land and warm light.' },
  { id: 'scarlet', name: 'Scarlet', K: [0.04, 1.75, 2.20], S: [0.12, 0.02, 0.01], stain: 0.7, gran: 0.05, spread: 0.9, note: 'Warm red. Leans to orange.' },
  { id: 'rose', name: 'Rose', K: [0.07, 1.70, 0.62], S: [0.03, 0.005, 0.02], stain: 0.75, gran: 0.05, spread: 1.1, note: 'Cool, clear pink-red. Makes clean purples.' },
  { id: 'ultra', name: 'Ultramarine', K: [1.75, 1.10, 0.13], S: [0.008, 0.012, 0.05], stain: 0.3, gran: 0.75, spread: 0.7, note: 'Warm blue. Grainy, and lifts easily.' },
  { id: 'phthalo', name: 'Phthalo blue', K: [2.70, 0.55, 0.16], S: [0.004, 0.02, 0.03], stain: 0.95, gran: 0.0, spread: 1.4, note: 'Cool, very strong blue. Stains the paper, so it is hard to lift.' },
  { id: 'sienna', name: 'Burnt sienna', K: [0.30, 1.25, 2.20], S: [0.06, 0.03, 0.01], stain: 0.4, gran: 0.4, spread: 0.8, note: 'Red-brown earth. With ultramarine it makes natural greys.' },
  { id: 'neutral', name: 'Neutral tint', K: [1.75, 1.60, 1.30], S: [0.01, 0.01, 0.015], stain: 0.7, gran: 0.1, spread: 1.0, note: 'Ready-made grey. Handy for practising light and dark.' },
];

export const PAPER = [0.93, 0.915, 0.875];           // bare paper, linear light

const sum = (amounts, key, ch) => PIGMENTS.reduce((t, p, i) => t + (amounts[i] || 0) * p[key][ch], 0);

/** Colour (linear RGB) of a dry layer holding these amounts of the eight paints on bare paper. Same sum as the shader. */
export function layerColour(amounts) {
  return [0, 1, 2].map((ch) => {
    const K = sum(amounts, 'K', ch), S = Math.max(sum(amounts, 'S', ch), 1e-5), Rg = PAPER[ch];
    const a = 1 + K / S, b = Math.sqrt(Math.max(a * a - 1, 1e-9)), x = Math.min(b * S, 20);
    const coth = (Math.exp(2 * x) + 1) / Math.max(Math.exp(2 * x) - 1, 1e-6);
    return (1 - Rg * (a - b * coth)) / (a - Rg + b * coth);
  });
}

const enc = (v) => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); };
export const css = (rgb) => `rgb(${rgb.map(enc).join(' ')})`;

/** The eight amounts for a mix such as { ultra: 2, lemon: 1 } at a total strength. */
export function amountsOf(mix, strength = 1) {
  const total = Object.values(mix).reduce((a, b) => a + b, 0) || 1;
  return PIGMENTS.map((p) => (mix[p.id] || 0) / total * strength);
}
