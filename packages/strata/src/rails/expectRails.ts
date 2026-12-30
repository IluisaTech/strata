/**
 * Strata rails, rendered half: what a rendered component must never show.
 *
 * `expectRails(container)` after rendering a component in a jsdom test. It
 * fails on shapes that pass unit tests and still read as broken: a nested
 * `<form>`, raw IDs shown as names, "Unnamed" / "undefined" / "NaN" text, a
 * disabled button with no reason, a row with more than three buttons, and an
 * enabled button sitting next to "unavailable on this server".
 *
 * jsdom has no layout, so "visible" here means: not inside `[hidden]`,
 * `[aria-hidden="true"]`, `.sr-only`, a bare `hidden` class, or an inline
 * `display:none` / `visibility:hidden`. Stacking, truncation, overflow and
 * double frames need a real browser: `assertRails` (`@iluisa/strata/rails`).
 *
 * Opt-outs are per call and narrow: `allowIds` for an ID that is the point of
 * the element (a commit sha, a copyable resource id) — or mark that element
 * `data-rails-allow-id` — and `allowText` for a banned word that is content
 * (a JSON viewer showing `null`).
 */

export const ID_PATTERNS: { name: string; re: RegExp }[] = [
  { name: 'UUID', re: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i },
  { name: 'user id', re: /\busr-[a-z0-9][a-z0-9-]{3,}/i },
  { name: 'resource id', re: /\bri\.[a-z]+\.[\w.-]*/ },
  // At least one digit, so a slug like "org-settings" is not an id.
  { name: 'org id', re: /\borg-(?=[a-z0-9]*\d)[a-z0-9]{6,}\b/ },
];

export const BANNED_TEXT: { name: string; re: RegExp }[] = [
  { name: 'Unnamed', re: /\bUnnamed\b/ },
  { name: 'undefined', re: /\bundefined\b/ },
  { name: 'null', re: /\bnull\b/ },
  { name: 'NaN', re: /\bNaN\b/ },
  { name: '[object Object]', re: /\[object Object\]/ },
];

export const UNAVAILABLE = /unavailable on this server|not available on this server/i;
export const MAX_ROW_ACTIONS = 3;

export interface RailsOptions {
  /** IDs (exact string or pattern) that are intentionally shown. */
  allowIds?: (string | RegExp)[];
  /** Banned words that are content here (e.g. 'null' in a JSON preview). */
  allowText?: string[];
  /** Skip whole checks: 'forms' | 'ids' | 'text' | 'disabled' | 'rows' | 'unavailable'. */
  skip?: RailsCheck[];
}

export type RailsCheck = 'forms' | 'ids' | 'text' | 'disabled' | 'rows' | 'unavailable';

const BUTTONS = 'button, [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]';
/** A row: explicit or implicit (`li`, `tr`) row/listitem role, or the kit's `data-row`. */
export const ROWS = '[role="row"], [role="listitem"], li, tr, [data-row]';

