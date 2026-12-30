/**
 * Under `prefers-reduced-motion: reduce` every kit animation and transition is
 * near zero: one global rule in the stylesheet, which the per-component rules
 * (the toast, the spinners) only add to. Removing it lets every `animate-*`
 * and `transition-*` in the kit play for a person who asked for none.
 *
 * The kit's own setting (`setKitMotion('reduce')`, `KitConfig.motion`) has the
 * same rule in `motion.css`, and every animated component draws its entrance
 * through that sheet (`data-motion`), so both settings reach all of them.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../../css/strata.css'), 'utf8');
const motionCss = readFileSync(resolve(__dirname, 'motion.css'), 'utf8');
const toastCss = readFileSync(resolve(__dirname, 'Toast.css'), 'utf8');

/** The near-zero checks, for one rule body. */
function nearZero(body: string) {
  for (const prop of ['animation-duration', 'transition-duration']) {
    const m = body.match(new RegExp(`${prop}:\\s*([\\d.]+)(ms|s)\\s*!important`));
    expect(m, prop).toBeTruthy();
    expect(Number(m![1]) * (m![2] === 's' ? 1000 : 1), prop).toBeLessThanOrEqual(1);
  }
  expect(body).toMatch(/animation-iteration-count:\s*1\s*!important/);
}

/** Every `data-motion="…"` value a kit source names (literal, or a ternary's strings). */
function motionValuesInSources(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'docs') walk(p); continue; }
      if (!/\.tsx?$/.test(e.name) || /\.test\.|\.docs\./.test(e.name)) continue;
      const src = readFileSync(p, 'utf8');
      for (const m of src.matchAll(/data-motion=(?:"([a-z-]+)"|\{([^}]*)\})/g)) {
        const vals = m[1] ? [m[1]] : [...m[2].matchAll(/'([a-z-]+)'/g)].map((x) => x[1]);
        for (const v of vals) out.set(v, [...(out.get(v) ?? []), e.name]);
      }
    }
  };
  walk(__dirname);
  return out;
}

