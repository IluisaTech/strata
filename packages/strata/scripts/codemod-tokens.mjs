#!/usr/bin/env node
/**
 * The token codemod: raw palette classes and arbitrary type sizes to roles.
 *
 * A tree built before the tokens has thousands of `text-gray-*` uses and
 * arbitrary `text-[Npx]` literals. None of that is fixable by hand in a diff
 * anybody would read, and almost all of it is mechanical — a grey step means
 * one thing as a foreground and another as a background, and that is
 * decidable from the utility prefix. So this file is the *mapping*, written
 * once and unit-tested, plus a runner over it:
 *
 *   node node_modules/@iluisa/strata/dist/scripts/codemod-tokens.mjs <file|dir>…
 *
 * Three rules it obeys, because the failure mode of a class codemod is silent
 * — a wrong mapping produces valid Tailwind that renders the wrong colour and
 * nothing type-checks it:
 *
 *  1. **A pair is rewritten as a pair.** `text-gray-500 dark:text-gray-400` is
 *     one decision — the light and dark halves of *one* role — and rewriting
 *     the halves independently is how a token ends up meaning two things. The
 *     pair table is consulted first and wins.
 *  2. **It only touches class text.** It rewrites string literals inside a
 *     `className` attribute (including the chunks of a template literal and
 *     the strings inside its `${…}` expressions) and, with `--constants`,
 *     module-level string constants that are unambiguously class lists.
 *     Comments are blanked before anything is read, so a comment that names a
 *     class is neither rewritten nor counted.
 *  3. **It never guesses.** `UNDECIDED` is the set of steps whose role cannot
 *     be read off the class, and each one carries the question a human has to
 *     answer. Every known step has an answer (see `RESOLVED`), so the set is
 *     empty — it stays in the file because the next palette class somebody
 *     invents will land in it rather than in a silent wrong colour.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Light/dark pairs — the *roles*, resolved as a unit.
 *
 * Read as: "this pairing was somebody expressing this role". The left column
 * is what a tree says (the most common pairings); the right is the token
 * that means it in both themes.
 */
export const PAIR_MAP = new Map(Object.entries({
  // Foreground ranks
  'text-gray-900 dark:text-gray-100': 'text-ink',
  'text-gray-900 dark:text-white': 'text-ink',
  'text-gray-800 dark:text-gray-100': 'text-ink',
  'text-gray-800 dark:text-gray-200': 'text-ink',
  'text-gray-700 dark:text-gray-200': 'text-ink',
  'text-gray-700 dark:text-gray-100': 'text-ink',
  'text-gray-700 dark:text-gray-300': 'text-ink-muted',
  'text-gray-600 dark:text-gray-300': 'text-ink-muted',
  'text-gray-600 dark:text-gray-400': 'text-ink-muted',
  'text-gray-500 dark:text-gray-400': 'text-ink-muted',
  'text-gray-500 dark:text-gray-300': 'text-ink-muted',
  'text-tertiary-light dark:text-tertiary-dark': 'text-ink-faint',
  'text-gray-400 dark:text-gray-500': 'text-ink-faint',
  'text-gray-400 dark:text-gray-600': 'text-ink-faint',
  'text-gray-300 dark:text-gray-600': 'text-ink-faint',
  // Surfaces
  'bg-white dark:bg-surface-900': 'bg-panel',
  'bg-white dark:bg-surface-800': 'bg-panel',
  'bg-white dark:bg-surface-950': 'bg-panel',
  'bg-gray-50 dark:bg-surface-800': 'bg-neutral-bg',
  'bg-gray-50 dark:bg-surface-800/50': 'bg-neutral-bg',
  'bg-gray-50 dark:bg-surface-900': 'bg-neutral-bg',
  'bg-gray-100 dark:bg-surface-800': 'bg-neutral-bg',
  'bg-gray-100 dark:bg-surface-700': 'bg-neutral-bg',
  'bg-gray-100 dark:bg-surface-950': 'bg-canvas',
  'bg-gray-50/80 dark:bg-surface-900': 'bg-panel',
  'bg-gray-50/60 dark:bg-surface-900/60': 'bg-canvas',
  // Edges
  'border-gray-200 dark:border-surface-700/70': 'border-edge',
  'border-gray-200 dark:border-surface-700': 'border-edge',
  'border-gray-200 dark:border-surface-800': 'border-edge',
  'border-gray-100 dark:border-surface-800': 'border-edge',
  'border-gray-300 dark:border-surface-600': 'border-edge-strong',
  'ring-gray-200 dark:ring-surface-700': 'ring-edge',
  'ring-gray-200/60 dark:ring-surface-700/60': 'ring-edge',
  'divide-gray-100 dark:divide-surface-800': 'divide-edge',
  'divide-gray-200 dark:divide-surface-700': 'divide-edge',
  // Hover and focus pairs keep their variant prefix
  'hover:bg-gray-50 dark:hover:bg-surface-800/50': 'hover:bg-neutral-bg',
  'hover:bg-gray-50 dark:hover:bg-surface-800': 'hover:bg-neutral-bg',
  'hover:bg-gray-100 dark:hover:bg-surface-800': 'hover:bg-neutral-bg',
  'hover:bg-gray-50/60 dark:hover:bg-surface-800/40': 'hover:bg-neutral-bg',
  'hover:text-gray-900 dark:hover:text-gray-100': 'hover:text-ink',
  'hover:text-gray-900 dark:hover:text-gray-200': 'hover:text-ink',
  'hover:text-gray-700 dark:hover:text-gray-200': 'hover:text-ink',
  'hover:border-gray-300 dark:hover:border-surface-600': 'hover:border-edge-strong',
  'focus:ring-gray-900 dark:focus:ring-gray-100': 'focus:ring-accent',
  // Tone pairs — the five families, wherever they were spelled as a pair.
  'text-emerald-700 dark:text-emerald-400': 'text-success',
  'text-emerald-600 dark:text-emerald-400': 'text-success',
  'text-red-700 dark:text-red-400': 'text-danger',
  'text-red-600 dark:text-red-400': 'text-danger',
  'text-amber-700 dark:text-amber-400': 'text-warning',
  'text-amber-600 dark:text-amber-400': 'text-warning',
  'text-blue-700 dark:text-blue-400': 'text-info',
  'text-blue-600 dark:text-blue-400': 'text-info',
  'text-purple-700 dark:text-purple-400': 'text-info',
}));