/** Hidden to a sighted user in jsdom terms (see the file comment). */
export function isHidden(el: Element | null, stopAt?: Element): boolean {
  for (let n: Element | null = el; n && n !== stopAt?.parentElement; n = n.parentElement) {
    if (n.hasAttribute('hidden') || n.getAttribute('aria-hidden') === 'true') return true;
    const cls = n.classList;
    if (cls.contains('sr-only')) return true;
    if (cls.contains('hidden') && ![...cls].some((c) => /:(flex|block|inline|grid|table|contents)/.test(c))) return true;
    const style = (n as HTMLElement).style;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return true;
    if (n.tagName === 'TEMPLATE' || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return true;
  }
  return false;
}

function label(el: Element): string {
  const own = el.getAttribute('aria-label') || (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  return `<${el.tagName.toLowerCase()}${el.getAttribute('role') ? ` role=${el.getAttribute('role')}` : ''}> "${own.slice(0, 60)}"`;
}

function visibleTextNodes(root: HTMLElement): Text[] {
  const out: Text[] = [];
  const walker = root.ownerDocument.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n as Text;
    if (t.data.trim() && !isHidden(t.parentElement, root)) out.push(t);
  }
  return out;
}

function isDisabled(el: Element): boolean {
  return (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true';
}

/** Does a disabled control say why? title, aria-describedby with text, or the kit's reason output. */
export function hasReason(el: Element): boolean {
  if (el.getAttribute('aria-busy') === 'true') return true; // busy says it itself
  if ((el.getAttribute('title') ?? '').trim()) return true;
  const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
  const doc = el.ownerDocument;
  if (ids.some((id) => (doc.getElementById(id)?.textContent ?? '').trim())) return true;
  // The kit's Button reason (`data-button-reason`) / MenuItem reason (`data-menu-reason`).
  if (el.querySelector('[data-menu-reason]')) return true;
  const wrap = el.closest('[data-button-reason-wrap]');
  if (wrap && (wrap.querySelector('[data-button-reason]')?.textContent ?? '').trim()) return true;
  return false;
}

/** Every rails violation in `root`, as readable lines. Empty means clean. */
export function railsViolations(root: HTMLElement, opts: RailsOptions = {}): string[] {
  const skip = new Set(opts.skip ?? []);
  const out: string[] = [];

  if (!skip.has('forms')) {
    for (const f of root.querySelectorAll('form form')) {
      out.push(`nested <form>: ${label(f)} inside ${label(f.parentElement!.closest('form')!)} — a nested form submits the outer one natively`);
    }
    if (root.closest('form') && root.querySelector('form')) out.push('nested <form>: the container itself is inside a form');
  }

  const texts = (!skip.has('ids') || !skip.has('text')) ? visibleTextNodes(root) : [];
  if (!skip.has('ids')) {
    const allowed = (s: string) => (opts.allowIds ?? []).some((a) => (typeof a === 'string' ? a === s : a.test(s)));
    for (const t of texts) {
      if (t.parentElement?.closest('[data-rails-allow-id]')) continue;
      for (const { name, re } of ID_PATTERNS) {
        const m = t.data.match(re);
        if (m && !allowed(m[0])) out.push(`raw ${name} shown as text: "${m[0]}" in "${t.data.trim().slice(0, 80)}" — show the name; an intentional id gets data-rails-allow-id`);
      }
    }
  }
  if (!skip.has('text')) {
    for (const t of texts) {
      for (const { name, re } of BANNED_TEXT) {
        if (re.test(t.data) && !(opts.allowText ?? []).includes(name)) out.push(`banned text "${name}" in "${t.data.trim().slice(0, 80)}"`);
      }
    }
  }

  const controls = [...root.querySelectorAll(BUTTONS)].filter((b) => !isHidden(b, root));

  if (!skip.has('disabled')) {
    for (const b of controls) {
      if (isDisabled(b) && !hasReason(b)) out.push(`disabled without a reason: ${label(b)} — Button disabledReason / MenuItem reason`);
    }
  }

  if (!skip.has('rows')) {
    for (const row of root.querySelectorAll(ROWS)) {
      if (isHidden(row, root)) continue;
      const own = controls.filter((b) => b.parentElement?.closest(ROWS) === row);
      if (own.length > MAX_ROW_ACTIONS) {
        out.push(`row with ${own.length} visible actions (max ${MAX_ROW_ACTIONS}): ${label(row).slice(0, 80)} — keep one primary, put the rest in a MenuButton`);
      }
    }
  }

  if (!skip.has('unavailable')) {
    for (const t of visibleTextNodes(root)) {
      if (!UNAVAILABLE.test(t.data)) continue;
      const near = t.parentElement?.parentElement?.parentElement ?? t.parentElement;
      const live = [...(near?.querySelectorAll(BUTTONS) ?? [])].filter((b) => !isDisabled(b) && !isHidden(b, root));
      for (const b of live) out.push(`enabled control next to "${t.data.trim().slice(0, 60)}": ${label(b)} — disable it with that reason, or hide it`);
    }
  }

  return [...new Set(out)];
}

/**
 * Assert the rails on a rendered container (vitest). Throws with every
 * violation listed. Call it in every component test you touch, after the
 * state you are asserting has rendered.
 */
export function expectRails(root: HTMLElement, opts?: RailsOptions): void {
  const v = railsViolations(root, opts);
  if (v.length) {
    throw new Error(`Strata rails: ${v.length} violation(s)\n${v.map((l) => `  - ${l}`).join('\n')}`);
  }
}
