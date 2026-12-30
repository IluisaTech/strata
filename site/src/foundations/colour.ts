import preset from '@iluisa/strata/tailwind?raw';
import { TOKENS, type TokenName } from '@iluisa/strata/tokens';

/**
 * The Tailwind class for each colour token, read from the package's own preset
 * (`"panel": a('--bg-surface')` under `colors`), so the page shows what an
 * agent writes (`bg-panel`) beside the variable (`--bg-surface`).
 */
function presetNames(src: string): Map<string, string> {
  const out = new Map<string, string>();
  const body = src.slice(src.indexOf('"colors"'));
  const stack: string[] = [];
  for (const line of body.split('\n').slice(1)) {
    const open = /^\s*"([\w-]+)":\s*\{\s*$/.exec(line);
    if (open) { stack.push(open[1]); continue; }
    if (/^\s*\}/.test(line)) { if (!stack.length) break; stack.pop(); continue; }
    const leaf = /^\s*"([\w-]+)":\s*a\('(--[\w-]+)'\)/.exec(line);
    if (leaf) out.set(leaf[2], [...stack, leaf[1]].filter((x) => x !== 'DEFAULT').join('-'));
  }
  return out;
}
const NAMES = presetNames(preset);

/** `bg-panel`, `text-ink-muted`, `border-edge`: the utility the token is mostly used through. */
export function classOf(token: TokenName): string | undefined {
  const name = NAMES.get(token);
  if (!name) return undefined;
  if (/^--border|-border$/.test(token)) return `border-${name}`;
  if (/^--(fg|link)|-fg$|^--accent$/.test(token)) return `text-${name}`;
  return `bg-${name}`;
}

/** A colour with alpha below 1 (`#ececf01f`): drawn over a checker so it does not read as opaque. */
export const hasAlpha = (hex: string) => /^#[0-9a-f]{8}$/i.test(hex) && hex.slice(7).toLowerCase() !== 'ff';

function luminance(hex: string): number | undefined {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return undefined;
  const [r, g, b] = m.slice(1).map((h) => {
    const c = parseInt(h, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two opaque hex colours. */
export function contrast(a: string, b: string): number | undefined {
  const la = luminance(a);
  const lb = luminance(b);
  if (la === undefined || lb === undefined) return undefined;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** What a foreground or line token is drawn on, for its contrast column. Fills and alpha tokens have none. */
export function groundOf(token: TokenName): TokenName | undefined {
  if (/^--fg-console/.test(token)) return '--bg-console';
  if (token === '--accent-fg') return '--accent';
  if (token === '--action-fg') return '--action';
  if (/^--(fg|link)|-fg$|^--accent$|^--action$|^--chart-|^--border-(control|strong)$/.test(token)) return '--bg-surface';
  return undefined;
}

export function contrastOf(token: TokenName, theme: 'light' | 'dark'): number | undefined {
  const ground = groundOf(token);
  return ground ? contrast(TOKENS[theme][token], TOKENS[theme][ground]) : undefined;
}