/**
 * Single classes, for the sites that never had a dark half at all — which is
 * itself a bug the codemod fixes for free, because a token has both.
 */
export const SINGLE_MAP = new Map(Object.entries({
  // Foregrounds
  'text-gray-900': 'text-ink',
  'text-gray-800': 'text-ink',
  'text-gray-700': 'text-ink-muted',
  'text-gray-600': 'text-ink-muted',
  'text-gray-500': 'text-ink-muted',
  'text-gray-400': 'text-ink-faint',
  'text-gray-300': 'text-ink-faint',
  'text-gray-200': 'text-ink-faint',
  'text-tertiary-light': 'text-ink-faint',
  // `white` and `black` are palette steps with better names. `text-white` is
  // the interesting one: it is correct on a light-mode fill and invisible on
  // the dark-mode value of the same token, because the fill flips and the text
  // does not. `--action-fg` flips with it — and it is also the right
  // foreground on a filled tone, since `--tone-*-fg` is dark in light mode and
  // light in dark mode, exactly out of phase with `--action-fg`.
  'text-white': 'text-action-fg',
  'dark:text-white': 'text-action-fg',
  'hover:text-white': 'hover:text-action-fg',
  'dark:hover:text-white': 'hover:text-action-fg',
  'bg-black': 'bg-action',
  // Surfaces
  'bg-white': 'bg-panel',
  'dark:bg-white': 'bg-panel',
  'hover:bg-white': 'hover:bg-panel',
  'dark:hover:bg-white': 'hover:bg-panel',
  'bg-gray-50': 'bg-neutral-bg',
  'bg-gray-100': 'bg-neutral-bg',
  'bg-gray-200': 'bg-neutral-bg',
  // Edges
  'border-gray-200': 'border-edge',
  'border-gray-100': 'border-edge',
  'border-gray-300': 'border-edge-strong',
  'ring-gray-200': 'ring-edge',
  'ring-gray-100': 'ring-edge',
  'divide-gray-100': 'divide-edge',
  'divide-gray-200': 'divide-edge',
  // The primary fill. `brand` and `primary` are the same eleven hex values
  // under two names; `gray-900` is a commonly hand-rolled primary. All three
  // are the one action fill.
  'bg-brand-600': 'bg-action',
  'bg-brand-700': 'bg-action',
  'bg-primary-600': 'bg-action',
  'bg-primary-700': 'bg-action',
  'bg-blue-600': 'bg-action',
  'bg-gray-900': 'bg-action',
  'bg-gray-800': 'bg-action',
  'hover:bg-brand-700': 'hover:brightness-125',
  'hover:bg-primary-700': 'hover:brightness-125',
  'hover:bg-blue-700': 'hover:brightness-125',
  'hover:bg-gray-800': 'hover:brightness-125',
  'hover:bg-gray-700': 'hover:brightness-125',
  // The accent is identity, not action: links, focus, selection.
  'text-brand-600': 'text-accent',
  'text-brand-700': 'text-accent',
  'text-primary-600': 'text-accent',
  'text-primary-700': 'text-accent',
  'border-brand-600': 'border-accent',
  'border-primary-600': 'border-accent',
  'ring-brand-500': 'ring-accent',
  'bg-brand-50': 'bg-accent-weak',
  'bg-primary-50': 'bg-accent-weak',
  // Tones, single-spelled.
  'text-emerald-500': 'text-success',
  'text-emerald-600': 'text-success',
  'text-emerald-700': 'text-success',
  'bg-emerald-500': 'bg-success',
  'bg-emerald-50': 'bg-success-bg',
  'bg-emerald-100': 'bg-success-bg',
  'text-red-500': 'text-danger',
  'text-red-600': 'text-danger',
  'text-red-700': 'text-danger',
  'bg-red-500': 'bg-danger',
  'bg-red-50': 'bg-danger-bg',
  'bg-red-100': 'bg-danger-bg',
  'border-red-200': 'border-danger-border',
  'text-amber-500': 'text-warning',
  'text-amber-600': 'text-warning',
  'text-amber-700': 'text-warning',
  'bg-amber-500': 'bg-warning',
  'bg-amber-50': 'bg-warning-bg',
  'bg-amber-100': 'bg-warning-bg',
  'text-blue-500': 'text-info',
  'text-blue-600': 'text-info',
  'text-blue-700': 'text-info',
  'bg-blue-500': 'bg-info',
  'bg-blue-50': 'bg-info-bg',
  'bg-blue-100': 'bg-info-bg',
  'text-purple-500': 'text-info',
  'text-purple-600': 'text-info',
  'text-purple-700': 'text-info',
  'bg-purple-500': 'bg-info',
  // Dark-only halves left over after a pair whose light half was spelled
  // differently. Each is the dark end of a role the token already carries.
  'dark:text-gray-100': 'text-ink',
  'dark:text-gray-200': 'text-ink',
  'dark:text-gray-300': 'text-ink-muted',
  'dark:text-gray-400': 'text-ink-muted',
  'dark:text-gray-500': 'text-ink-faint',
  'dark:text-tertiary-dark': 'text-ink-faint',
  'dark:bg-surface-900': 'bg-panel',
  'dark:bg-surface-950': 'bg-canvas',
  'dark:bg-surface-800': 'bg-neutral-bg',
  'dark:border-surface-700': 'border-edge',
  'dark:border-surface-800': 'border-edge',
  'dark:ring-surface-700': 'ring-edge',
  'dark:divide-surface-800': 'divide-edge',
}));

