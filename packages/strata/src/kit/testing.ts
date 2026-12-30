/**
 * Test helpers, outside the kit's public index: `@iluisa/strata/kit/testing`.
 * The resets go in a test's `afterEach` to clear the module-level state
 * the dialog and toast hosts and `probeOnce` read, so one test's open confirm,
 * toast or probe answer does not leak into the next. The accessibility checks below them run over any
 * rendered screen. Never call any of them from app code. They are not exported by
 * `kit/Dialog` or `kit/Toast`; this is their only entry.
 */
// No import of Dialog or Toast: a store that never loaded has nothing to reset.
import { runTestReset } from './internal/testResets';

/** Drops every queued dialog, settling each as `false`. */
export function __resetDialogsForTests(): void { runTestReset('dialogs'); }

/** No toasts, no host, toast ids from 1. */
export function __resetToastsForTests(): void { runTestReset('toasts'); }

/**
 * Forgets every `probeOnce` answer: the in-memory ones and the "not available"
 * answers kept in `sessionStorage`. `memoryOnly` keeps the stored ones, which is
 * what a page reload sees. Replaces 0.1.0's `resetProbes` from `kit/availability`.
 */
export function __resetProbesForTests(opts: { memoryOnly?: boolean } = {}): void { runTestReset('probes', opts); }

/** What the kit's announcer says now (polite, assertive, or both): a toast or status raised behind an open modal is said there. */
export { announcerText } from './announce';

// ---------------------------------------------------------------------------
// Accessibility checks. The kit is tested with these; run them over your own
// screens so what you compose from it stays as accessible as its parts.
// ---------------------------------------------------------------------------

/** One finding from `axeCheck`, flattened for an `expect(...).toEqual([])`. */
export interface A11yFinding {
  rule: string;
  impact: string;
  help: string;
  /** CSS selectors of the offending nodes. */
  targets: string[];
}

export interface AxeCheckOptions {
  /** Impacts that fail. Default: serious and critical. */
  impacts?: ReadonlyArray<'minor' | 'moderate' | 'serious' | 'critical'>;
  /** Rules to skip, by axe id, each with its reason in your test. */
  disable?: string[];
  /**
   * Rules that need a real layout (colour contrast, target size) are skipped
   * by default, since jsdom draws nothing. Run them in a browser.
   */
  layout?: boolean;
  /**
   * Whether axe reaches into frames. Default true. jsdom has no frame window
   * for axe to post into, so a test over an `AppFrame` passes `false`; the
   * frame element's own rules (`frame-title`) still run.
   */
  iframes?: boolean;
}

/** The WCAG 2.0, 2.1 and 2.2 A/AA rules plus axe's best practices. */
export const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] as const;

const LAYOUT_RULES = ['color-contrast', 'color-contrast-enhanced', 'target-size', 'link-in-text-block'];

const NEEDS_AXE = 'axeCheck needs axe-core, an optional peer dependency of @iluisa/strata: npm i -D axe-core';
const NEEDS_DOM = 'axeCheck needs a DOM: run it in a DOM test environment (Vitest or Jest with jsdom or happy-dom) or in a browser';

/**
 * Runs axe-core over `root` and returns the findings at the failing impacts.
 * `axe-core` is an optional peer: install it as a dev dependency (without it,
 * this throws an error that names the install command). It needs a DOM: a
 * jsdom or happy-dom test environment, or a browser.
 *
 *   expect(await axeCheck(container)).toEqual([]);
 */
