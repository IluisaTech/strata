/**
 * No bar down the left edge of an item. This reads source
 * text and reports every way of drawing one: a side border, an inset shadow
 * with a sideways offset, a narrow absolute or pseudo-element strip, a hard
 * stopped sideways gradient, an inline style.
 *
 * A 1px neutral side line is not reported: that is a divider between panes or a
 * tree connector. Anything else that is not decoration (a text caret, a diff
 * gutter) goes on the consumer's allow-list with its reason.
 *
 * Utility names are assembled from parts, so a Tailwind content scan of this
 * module does not emit them.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export interface LeftBarHit { path: string; line: number; rule: string; text: string }
export interface LeftBarAllow { path: string; match: string; reason: string }

const SIDE = 'bor' + 'der-' + '[ls]-';
const re = (source: string) => new RegExp(source);

const LINE_RULES: [string, RegExp][] = [
  ['side-border-class', re(`(?<![\\w-])!?${SIDE}(?:2|4|8|\\[\\d*\\.?\\d+(?:px|rem|em)?\\])(?![\\w-])`)],
  ['coloured-side-class', re(`(?<![\\w-])!?${SIDE}(?:primary|accent|success|danger|warning|info|violet|ink|red|amber|yellow|green|blue|orange|edge-strong)`)],
  ['side-border-css', /border-(?:left|inline-start)(?:-width)?\s*:\s*(?:[2-9]|\d{2,}|\d*\.\d+(?:rem|em))(?:px|rem|em)?\b/],
  ['coloured-side-css', /border-(?:left|inline-start)\s*:\s*1px\s+\w+\s+var\(--(?:accent|app-accent|tone-|chart-)/],
  ['side-colour-css', /border-(?:left|inline-start)-color\s*:\s*(?!transparent|inherit)/],
  ['side-border-width', /border-width\s*:\s*0(?:px)?\s+0(?:px)?\s+0(?:px)?\s+(?:[2-9]|\d{2,})px/],
  ['inset-shadow', /inset[\s_]+(?:[2-9]|\d{2,}|0?\.[2-9]\d*rem|0?\.1[2-9]\d*rem)(?:px|rem|em)?[\s_]+0(?:px)?(?![.\d])/],
  ['sideways-gradient', /linear-gradient\(\s*(?:90deg|to right)\s*,[^;]*?\s[2-6]px\s*,\s*transparent\s+(?:[02-6]px|0)/],
  ['inline-style', /(?<![.\w])border(?:Left|InlineStart)(?:Color|Width)?\s*:\s*(?!\s*(?:0\b|['"](?:0|none|1px solid var\(--(?:edge|border))))(?!(?:string|number|boolean)\b)/],
];

const NARROW = '(?:0\\.5|1|1\\.5|\\[[2-6]px\\])';
const POSITIONED_STRIP = re(`(?<![\\w:-])w-${NARROW}(?![\\w.])`);
const PSEUDO_STRIP = re(`(?:before|after):w-${NARROW}(?![\\w.])`);
const AT_THE_LEFT = re('(?<![\\w-])(?:before:|after:)?-?(?:left|start)-(?:0|px|0\\.5|1|\\[-?\\d+px\\])(?![\\w.])');

function stripStrip(line: string): boolean {
  if (PSEUDO_STRIP.test(line)) return AT_THE_LEFT.test(line) || /(?:before|after):inset-y-/.test(line);
  if (!/(?<![\w-])absolute(?![\w-])/.test(line) || !POSITIONED_STRIP.test(line) || !AT_THE_LEFT.test(line)) return false;
  // A dot is as tall as it is wide.
  return !/(?<![\w-])h-(?:0\.5|1|1\.5)(?![\w.])/.test(line);
}

/** A CSS rule that draws a tall, narrow box at the left: `::before` strips and positioned spans. */
function cssStrips(source: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  const rule = /([^{}]+)\{([^{}]*)\}/g;
  for (let m = rule.exec(source); m; m = rule.exec(source)) {
    const selector = m[1].trim().replace(/\s+/g, ' ');
    const body = m[2];
    const px = (prop: string) => {
      const v = new RegExp(`(?<![-\\w])${prop}\\s*:\\s*(\\d*\\.?\\d+)(px|rem|em)`).exec(body);
      return v ? Number(v[1]) * (v[2] === 'px' ? 1 : 16) : null;
    };
    const width = px('width') ?? px('inline-size');
    if (width === null || width < 2 || width > 6) continue;
    const height = px('height');
    const tall = (/(?<![-\w])top\s*:/.test(body) && /(?<![-\w])bottom\s*:/.test(body))
      || /(?<![-\w])inset(?:-block)?\s*:/.test(body) || (height !== null && height >= 12)
      || /height\s*:\s*100%|align-self\s*:\s*stretch/.test(body);
    const left = /(?<![-\w])(?:left|inset-inline-start)\s*:\s*-?[0-4]|(?<![-\w])inset\s*:|align-self\s*:\s*stretch/.test(body);
    if (tall && left) out.push({ line: source.slice(0, m.index + m[1].length).split('\n').length, text: selector });
  }
  return out;
}