/**
 * Steps whose role cannot be read off the class, with the question a human
 * has to answer.
 *
 * Empty: every known step is answered in `RESOLVED`. The map stays because it
 * is the mechanism: a palette class with no entry in
 * either table is reported rather than silently left, so the next one somebody
 * invents is visible the first time the codemod runs.
 */
export const UNDECIDED = new Map(Object.entries({}));

/**
 * The steps that once had no rule, and the answer given each of them.
 *
 * Recorded rather than just applied, because "the codemod decided it" is not
 * a reason and these are the sites where a wrong answer is invisible.
 */
export const RESOLVED = Object.freeze({
  'text-gray-400': 'text-ink-faint — 396 sites. The question was "meta text or a decorative glyph?". '
    + 'It turns out not to matter: the kit has three foreground ranks and an icon takes the same rank '
    + 'as the text it sits beside, so both readings land on the same token.',
  'text-gray-300': 'text-ink-faint — 59 sites. Same answer, same reason. A disabled label and a '
    + 'decorative glyph are both the third rank.',
  'bg-gray-200': 'bg-neutral-bg — 75 sites incl. hover. The three readings were divider, disabled '
    + 'fill and skeleton. A divider drawn as a block is a bug in its own right and is left visible by '
    + 'this mapping (it becomes a 1px tinted block rather than a hairline); the other two are the '
    + 'neutral tint.',
  'bg-gray-900': 'bg-action — the primary fill, not a dark surface. Every site in the tree was a '
    + 'button; the dark surfaces were all spelled `dark:bg-surface-*`.',
});

/** Arbitrary type sizes → the five named steps, by nearest role. */
export const TYPE_MAP = new Map(Object.entries({
  'text-[8px]': 'text-xs', 'text-[9px]': 'text-xs', 'text-[9.5px]': 'text-xs',
  'text-[10px]': 'text-xs', 'text-[10.5px]': 'text-xs', 'text-[11px]': 'text-xs',
  'text-[11.5px]': 'text-xs', 'text-[12px]': 'text-xs', 'text-[12.5px]': 'text-sm',
  'text-[13px]': 'text-sm', 'text-[13.5px]': 'text-sm', 'text-[14px]': 'text-sm',
  'text-[15px]': 'text-base', 'text-[16px]': 'text-base', 'text-[17px]': 'text-lg',
  'text-[18px]': 'text-lg', 'text-[20px]': 'text-xl', 'text-[22px]': 'text-2xl',
  'text-[24px]': 'text-2xl', 'text-[40px]': 'text-3xl',
}));

/** Decorations the codemod drops wherever they appear. */
export const DROP = [
  /\buppercase\b/g,
  /\btracking-\[0?\.\d+em\]/g,
  /\btracking-wide(?:r|st)?\b/g,
];

/**
 * The rule that resolves everything the two tables above do not name.
 *
 * Enumerating every spelling does not converge: the tree carries the same six
 * families behind eleven variant prefixes and an opacity suffix
 * (`dark:hover:bg-surface-700/50`), which is thousands of distinct strings for
 * a few dozen decisions. So a class is decomposed into
 * `variants + utility + family + step + opacity` and resolved by **role**, and
 * the tables stay for the cases where the rule would be wrong.
 *
 * Two things the rule does that are not obvious:
 *
 *  - **`dark:` is dropped.** A token is both themes, so `dark:bg-surface-700`
 *    becomes `bg-neutral-bg` — and if the light half of the same pair already
 *    resolved to that token, the dedupe pass removes the duplicate. Keeping
 *    the `dark:` would leave the light theme with no value at all.
 *  - **An opacity suffix is dropped.** `/50` on a themed token is how one
 *    theme ends up with a different effective tone than the other; the tint is
 *    the token's job (`--accent-weak`, `--tone-*-bg`).
 */
