/**
 * Strata rails, browser half: what only a real page can show.
 *
 * `assertRails(page, label)` runs in the real page what jsdom cannot see:
 * horizontal overflow at the current viewport, an open menu / dialog / listbox
 * / kit popover that is not topmost at its centre (`elementFromPoint`: a
 * popover drawn under the command palette), truncated button and link labels, double frames
 * (a bordered box whose direct child draws a ≥2 px left rule), plus the
 * rendered checks of `expectRails` (nested forms, raw IDs and banned
 * text, disabled controls without a reason, rows with more than three
 * buttons). It returns the violations; `strict: true` throws instead.
 *
 * Run it on every screenshot or end-to-end page before review. A unit test has
 * no browser, which is why the static and jsdom halves exist.
 */
/**
 * The one method of a Playwright `Page` this uses, structurally (the
 * package does not depend on Playwright; a real `Page` satisfies it).
 */
export interface RailsPage {
  evaluate<R, Arg>(fn: (arg: Arg) => R, arg: Arg): Promise<R>;
}

export interface AssertRailsOptions {
  /** Throw when anything is found (default: return the list). */
  strict?: boolean;
  /** IDs intentionally on screen (exact strings or regex sources). */
  allowIds?: (string | RegExp)[];
  /** Banned words that are content on this page (e.g. 'null' in a JSON view). */
  allowText?: string[];
  /** Skip checks by name. */
  skip?: BrowserRailsCheck[];
}

export type BrowserRailsCheck =
  | 'overflow' | 'topmost' | 'truncation' | 'forms' | 'ids' | 'text' | 'disabled' | 'rows' | 'frames';

export interface RailsViolation { rule: BrowserRailsCheck; where: string; detail: string }