export function findLeftBars(source: string, path: string): LeftBarHit[] {
  const css = path.endsWith('.css');
  // Comments keep their newlines. In script files only whole comment lines are dropped, so a glob in a string is safe.
  const text = css ? source.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, '')) : source;
  const hits: LeftBarHit[] = [];
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (!css && /^(?:\/\/|\*|\/\*|\{\/\*)/.test(line)) return;
    const rule = LINE_RULES.find(([name, r]) => (css && name === 'inline-style' ? false : r.test(name === 'inset-shadow' || name === 'sideways-gradient' ? line.replace(/_/g, ' ') : line)))?.[0]
      ?? (stripStrip(line) ? 'narrow-strip' : undefined);
    if (rule) hits.push({ path, line: i + 1, rule, text: line });
  });
  if (css) for (const s of cssStrips(text)) hits.push({ path, line: s.line, rule: 'narrow-strip-css', text: s.text });
  return hits;
}

const SCANNED = /\.(?:ts|tsx|js|jsx|mjs|css|html)$/;
const SKIPPED = /(?:\.(?:test|spec)\.|\.generated\.|\.min\.)/;
const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'build', 'coverage', '__tests__', 'test', 'fixtures']);

/** Every scanned file under `root/<dir>` for each of `dirs` (a file path is taken as it is). */
export function scanLeftBars(root: string, dirs: string[]): LeftBarHit[] {
  const hits: LeftBarHit[] = [];
  const visit = (abs: string) => {
    if (statSync(abs).isDirectory()) {
      for (const name of readdirSync(abs)) if (!name.startsWith('.') && !SKIPPED_DIRS.has(name)) visit(join(abs, name));
    } else if (SCANNED.test(abs) && !SKIPPED.test(abs)) {
      hits.push(...findLeftBars(readFileSync(abs, 'utf8'), relative(root, abs).split('\\').join('/')));
    }
  };
  for (const dir of dirs) visit(join(root, dir));
  return hits;
}

/** New bars (not on the list) and stale list entries (matching nothing). Both should be empty. */
export function judgeLeftBars(hits: LeftBarHit[], allow: LeftBarAllow[]): { unexpected: string[]; stale: string[] } {
  const matches = (h: LeftBarHit, a: LeftBarAllow) => h.path === a.path && h.text.includes(a.match);
  return {
    unexpected: hits.filter((h) => !allow.some((a) => matches(h, a))).map((h) => `${h.path}:${h.line} [${h.rule}] ${h.text.slice(0, 160)}`),
    stale: allow.filter((a) => !hits.some((h) => matches(h, a))).map((a) => `${a.path}: ${a.match}`),
  };
}