const FAMILY_ROLE = {
  gray: {
    text: { 950: 'ink', 900: 'ink', 800: 'ink', 700: 'ink-muted', 600: 'ink-muted', 500: 'ink-muted', 400: 'ink-faint', 300: 'ink-faint', 200: 'ink-faint', 100: 'action-fg', 50: 'action-fg' },
    bg: { 950: 'action', 900: 'action', 800: 'action', 700: 'neutral-border', 600: 'neutral-border', 500: 'neutral-border', 400: 'neutral-border', 300: 'neutral-border', 200: 'neutral-bg', 100: 'neutral-bg', 50: 'neutral-bg' },
    border: { 950: 'action', 900: 'action', 800: 'edge-strong', 700: 'edge-strong', 600: 'edge-strong', 500: 'edge-strong', 400: 'edge-strong', 300: 'edge-strong', 200: 'edge', 100: 'edge', 50: 'edge' },
    ring: { 950: 'accent', 900: 'accent', 700: 'edge-strong', 400: 'edge-strong', 300: 'edge-strong', 200: 'edge', 100: 'edge' },
    divide: { 700: 'edge-strong', 300: 'edge-strong', 200: 'edge', 100: 'edge', 50: 'edge' },
    outline: { 900: 'accent', 300: 'edge-strong', 200: 'edge' },
    decoration: { 400: 'edge-strong', 300: 'edge', 200: 'edge' },
    'ring-offset': { 100: 'panel', 50: 'panel' },
    // A native control's own accent (`accent-color`): the checkbox/radio tick.
    accent: { 950: 'action', 900: 'action', 100: 'action' },
    from: { 200: 'neutral-bg', 100: 'neutral-bg', 50: 'neutral-bg' },
    to: { 300: 'neutral-border', 200: 'neutral-bg', 100: 'neutral-bg' },
    via: { 200: 'neutral-bg', 100: 'neutral-bg' },
    placeholder: { 500: 'ink-faint', 400: 'ink-faint', 300: 'ink-faint' },
  },
  // The dark palette. Every one of these arrives behind `dark:`, and the token
  // it resolves to answers both themes, so the prefix goes with it.
  surface: {
    bg: { 950: 'canvas', 900: 'panel', 800: 'neutral-bg', 700: 'neutral-bg', 600: 'neutral-bg', 500: 'neutral-border', 400: 'neutral-border' },
    text: { 100: 'ink', 200: 'ink', 300: 'ink-muted', 400: 'ink-faint', 500: 'ink-faint', 600: 'ink-faint' },
    border: { 900: 'edge', 800: 'edge', 700: 'edge', 600: 'edge', 500: 'edge-strong', 400: 'edge-strong' },
    ring: { 800: 'edge', 700: 'edge', 600: 'edge', 500: 'edge-strong' },
    divide: { 800: 'edge', 700: 'edge', 600: 'edge' },
    decoration: { 700: 'edge', 600: 'edge', 500: 'edge-strong' },
    'ring-offset': { 950: 'canvas', 900: 'panel', 800: 'panel', 700: 'panel' },
    from: { 800: 'neutral-bg', 700: 'neutral-bg' },
    to: { 800: 'neutral-bg', 700: 'neutral-bg' },
    via: { 800: 'neutral-bg', 700: 'neutral-bg' },
    placeholder: { 500: 'ink-faint', 400: 'ink-faint' },
  },
  // `brand` and `primary` are the same eleven hex values under two names.
  // A fill is the action; a foreground, a border or a ring is the accent.
  brand: {
    bg: { 950: 'accent-weak', 900: 'accent-weak', 800: 'action', 700: 'action', 600: 'action', 500: 'action', 400: 'accent-weak', 300: 'accent-weak', 200: 'accent-weak', 100: 'accent-weak', 50: 'accent-weak' },
    text: { 900: 'accent', 800: 'accent', 700: 'accent', 600: 'accent', 500: 'accent', 400: 'accent', 300: 'accent', 200: 'accent', 100: 'accent' },
    border: { 900: 'accent', 800: 'accent', 700: 'accent', 600: 'accent', 500: 'accent', 400: 'accent', 300: 'accent', 200: 'accent' },
    ring: { 900: 'accent', 700: 'accent', 600: 'accent', 500: 'accent', 400: 'accent', 300: 'accent', 200: 'accent' },
    divide: { 500: 'accent', 200: 'accent' },
    outline: { 500: 'accent' },
    from: { 500: 'accent', 600: 'accent' },
    to: { 500: 'accent', 600: 'accent' },
    via: { 500: 'accent', 600: 'accent' },
    fill: { 500: 'accent', 600: 'accent' },
    stroke: { 500: 'accent', 600: 'accent' },
    accent: { 600: 'action', 500: 'action' },
    placeholder: { 400: 'ink-faint' },
  },
  tertiary: {
    text: { light: 'ink-faint', dark: 'ink-faint' },
    bg: { light: 'neutral-bg', dark: 'neutral-bg' },
    border: { light: 'edge', dark: 'edge' },
  },
};
FAMILY_ROLE.primary = FAMILY_ROLE.brand;

