/**
 * The chart palette, measured.
 *
 * Read from the token source (`tokens/*.tokens.json`), for the reason
 * `palette.contrast.test.ts` gives: `styles/tokens/tokens.test.ts` proves the
 * shipped stylesheet is exactly what that source generates. Three things are
 * checked, in both themes:
 *
 *  1. **Contrast.** Every slot, and the reference line, is ≥ 3:1 against every
 *     surface a chart can be drawn on (WCAG 1.4.11, non-text contrast).
 *  2. **Colour-vision deficiency.** Each colour is simulated for protanopia and
 *     deuteranopia at full severity with the Machado, Oliveira & Fernandes
 *     (2009) matrices, applied in linear sRGB, and the distance between two
 *     slots is Euclidean in OKLab × 100. Adjacent slots (the pairs a stack, a
 *     group or a legend puts side by side) must be ≥ 8 apart under both
 *     simulations, and the first three slots — the ones most charts use — ≥ 8
 *     apart as every pair. Tritanopia is reported, not gated (it is rare, and
 *     the second channel covers it).
 *  3. **Normal vision.** Adjacent slots are ≥ 15 apart unsimulated, so the
 *     palette is not merely CVD-safe but easy for everybody.
 *
 * Past three series, identity never rests on hue alone anyway: every series also
 * has its own dash, marker and bar pattern (`model.ts`).
 */
import { describe, expect, it } from 'vitest';
import { readTokens } from '../../../scripts/build-tokens.mjs';

const { tokens: TOKEN_LIST } = readTokens();

function token(name: string, theme: 'light' | 'dark'): string {
  const t = TOKEN_LIST.find((x) => x.css === name);
  const v = t && (theme === 'dark' ? t.dark ?? t.light : t.light);
  if (!v || !/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error(`tokens.json declares no literal ${name} in ${theme}`);
  return v;
}

const rgb = (hex: string) => (hex.replace('#', '').match(/../g) as string[]).map((h) => parseInt(h, 16) / 255);
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const linRgb = (hex: string) => rgb(hex).map(lin) as [number, number, number];

function luminance(hex: string) {
  const [r, g, b] = linRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const MACHADO = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
} as const;
type Vision = keyof typeof MACHADO | 'normal';

function simulate(hex: string, v: Vision): [number, number, number] {
  const c = linRgb(hex);
  if (v === 'normal') return c;
  const m = MACHADO[v];
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  return [0, 1, 2].map((r) => clamp(m[r][0] * c[0] + m[r][1] * c[1] + m[r][2] * c[2])) as [number, number, number];
}

function oklab([r, g, b]: [number, number, number]): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function deltaE(a: string, b: string, v: Vision): number {
  const [p, q] = [oklab(simulate(a, v)), oklab(simulate(b, v))];
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

const SLOTS = Array.from({ length: 8 }, (_, i) => `--chart-${i + 1}`);
const SURFACES = ['--bg-surface', '--bg-canvas', '--bg-raised'];

for (const theme of ['light', 'dark'] as const) {
  const palette = SLOTS.map((s) => token(s, theme));

  describe(`the chart palette — ${theme}`, () => {
    it('every slot and the reference line clear 3:1 on every chart surface', () => {
      const failures: string[] = [];
      for (const slot of [...SLOTS, '--chart-reference']) {
        for (const bg of SURFACES) {
          const r = contrast(token(slot, theme), token(bg, theme));
          if (r < 3) failures.push(`${slot} on ${bg}: ${r.toFixed(2)}`);
        }
      }
      expect(failures).toEqual([]);
    });

    it('adjacent slots stay apart for protanopia and deuteranopia (ΔE ≥ 8)', () => {
      const failures: string[] = [];
      for (let i = 0; i + 1 < palette.length; i++) {
        for (const v of ['protan', 'deutan'] as const) {
          const d = deltaE(palette[i], palette[i + 1], v);
          if (d < 8) failures.push(`${SLOTS[i]}↔${SLOTS[i + 1]} ${v} ${d.toFixed(1)}`);
        }
      }
      expect(failures).toEqual([]);
    });

    it('the first three slots stay apart as every pair', () => {
      const failures: string[] = [];
      for (let i = 0; i < 3; i++) {
        for (let j = i + 1; j < 3; j++) {
          for (const v of ['protan', 'deutan', 'normal'] as const) {
            const d = deltaE(palette[i], palette[j], v);
            if (d < (v === 'normal' ? 15 : 8)) failures.push(`${SLOTS[i]}↔${SLOTS[j]} ${v} ${d.toFixed(1)}`);
          }
        }
      }
      expect(failures).toEqual([]);
    });

    it('adjacent slots are easy to tell apart with full colour vision (ΔE ≥ 15)', () => {
      const failures: string[] = [];
      for (let i = 0; i + 1 < palette.length; i++) {
        const d = deltaE(palette[i], palette[i + 1], 'normal');
        if (d < 15) failures.push(`${SLOTS[i]}↔${SLOTS[i + 1]} ${d.toFixed(1)}`);
      }
      expect(failures).toEqual([]);
    });

    it('declares every slot, so no chart falls back to a colour nobody chose', () => {
      expect(palette).toHaveLength(8);
      expect(new Set(palette).size).toBe(8);
    });
  });
}
