// Color scales for the dark theme.
type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const css = (c: RGB) => `rgb(${c.join(' ')})`;
const lum = ([r, g, b]: RGB) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

// Sequential (one hue): dark surface → AAP blue, used for raw scores.
const SEQ: RGB[] = [hex('#18202c'), hex('#1b4a80'), hex('#2f7fd0'), hex('#84b9f3')];
// Diverging around 100% of target: red ← neutral gray → blue.
const NEG = hex('#c0504d');
const MID = hex('#2a313c');
const POS = hex('#3d8fe0');

export interface Fill { bg: string; fg: string }
const withText = (c: RGB): Fill => ({ bg: css(c), fg: lum(c) > 0.5 ? '#0d1016' : '#e8edf4' });

export function seq(v: number, lo: number, hi: number): Fill {
  if (!Number.isFinite(v)) return { bg: 'transparent', fg: 'var(--text-3)' };
  const t = Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * (SEQ.length - 1);
  const i = Math.min(SEQ.length - 2, Math.floor(t));
  return withText(mix(SEQ[i], SEQ[i + 1], t - i));
}

/** ratio = score / target. 1.0 is neutral; spread = ratio distance that reaches full colour. */
export function div(ratio: number, spread = 0.25): Fill {
  if (!Number.isFinite(ratio)) return { bg: 'transparent', fg: 'var(--text-3)' };
  const t = Math.max(-1, Math.min(1, (ratio - 1) / spread));
  return withText(t < 0 ? mix(MID, NEG, -t) : mix(MID, POS, t));
}