/**
 * The five tone families.
 *
 * A tree often expresses status in seven hues with no rule — `emerald` and
 * `green` for the same state, `purple` as an "accent" tone, `blue` doubling as
 * a primary fill. Each hue folds into the tone that names the *meaning*, and
 * the tone tokens are theme-aware, which fixes a defect the hues have:
 * `bg-red-600 text-white` stays red in dark mode while everything around it
 * inverts. `--tone-danger-fg` flips and `--action-fg` flips with it, so a
 * filled destructive button reads in both themes (5.90:1 light, 8.1:1 dark).
 */
const TONE_FAMILIES = {
  emerald: 'success', green: 'success', teal: 'success', lime: 'success',
  amber: 'warning', yellow: 'warning', orange: 'warning',
  red: 'danger', rose: 'danger',
  blue: 'info', sky: 'info', indigo: 'info', cyan: 'info',
  purple: 'info', violet: 'info', fuchsia: 'info', pink: 'info',
  slate: 'neutral', zinc: 'neutral', stone: 'neutral',
};
for (const [family, tone] of Object.entries(TONE_FAMILIES)) {
  FAMILY_ROLE[family] = {
    text: { 950: tone, 900: tone, 800: tone, 700: tone, 600: tone, 500: tone, 400: tone, 300: tone, 200: tone, 100: tone, 50: tone },
    bg: {
      950: `${tone}-bg`, 900: `${tone}-bg`, 800: `${tone}-bg`, 700: tone, 600: tone, 500: tone, 400: tone,
      300: `${tone}-border`, 200: `${tone}-bg`, 100: `${tone}-bg`, 50: `${tone}-bg`,
    },
    border: {
      950: `${tone}-border`, 900: `${tone}-border`, 800: `${tone}-border`,
      700: `${tone}-border`, 600: `${tone}-border`, 500: tone, 400: tone,
      300: `${tone}-border`, 200: `${tone}-border`, 100: `${tone}-border`, 50: `${tone}-border`,
    },
    ring: {
      950: `${tone}-border`, 900: `${tone}-border`, 800: `${tone}-border`, 700: `${tone}-border`,
      600: tone, 500: tone, 400: `${tone}-border`, 300: `${tone}-border`, 200: `${tone}-border`, 100: `${tone}-border`,
    },
    divide: { 300: `${tone}-border`, 200: `${tone}-border`, 100: `${tone}-border` },
    fill: { 600: tone, 500: tone, 400: tone },
    stroke: { 600: tone, 500: tone, 400: tone },
    from: { 600: tone, 500: tone, 100: `${tone}-bg`, 50: `${tone}-bg` },
    to: { 600: tone, 500: tone, 100: `${tone}-bg`, 50: `${tone}-bg` },
    via: { 600: tone, 500: tone },
    decoration: { 500: tone, 400: tone },
    accent: { 600: tone, 500: tone },
    outline: { 500: tone, 400: tone },
    placeholder: { 400: `${tone}` },
  };
}

const CLASS_RE = new RegExp(
  '^((?:[a-z-]+:)*)'
  + '(text|bg|border|border-[xytrbl]|ring|ring-offset|divide|divide-[xy]|from|to|via|outline|decoration|placeholder|caret|accent|fill|stroke)'
  + `-(gray|brand|primary|surface|tertiary|${Object.keys(TONE_FAMILIES).join('|')})`
  + '-([0-9]{2,3}|light|dark)'
  + '(?:\\/[0-9]{1,3})?$',
);

/** Legacy Tailwind-v2 spelling: `placeholder-gray-400` rather than `placeholder:text-…`. */
const LEGACY_PLACEHOLDER_RE = /^((?:[a-z-]+:)*)placeholder-(gray|surface|brand|primary)-([0-9]{2,3})$/;

/**
 * Resolve one palette class to a token, or `null` if the rule has nothing to
 * say — in which case the runner reports it rather than leaving it silently.
 */
export function resolveClass(cls) {
  const legacy = cls.match(LEGACY_PLACEHOLDER_RE);
  if (legacy) {
    const variants = legacy[1].split(':').filter((v) => v && v !== 'dark');
    return [...variants, 'placeholder:text-ink-faint'].join(':').replace(/:placeholder/, ':placeholder');
  }
  const m = cls.match(CLASS_RE);
  if (!m) return null;
  const [, rawVariants, utility, family, step] = m;
  // `border-l-primary-500` is a border. The directional and axis forms take
  // the same role table as their base utility; only the class they rebuild
  // keeps the direction.
  const base = utility.replace(/-(?:[xytrbl])$/, '');
  const role = FAMILY_ROLE[family]?.[base]?.[step];
  if (!role) return null;
  // `dark:` goes with the palette it named; every other variant survives.
  const variants = rawVariants.split(':').filter((v) => v && v !== 'dark');
  const util = utility === 'placeholder' ? 'placeholder:text' : utility;
  return [...variants, `${util}-${role}`].join(':');
}

