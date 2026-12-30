/** The geometry of the Iluisa mark in a 0 0 100 100 box. `logo/src/geo.js` is the drawing's source. */
export type MarkSize = 'small' | 'mid' | 'large';
export interface MarkPose {
  /** Where the light is, in degrees anticlockwise from the right. */
  lth: number;
}
export const REST: MarkPose = { lth: 45 };

const R = 49;
const SIZE = {
  small: { w: 10.5 },
  mid: { w: 8 },
  large: { w: 7 },
};
const f = (v: number) => +v.toFixed(2);

export const sizeFor = (px: number): MarkSize => (px <= 24 ? 'small' : px <= 64 ? 'mid' : 'large');

function tips(th: number): [string, string] {
  const t = (th * Math.PI) / 180;
  const p = (d: number) => `${f(50 + R * Math.cos(t + d))} ${f(50 - R * Math.sin(t + d))}`;
  return [p(-Math.PI / 2), p(Math.PI / 2)];
}
const half = (th: number, b: number, sweep: number, to: string) => `A${f(b)} ${R} ${f(-th)} 0 ${sweep} ${to}`;

function crescent(th: number, h: number, w: number) {
  const [a, b] = tips(th);
  return `M${a}${h ? half(th, R - h, 0, b) : `A${R} ${R} 0 0 0 ${b}`}${half(th, R - h - w, 1, a)}Z`;
}
function body(th: number, d: number) {
  const [a, b] = tips(th);
  return `M${a}${half(th, R - d, 0, b)}A${R} ${R} 0 0 0 ${a}Z`;
}
/** The light's colour on light grounds. */
export const LIGHT_ON_LIGHT = '#b9b9c2';
/**
 * For light grounds: a soft light out to the edge, then the ball over it. The
 * two lap, so no hairline shows between them.
 */
export function lightPaths(size: MarkSize, { lth }: MarkPose) {
  const { w } = SIZE[size];
  return { light: crescent(lth, 0, w + 3), body: body(lth, w) };
}
/** For dark grounds: the light, drawn over the ball. */
export function darkPath(size: MarkSize, { lth }: MarkPose) {
  return crescent(lth, 0, SIZE[size].w);
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const unit = (t: number) => Math.max(0, Math.min(1, t));

/** The light makes one turn round the ball, then rests. */
export const TURN_EVERY_MS = 3200;
export const turnIsDone = (ms: number) => ms % TURN_EVERY_MS >= 1350;

export function lookingAround(ms: number): MarkPose {
  return { lth: REST.lth + 360 * ease(unit((ms % TURN_EVERY_MS) / 1350)) };
}