/** Runs inside the page. Self-contained: no closure over module scope. */
function scan(args: { allowIds: { s: string; re: boolean }[]; allowText: string[]; skip: string[] }): RailsViolation[] {
  const out: RailsViolation[] = [];
  const skip = new Set(args.skip);
  const push = (rule: BrowserRailsCheck, el: Element | null, detail: string) => {
    let where = 'document';
    if (el) {
      const r = el.getAttribute('role');
      const name = (el.getAttribute('aria-label') || (el as HTMLElement).innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50);
      where = `<${el.tagName.toLowerCase()}${r ? ` role=${r}` : ''}${el.id ? `#${el.id}` : ''}> "${name}"`;
    }
    out.push({ rule, where, detail });
  };
  const visible = (el: Element) => {
    const h = el as HTMLElement;
    if (typeof h.checkVisibility === 'function' && !h.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true } as never)) return false;
    const r = h.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;

  // Overflow at this viewport.
  if (!skip.has('overflow')) {
    const de = document.documentElement;
    if (de.scrollWidth > de.clientWidth + 1) push('overflow', null, `document scrolls horizontally: ${de.scrollWidth} > ${de.clientWidth}`);
    for (const m of document.querySelectorAll('main, [role="main"]')) {
      const el = m as HTMLElement;
      if (visible(el) && el.scrollWidth > el.clientWidth + 1) push('overflow', el, `main overflows horizontally: ${el.scrollWidth} > ${el.clientWidth}`);
    }
  }

  // Open overlays must be topmost at their centre. A dialog may be covered by a
  // menu/listbox/popover opened from it; a menu/listbox/popover by nothing.
  if (!skip.has('topmost')) {
    const SMALL = '[role="menu"], [role="listbox"], [data-popover-layer]';
    const overlays = [...document.querySelectorAll(`[role="dialog"], [role="alertdialog"], ${SMALL}`)].filter(visible);
    for (const el of overlays) {
      const r = el.getBoundingClientRect();
      const x = Math.min(Math.max(r.left + r.width / 2, 1), vw - 1);
      const y = Math.min(Math.max(r.top + r.height / 2, 1), vh - 1);
      if (r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) continue;
      const hit = document.elementFromPoint(x, y);
      if (!hit || el.contains(hit)) continue;
      const isDialog = !el.matches(SMALL);
      const coverer = hit.closest(SMALL);
      if (isDialog && coverer && coverer !== el) continue;
      push('topmost', el, `not topmost at its centre (${Math.round(x)},${Math.round(y)}); covered by <${hit.tagName.toLowerCase()} class="${String((hit as HTMLElement).className).slice(0, 60)}"> — a stacking (z) inversion; see LAYER in @iluisa/strata/kit`);
    }
  }

  const CONTROLS = 'button, a[href], [role="button"], [role="tab"], [role="menuitem"]';
  const controls = [...document.querySelectorAll(CONTROLS)].filter(visible);

  if (!skip.has('truncation')) {
    for (const el of controls) {
      const text = ((el as HTMLElement).innerText || '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const clipped = [el, ...el.querySelectorAll('*')].find((n) => {
        const h = n as HTMLElement;
        // An sr-only span (1px, overflow hidden) is screen-reader text, not a clipped label.
        if (h.clientWidth <= 1) return false;
        const cs = getComputedStyle(h);
        const clips = cs.textOverflow === 'ellipsis' || cs.overflowX === 'hidden' || cs.overflowX === 'clip';
        return clips && h.scrollWidth > h.clientWidth + 1;
      });
      if (clipped) push('truncation', el, `label clipped (${(clipped as HTMLElement).scrollWidth} > ${(clipped as HTMLElement).clientWidth}px)`);
      else if (/(…|\.\.\.)$/.test(text) && el.tagName !== 'A') push('truncation', el, 'label ends in an ellipsis (truncated, or a "…" convention a reviewer must confirm)');
    }
  }

  if (!skip.has('forms')) {
    for (const f of document.querySelectorAll('form form')) push('forms', f, 'nested <form>: submits the outer form natively');
  }

  // Visible text: raw IDs and banned words.
  if (!skip.has('ids') || !skip.has('text')) {
    const IDS: [string, RegExp][] = [
      ['UUID', /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i],
      ['user id', /\busr-[a-z0-9][a-z0-9-]{3,}/i],
      ['resource id', /\bri\.[a-z]+\.[\w.-]*/],
      ['org id', /\borg-(?=[a-z0-9]*\d)[a-z0-9]{6,}\b/],
    ];
    const BANNED: [string, RegExp][] = [
      ['Unnamed', /\bUnnamed\b/], ['undefined', /\bundefined\b/], ['null', /\bnull\b/], ['NaN', /\bNaN\b/], ['[object Object]', /\[object Object\]/],
    ];
    const allowed = (s: string) => args.allowIds.some((a) => (a.re ? new RegExp(a.s).test(s) : a.s === s));
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n as Text;
      const p = t.parentElement;
      if (!p || !t.data.trim() || !visible(p) || p.closest('script, style, noscript, template, .sr-only')) continue;
      if (!skip.has('ids') && !p.closest('[data-rails-allow-id]')) {
        for (const [name, re] of IDS) {
          const m = t.data.match(re);
          if (m && !allowed(m[0])) push('ids', p, `raw ${name} shown: "${m[0]}"`);
        }
      }
      if (!skip.has('text')) {
        for (const [name, re] of BANNED) if (re.test(t.data) && !args.allowText.includes(name)) push('text', p, `banned text "${name}"`);
      }
    }
  }

  if (!skip.has('disabled')) {
    for (const el of document.querySelectorAll('button, [role="button"], [role="menuitem"]')) {
      if (!visible(el)) continue;
      const off = (el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true';
      if (!off || el.getAttribute('aria-busy') === 'true') continue;
      const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      const described = ids.some((id) => (document.getElementById(id)?.textContent || '').trim());
      const kit = el.querySelector('[data-menu-reason]') || el.closest('[data-button-reason-wrap]')?.querySelector('[data-button-reason]');
      if (!(el.getAttribute('title') || '').trim() && !described && !kit) push('disabled', el, 'disabled without a reason (title, aria-describedby, Button disabledReason, MenuItem reason)');
    }
  }

  if (!skip.has('rows')) {
    const ROWS = '[role="row"], [role="listitem"], li, tr, [data-row]';
    for (const row of document.querySelectorAll(ROWS)) {
      if (!visible(row)) continue;
      const own = [...row.querySelectorAll('button, [role="button"]')].filter((b) => visible(b) && b.parentElement?.closest(ROWS) === row);
      if (own.length > 3) push('rows', row, `${own.length} visible buttons in one row (max 3; the rest go in a MenuButton)`);
    }
  }

  // Double frame: a fully bordered box whose direct child draws a left rule.
  if (!skip.has('frames')) {
    const px = (v: string) => parseFloat(v) || 0;
    const drawn = (cs: CSSStyleDeclaration, side: 'Top' | 'Right' | 'Bottom' | 'Left') =>
      px(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none' && cs[`border${side}Color`] !== 'rgba(0, 0, 0, 0)';
    for (const el of document.body.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (!(drawn(cs, 'Top') && drawn(cs, 'Right') && drawn(cs, 'Bottom') && drawn(cs, 'Left'))) continue;
      if (!visible(el)) continue;
      for (const c of el.children) {
        const ccs = getComputedStyle(c);
        if (px(ccs.borderLeftWidth) >= 2 && drawn(ccs, 'Left') && visible(c)) {
          push('frames', el, `double frame: bordered box with a ${ccs.borderLeftWidth} left rule on its child <${c.tagName.toLowerCase()}> — use one frame (Card tone, or the rule alone)`);
          break;
        }
      }
    }
  }

  return out;
}

/** One line per violation, prefixed with the label. */
export function formatRails(label: string, v: RailsViolation[]): string[] {
  return v.map((x) => `${label}\t${x.rule}\t${x.where}\t${x.detail}`);
}

/**
 * Check the rails on the page as it is now. Returns the violations (empty =
 * clean); `strict` throws with all of them listed.
 */
export async function assertRails(page: RailsPage, label: string, opts: AssertRailsOptions = {}): Promise<RailsViolation[]> {
  const v = await page.evaluate(scan, {
    allowIds: (opts.allowIds ?? []).map((a) => (typeof a === 'string' ? { s: a, re: false } : { s: a.source, re: true })),
    allowText: opts.allowText ?? [],
    skip: opts.skip ?? [],
  });
  if (opts.strict && v.length) {
    throw new Error(`Strata rails (${label}): ${v.length} violation(s)\n${formatRails(label, v).join('\n')}`);
  }
  return v;
}