// ---------------------------------------------------------------------------
// Rewriting
// ---------------------------------------------------------------------------

const VARIANT = '(?:dark|hover|focus|focus-visible|active|disabled|group-hover|peer-checked|md|lg|sm|xl)';
/**
 * Every palette class the guard counts.
 *
 * Five families (`gray`, `brand`, `primary`, `surface`, `tertiary`), and the
 * seven status hues too, because "status in seven
 * hues with no rule" is the same defect wearing a different colour and the
 * codemod already knows what each one means.
 */
const PALETTE_RE = new RegExp(
  `\\b(?:${VARIANT}:)*(?:text|bg|border|border-[xytrbl]|ring|ring-offset|divide|divide-[xy]|from|to|via|shadow|outline|decoration|placeholder|caret|accent|fill|stroke)`
  + `-(?:gray|brand|primary|surface|tertiary|${Object.keys(TONE_FAMILIES).join('|')})`
  + '-(?:[0-9]{2,3}|light|dark)(?:\\/\\d{1,3})?\\b',
  'g',
);
const ARBITRARY_TYPE_RE = /\btext-\[[0-9.]+px\]/g;

/**
 * Blank comments, keeping line structure.
 *
 * Without this the codemod rewrites its own documentation and the guard counts
 * it — every `// `text-gray-400` becomes …` line would be a violation of the
 * rule it explains.
 */