describe('reduced motion', () => {
  it('one global rule takes every animation and transition to near zero', () => {
    const blocks = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([^{}]*\{[^}]*\})/g)].map((m) => m[1]);
    const global = blocks.find((b) => /\*,\s*\*::before,\s*\*::after\s*\{/.test(b));
    expect(global, 'a `*, *::before, *::after` rule under prefers-reduced-motion: reduce').toBeTruthy();
    for (const prop of ['animation-duration', 'transition-duration']) {
      const m = global!.match(new RegExp(`${prop}:\\s*([\\d.]+)(ms|s)\\s*!important`));
      expect(m, prop).toBeTruthy();
      const ms = Number(m![1]) * (m![2] === 's' ? 1000 : 1);
      expect(ms, prop).toBeLessThanOrEqual(1);
    }
    expect(global).toMatch(/animation-iteration-count:\s*1\s*!important/);
  });

  it('transitions go to zero, not to a hair: a hair makes every default `transition-property: all` a visibility transition, and a menu shown from hidden cannot take focus', () => {
    const global = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([^{}]*\{[^}]*\})/g)].map((m) => m[1]).find((b) => /\*,\s*\*::before,\s*\*::after\s*\{/.test(b));
    const twin = motionCss.match(/:root\[data-strata-motion="reduce"\] \*::after\s*\{([^}]*)\}/);
    for (const [name, body] of [['strata.css', global], ['motion.css', twin?.[1]]] as const) {
      expect(body, name).toBeTruthy();
      expect(body!.match(/transition-duration:\s*([\d.]+)(ms|s)\s*!important/)?.[1], name).toMatch(/^0?$|^0(\.0+)?$/);
    }
  });

  it('the kit\'s own setting has the same rule (motion.css), and a stagger\'s delay goes with either', () => {
    const m = motionCss.match(/:root\[data-strata-motion="reduce"\] \*,\s*:root\[data-strata-motion="reduce"\] \*::before,\s*:root\[data-strata-motion="reduce"\] \*::after\s*\{([^}]*)\}/);
    expect(m, 'the kit-setting twin of the global rule').toBeTruthy();
    nearZero(m![1]);
    expect(motionCss).toMatch(/:root\[data-strata-motion="reduce"\] \[data-motion-stagger\] > \* \{ animation-delay: 0s !important; \}/);
    expect(motionCss).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\[data-motion-stagger\] > \* \{ animation-delay: 0s !important; \}/);
  });

  it('every entrance a component names has its rule in motion.css, on the motion tokens, filling backwards only', () => {
    const used = motionValuesInSources();
    // The animated components of the kit, each drawing its entrance through the sheet.
    for (const v of ['pop', 'fly', 'hint', 'scrim', 'dialog', 'palette', 'alert', 'alert-quiet', 'gravity', 'settle', 'state', 'swap', 'reveal']) {
      expect(used.has(v), `a component uses data-motion="${v}"`).toBe(true);
    }
    for (const [v, files] of used) {
      const rule = motionCss.match(new RegExp(`\\[data-motion="${v}"\\](?: > \\*)? \\{([^}]*)\\}`));
      expect(rule, `motion.css has a rule for data-motion="${v}" (${files.join(', ')})`).toBeTruthy();
      const anim = rule![1].match(/animation:\s*([^;]+);/)?.[1] ?? '';
      expect(anim, v).toMatch(/var\(--duration-(instant|quick|standard|deliberate)\)/);
      expect(anim, v).toMatch(/var\(--ease-(enter|emphasis)\)/);
      // A held end state would hold a transform: a fixed submenu inside would place itself against the panel.
      expect(anim, v).toMatch(/\bbackwards\b/);
      expect(anim, v).not.toMatch(/\b(both|forwards)\b/);
    }
  });

  it('a destructive warning is read at full contrast from its first frame: its gravity is the tint\'s colour, never fading or clipping the words', () => {
    const kf = motionCss.match(/@keyframes strata-gravity \{([^}]*\})\s*\}/)?.[1] ?? '';
    expect(kf).toMatch(/background-color: transparent/);
    expect(kf).not.toMatch(/opacity|clip-path|transform/);
  });

  it('an entrance that moves stops when a modal opens inside it, so the modal\'s fixed scrim still fills the window', () => {
    const cancel = (src: string) => {
      const m = src.match(/:is\(([^{]*)\):has\(\[aria-modal="true"\]\) \{ animation: none; \}/);
      return m ? m[1] : '';
    };
    const moving = new Set([...motionCss.matchAll(/@keyframes (strata-[a-z]+) \{[^}]*transform[^}]*\}/g)].map((m) => m[1]));
    expect(moving.size).toBeGreaterThan(4);
    const users = [...motionCss.matchAll(/^(\[data-motion(?:="[a-z-]+")?\]|\[data-motion-stagger\] > \*)(?:[^{,]*)? \{[^}]*animation: (strata-[a-z]+)/gm)]
      .filter((m) => moving.has(m[2])).map((m) => m[1]);
    expect(users.length).toBeGreaterThan(4);
    for (const u of users) expect(cancel(motionCss), u).toContain(u);
    // Planted: the rule losing its popover entry is caught.
    const plant = motionCss.replace('[data-motion="pop"], ', '');
    expect(cancel(plant)).not.toContain('[data-motion="pop"]');
  });

  it('a planted entrance outside the sheet is caught', () => {
    const plant = `data-motion=${'"'}wobble${'"'}`;
    const vals = [...plant.matchAll(/data-motion="([a-z-]+)"/g)].map((m) => m[1]);
    expect(vals).toEqual(['wobble']);
    expect(motionCss.match(/\[data-motion="wobble"\]/)).toBeNull();
  });

  it('exits are one step faster than entrances (the toast, the sheet)', () => {
    expect(toastCss).toMatch(/\.toast-region \.toast \{ animation: toast-in var\(--duration-standard\) var\(--ease-enter\)/);
    expect(toastCss).toMatch(/\.toast-region \.toast-leaving \{[^}]*toast-out var\(--duration-quick\) var\(--ease-exit\)/);
    expect(css).toMatch(/\.sheet-out \{ transition: transform var\(--duration-quick\) var\(--ease-exit\)/);
  });
});