export async function axeCheck(root: Element | Document = document, opts: AxeCheckOptions = {}): Promise<A11yFinding[]> {
  if (typeof document === 'undefined') throw new Error(NEEDS_DOM);
  let mod: typeof import('axe-core');
  try {
    mod = await import('axe-core');
  } catch {
    throw new Error(NEEDS_AXE);
  }
  const axe = (mod as unknown as { default?: typeof mod }).default ?? mod;
  const impacts = opts.impacts ?? ['serious', 'critical'];
  const off = [...(opts.disable ?? []), ...(opts.layout ? [] : LAYOUT_RULES)];
  const rules: Record<string, { enabled: boolean }> = {};
  for (const id of off) rules[id] = { enabled: false };
  const results = await axe.run(root as Element, { runOnly: { type: 'tag', values: [...AXE_TAGS] }, rules, iframes: opts.iframes ?? true });
  return results.violations
    .filter((v) => impacts.includes((v.impact ?? 'minor') as 'minor'))
    .map((v) => ({
      rule: v.id,
      impact: v.impact ?? 'minor',
      help: v.help,
      targets: v.nodes.map((n) => n.target.join(' ')),
    }));
}

const FOCUSABLE_SELECTOR = 'a[href], button, input, select, textarea, iframe, summary, [tabindex], [contenteditable="true"]';

function isFocusable(el: Element): boolean {
  if ((el as HTMLButtonElement).disabled) return false;
  if (el.closest('[inert]')) return false;
  const ti = el.getAttribute('tabindex');
  if (ti !== null && Number(ti) < 0) return false;
  if (el instanceof HTMLInputElement && el.type === 'hidden') return false;
  return true;
}

/**
 * Elements that take focus inside an `aria-hidden` subtree: a keyboard user
 * lands on something a screen reader says is not there. A picture of a
 * control is `inert`, not just `aria-hidden`. Returns a short description of
 * each.
 */
export function focusableInsideAriaHidden(root: ParentNode = document): string[] {
  const out: string[] = [];
  for (const hidden of Array.from(root.querySelectorAll('[aria-hidden="true"], [aria-hidden=""]'))) {
    const all = [hidden, ...Array.from(hidden.querySelectorAll(FOCUSABLE_SELECTOR))];
    for (const el of all) {
      if (!el.matches(FOCUSABLE_SELECTOR) || !isFocusable(el)) continue;
      out.push(`<${el.tagName.toLowerCase()}> "${(el.textContent ?? '').trim().slice(0, 40)}"`);
    }
  }
  return out;
}

const NAME_FROM_CONTENT = 'a[href], button, summary, [role="button"], [role="link"], [role="combobox"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [role="treeitem"]';

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

function visibleText(el: Element): string {
  let text = '';
  el.childNodes.forEach((n) => {
    if (n.nodeType === 3) text += n.textContent ?? '';
    else if (n instanceof Element) {
      if (n.getAttribute('aria-hidden') === 'true' || n.classList.contains('sr-only')) return;
      text += ` ${visibleText(n)} `;
    }
  });
  return text;
}

function labelledName(el: Element): string | null {
  const by = el.getAttribute('aria-labelledby');
  if (by) {
    const doc = el.ownerDocument;
    return by.split(/\s+/).map((id) => doc.getElementById(id)?.textContent ?? '').join(' ');
  }
  return el.getAttribute('aria-label');
}

/**
 * Label in Name (WCAG 2.5.3): a control whose name is set by `aria-label` or
 * `aria-labelledby` must contain the words it shows, so a voice user can say
 * what they see. With `{ startsWith: true }` the name must begin with them,
 * which is the kit's own rule. Returns one line per mismatch.
 */
export function labelInNameMismatches(root: ParentNode = document, opts: { startsWith?: boolean } = {}): string[] {
  const out: string[] = [];
  for (const el of Array.from(root.querySelectorAll(NAME_FROM_CONTENT))) {
    const name = labelledName(el);
    if (name === null) continue;
    const shown = norm(visibleText(el));
    if (!shown || !/[a-z0-9]/i.test(shown)) continue;
    const n = norm(name);
    const ok = opts.startsWith ? n.startsWith(shown) : n.includes(shown);
    if (!ok) out.push(`"${shown}" is not in the name "${n}"`);
  }
  return out;
}

/** The WCAG contrast ratio of two `#rrggbb` colours. */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const h = hex.replace('#', '');
    const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