export function blankComments(src) {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      const seg = src.slice(i, end < 0 ? src.length : end + 2);
      out += seg.replace(/[^\n]/g, ' ');
      i += seg.length;
      continue;
    }
    if (c === '/' && src[i + 1] === '/') {
      let end = src.indexOf('\n', i);
      if (end < 0) end = src.length;
      out += ' '.repeat(end - i);
      i = end;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const q = c;
      let j = i + 1;
      while (j < src.length) {
        if (src[j] === '\\') { j += 2; continue; }
        if (src[j] === q) break;
        j += 1;
      }
      out += src.slice(i, Math.min(j + 1, src.length));
      i = j + 1;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/**
 * Rewrite one whitespace-separated class list.
 *
 * Returns the new string plus anything it could not decide, so a run reports
 * "3 502 rewritten, 96 left for a human" rather than "done".
 */
export function mapClassName(value) {
  let out = value;
  const undecided = [];

  // (1) Pairs first — a pair is one decision.
  for (const [from, to] of PAIR_MAP) {
    if (out.includes(from)) out = out.split(from).join(to);
  }

  // (2) Then the remaining single classes, token by token so `text-gray-50`
  //     can never be matched inside `text-gray-500`. Each result remembers
  //     whether it came from a `dark:` class, which step (4) needs.
  const mapped = out.split(/(\s+)/).map((tok) => {
    if (!tok.trim()) return { text: tok, gap: true };
    const fromDark = /(^|:)dark:/.test(tok);
    if (SINGLE_MAP.has(tok)) return { text: SINGLE_MAP.get(tok), fromDark };
    if (TYPE_MAP.has(tok)) return { text: TYPE_MAP.get(tok), fromDark: false };
    const resolved = resolveClass(tok);
    if (resolved) return { text: resolved, fromDark };
    PALETTE_RE.lastIndex = 0;
    if (PALETTE_RE.test(tok)) undecided.push(tok);
    PALETTE_RE.lastIndex = 0;
    return { text: tok, fromDark: false };
  });

  /**
   * A light/dark pair that was not written as one.
   *
   * `bg-gray-900 hover:bg-gray-800 dark:bg-gray-100 dark:hover:bg-white` is
   * a typical primary button's fill: a pair whose halves are four classes apart, so
   * `PAIR_MAP` never sees it. Resolved independently, the dark half becomes a
   * *light* class (`dark:` is dropped, because a token is both themes) and
   * lands **after** the light half, so it wins the cascade — which is how a
   * white-on-white primary button gets shipped, and nothing in a diff shows it.
   *
   * So: once a utility has a token that did not come from a `dark:` class,
   * every `dark:`-derived token for the same utility and variant is dropped.
   * It carries no information the token does not already have.
   */
  const utilityKey = (cls) => {
    const parts = cls.split(':');
    const last = parts.pop();
    const variants = parts.filter((v) => v !== 'dark').join(':');
    // `hover:brightness-125` *is* the hover treatment of the fill, so it
    // claims `bg` — otherwise `bg-gray-900 hover:bg-gray-800 dark:hover:bg-white`
    // keeps its dark half and paints the primary button white on hover.
    const util = last.split('-')[0];
    return `${variants}|${util === 'brightness' ? 'bg' : util}`;
  };
  const claimed = new Set(
    mapped.filter((m) => !m.gap && !m.fromDark).map((m) => utilityKey(m.text)),
  );
  out = mapped
    .filter((m) => m.gap || !m.fromDark || !claimed.has(utilityKey(m.text)))
    .map((m) => m.text)
    .join('');

  // (3) Decorations the cut retires.
  for (const re of DROP) out = out.replace(re, '');

  // (4) A `dark:` variant of a class that now resolves from a token is dead
  //     weight, and a duplicate token is noise.
  out = out.replace(
    /\bdark:(text-ink(?:-muted|-faint)?|bg-panel|bg-canvas|bg-raised|bg-neutral-bg|border-edge(?:-strong)?|ring-edge|divide-edge|text-(?:success|warning|danger|info))\b/g,
    '',
  );
  const seen = new Set();
  const plain = new Set(out.split(/\s+/).filter((t) => t && !t.includes(':')));
  out = out
    .split(/\s+/)
    .filter((t) => {
      if (!t) return false;
      // `bg-red-600 hover:bg-red-700` both fold onto `bg-danger`; keeping the
      // hover half leaves a hover state that changes nothing. A tone has one
      // value, so a hover *on* it is a brightness change or it is noise.
      // This runs before the shape guard below, because every token it is
      // about carries a `:`.
      const bare = t.replace(/^(?:hover|focus|focus-visible|active):/, '');
      if (bare !== t && plain.has(bare)) return false;
      if (!/^[a-z-]+(?:-[a-z0-9-]+)*$/.test(t)) return true;
      if (seen.has(t)) return false;
      seen.add(t);
      return true;
    })
    .join(' ');

  return { value: out.trim(), undecided };
}

/**
 * Does this string look like a Tailwind class list rather than prose?
 *
 * Used for `--constants` (module-level class constants such as
 * `const CONTROL = 'w-full rounded-md …'`, and record literals such as
 * `TONE_DOT = { ok: 'bg-green-500' }`). The test is deliberately strict: every
 * whitespace-separated token has to look like a utility, and there has to be a
 * palette class or an arbitrary size in there to be worth touching.
 */
export function looksLikeClassList(text) {
  const toks = text.trim().split(/\s+/).filter(Boolean);
  if (toks.length === 0) return false;
  const utility = /^(?:[a-z][a-z0-9]*:)*-?[a-z][a-z0-9]*(?:-[a-z0-9.[\]()#%/,_-]+)*$/;
  if (!toks.every((t) => utility.test(t))) return false;
  // Every lowercase word passes the shape test, so a sentence made of
  // lowercase words would too — and "text-gray-500 is not a sentence" is a
  // string this codemod must not touch. A class list is mostly *compound*
  // tokens; English mostly is not. Half is a wide margin in both directions:
  // a one-class recipe such as `bg-emerald-500` scores 1 of 1, and prose
  // with a class name in it typically sits under 0.2.
  const compound = toks.filter((t) => /[-:[\]/]/.test(t)).length;
  if (compound / toks.length < 0.5) return false;
  PALETTE_RE.lastIndex = 0;
  ARBITRARY_TYPE_RE.lastIndex = 0;
  return PALETTE_RE.test(text) || ARBITRARY_TYPE_RE.test(text);
}

/**
 * Rewrite every string literal inside a region of source.
 *
 * A `className` is not always a quoted attribute: the tree spells it as
 * `className="…"`, `className={\`… ${cond ? 'a' : 'b'} …\`}` and
 * `className={clsx('a', cond && 'b')}`. A regex over `className="…"` sees the
 * first form only, and misses most of a tree's raw tokens. This walks the balanced
 * attribute region and rewrites **every** string literal and every raw chunk
 * of a template literal inside it.
 */
function rewriteLiteralsIn(region, stats) {
  let out = '';
  let i = 0;
  while (i < region.length) {
    const c = region[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < region.length && region[j] !== c) {
        if (region[j] === '\\') j += 1;
        j += 1;
      }
      const body = region.slice(i + 1, j);
      const r = mapClassName(body);
      stats.undecided.push(...r.undecided);
      if (r.value !== body) stats.changed += 1;
      out += c + r.value + c;
      i = j + 1;
      continue;
    }
    if (c === '`') {
      let j = i + 1;
      out += '`';
      while (j < region.length && region[j] !== '`') {
        if (region[j] === '\\') { out += region.slice(j, j + 2); j += 2; continue; }
        if (region[j] === '$' && region[j + 1] === '{') {
          // Recurse into the expression: its strings are class text too.
          let depth = 1;
          let k = j + 2;
          while (k < region.length && depth > 0) {
            if (region[k] === '{') depth += 1;
            else if (region[k] === '}') depth -= 1;
            else if (region[k] === '"' || region[k] === "'" || region[k] === '`') {
              const q = region[k];
              k += 1;
              while (k < region.length && region[k] !== q) { if (region[k] === '\\') k += 1; k += 1; }
            }
            k += 1;
          }
          out += '${' + rewriteLiteralsIn(region.slice(j + 2, k - 1), stats) + '}';
          j = k;
          continue;
        }
        // A raw chunk of the template is class text.
        let k = j;
        while (k < region.length && region[k] !== '`' && !(region[k] === '$' && region[k + 1] === '{')) {
          if (region[k] === '\\') k += 1;
          k += 1;
        }
        const chunk = region.slice(j, k);
        const lead = chunk.match(/^\s*/)[0];
        const trail = chunk.match(/\s*$/)[0];
        const body = chunk.slice(lead.length, chunk.length - trail.length);
        const r = mapClassName(body);
        stats.undecided.push(...r.undecided);
        if (r.value !== body) stats.changed += 1;
        out += lead + r.value + trail;
        j = k;
      }
      out += '`';
      i = j + 1;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/** The balanced `{…}` or `"…"` that follows `className=`. */
function attributeRegion(src, start) {
  let i = start;
  while (i < src.length && /\s/.test(src[i])) i += 1;
  if (src[i] === '"' || src[i] === "'") {
    const q = src[i];
    let j = i + 1;
    while (j < src.length && src[j] !== q) { if (src[j] === '\\') j += 1; j += 1; }
    return [i, j + 1];
  }
  if (src[i] !== '{') return null;
  let depth = 0;
  let j = i;
  while (j < src.length) {
    const c = src[j];
    if (c === '{') depth += 1;
    else if (c === '}') { depth -= 1; if (depth === 0) return [i + 1, j]; }
    else if (c === '"' || c === "'" || c === '`') {
      const q = c;
      j += 1;
      while (j < src.length && src[j] !== q) {
        if (src[j] === '\\') j += 1;
        else if (q === '`' && src[j] === '$' && src[j + 1] === '{') {
          let d = 1; j += 2;
          while (j < src.length && d > 0) { if (src[j] === '{') d += 1; if (src[j] === '}') d -= 1; j += 1; }
          continue;
        }
        j += 1;
      }
    }
    j += 1;
  }
  return null;
}

/** Rewrite a whole source file. */
export function mapSource(src, opts = {}) {
  const stats = { changed: 0, undecided: [] };
  const blanked = blankComments(src);
  const spans = [];

  // `className` attributes and `class=` in raw HTML strings.
  const attrRe = /\bclass(?:Name)?\s*=/g;
  let m;
  while ((m = attrRe.exec(blanked))) {
    const region = attributeRegion(blanked, m.index + m[0].length);
    if (region) spans.push(region);
  }

  // Class constants: `const X = '…'` / `X: '…'` whose value is a class list.
  if (opts.constants !== false) {
    const strRe = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
    let s;
    while ((s = strRe.exec(blanked))) {
      const [from, to] = [s.index, s.index + s[0].length];
      if (spans.some(([a, b]) => from >= a - 1 && to <= b + 1)) continue;
      if (looksLikeClassList(s[2])) spans.push([from, to]);
    }
  }

  spans.sort((a, b) => a[0] - b[0]);
  let out = '';
  let cursor = 0;
  for (const [a, b] of spans) {
    if (a < cursor) continue;
    out += src.slice(cursor, a);
    out += rewriteLiteralsIn(src.slice(a, b), stats);
    cursor = b;
  }
  out += src.slice(cursor);
  return { out, changed: stats.changed, undecided: stats.undecided };
}

/**
 * Every raw palette class and arbitrary type size in a source string.
 *
 * Comments are blanked first: a comment explaining the migration is not a
 * violation of it.
 */
export function scanRawTokens(src) {
  const body = blankComments(src);
  PALETTE_RE.lastIndex = 0;
  ARBITRARY_TYPE_RE.lastIndex = 0;
  return {
    palette: body.match(PALETTE_RE) ?? [],
    type: body.match(ARBITRARY_TYPE_RE) ?? [],
  };
}

export function sources(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) sources(p, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

// --- runner ----------------------------------------------------------------
/**
 * The command line (`node scripts/codemod-tokens.mjs [--write] [files…]`), run
 * against `root` (the consumer's root, default the working directory). Exported so a consumer's own script can delegate to it.
 */
export function runCli(argv = process.argv.slice(2), root = process.cwd()) {
  const write = argv.includes('--write');
  const constants = !argv.includes('--no-constants');
  const paths = argv.filter((a) => !a.startsWith('--'));
  const files = paths.length
    ? paths.map((p) => join(root, p))
    : sources(join(root, 'src'));
  let touched = 0;
  let rewritten = 0;
  const undecided = new Map();
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const r = mapSource(src, { constants });
    if (r.changed) { touched += 1; rewritten += r.changed; if (write) writeFileSync(f, r.out); }
    for (const u of r.undecided) undecided.set(u, (undecided.get(u) ?? 0) + 1);
  }
  console.log(`${write ? 'rewrote' : 'would rewrite'} ${rewritten} class strings across ${touched} files`);
  if (undecided.size) {
    console.log('\nNo mapping — decide these, then add them to the table:');
    for (const [k, n] of [...undecided].sort((a, b) => b[1] - a[1])) {
      console.log(`  ${String(n).padStart(5)}  ${k}${UNDECIDED.has(k) ? `  — ${UNDECIDED.get(k)}` : ''}`);
    }
  }
  if (!write) console.log('\nDry run. Pass --write to apply.');
  void relative; void dirname; void fileURLToPath;
}

const isMain = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (isMain) runCli();
