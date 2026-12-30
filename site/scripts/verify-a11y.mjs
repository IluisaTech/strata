#!/usr/bin/env node
/**
 * The site's accessibility gate in a real browser, on the built site:
 *
 *  - **axe** on every route the site links: at 1280 px and at 320 px (1280 at
 *    400%), each in light and dark, with the WCAG 2.0/2.1/2.2 A and AA rules
 *    and axe's best practices, previews in their own documents included. Any
 *    serious or critical finding fails. A minor or moderate finding fails
 *    unless `a11y-allowlist.json` lists it for that rule, draw, route and
 *    element, so a new one cannot pass unseen, even on a page already listed. Text whose contrast axe leaves undecided
 *    (a gradient, an overlap) is measured here: its colour against every
 *    background under it, 4.5:1 (3:1 for large text).
 *  - **overlays**: on the component pages every Listbox, SearchSelect,
 *    MultiSearchSelect, Popover, Menu, context menu and dialog is opened in
 *    turn, every instance, in light and dark, and axe runs with it open.
 *  - **non-text contrast** (WCAG 1.4.11) on every route in both themes: a
 *    Switch, Checkbox, Radio, text field or picker stands 3:1 against what is
 *    around it (its border, or its fill when it has one), and the focus ring of
 *    a button, a link and a field stands 3:1 against the page. Measured with
 *    the kit's own `contrastRatio`.
 *  - **reflow** at 320 px in light and dark on every route: the document never
 *    scrolls sideways, the theme switch stays on screen, prose never sits in a
 *    sideways scroller, a preview stage that scrolls is a named region with a
 *    tab stop, and any other scroller has something to reach from the
 *    keyboard. The Overview's tiles never clip their picture at 320 or 640 px,
 *    and a tile's picture holds no live region.
 *  - **keyboard**, every instance: a Listbox opens with an active option and
 *    Escape returns to its trigger; a SearchSelect's search field is named, its
 *    clear button is a real, named, 24 px button outside the trigger that hands
 *    focus back, and Delete on the trigger clears; removing a chip of a
 *    MultiSearchSelect keeps focus in the field; a Popover's dialog is named,
 *    takes focus, and Escape returns it; a Menu is named, Escape returns, and
 *    a pick hands focus back to the trigger and it stays; an unavailable menu
 *    row is named by its label and described by its reason; a Listbox marks
 *    every option selected or not; a context menu opens from Shift+F10; every
 *    dialog button opens a modal dialog (or is listed as opening none) that
 *    opens on a Tab stop with the page behind it inert, keeps focus through the
 *    whole Tab cycle and two more (stops + 2 Tabs, then as many Shift+Tabs,
 *    reaching every stop), and gives it back, and so does every modal dialog
 *    a preview button opens on any other route; with a modal open, nothing in
 *    the whole document outside it and the kit's announcer is a live control
 *    or a node in the accessibility tree (read over CDP); a dialog opened from
 *    a menu item, and one opened from a popover, keep Tab and the popover
 *    stays; Escape in a Listbox, SearchSelect, Menu or Popover inside a dialog
 *    closes that popup only; a route changed behind an open modal (browser
 *    Back) stays inert and its announcement is said through the announcer; the skip link is the first
 *    Tab stop and moves focus into the main content; a sidebar route change is said in a polite live region; deleting a DataTable row from its menu
 *    leaves focus in the table and is said in a polite live region; a toast
 *    lands in the one polite toast region; a tablist's selected tab controls
 *    a panel; the header search draws one clear control and says its count,
 *    or that nothing matches, in a live region; a download saves the
 *    text it was given. At 320 px a segmented control wraps inside its stage.
 *  - **reduced motion**: with the system asking for less motion, nothing on a
 *    page with a dialog, a toast, a segmented control or a progress open
 *    animates or transitions for longer than 1 ms.
 *  - **coverage**: every walk the run makes (each route draw, overlay, flow and
 *    focus ring) has an id, and the ids are checked against
 *    `a11y-expected.json`: a missing id fails, and so does a new one until the
 *    manifest lists it, so one walk lost cannot hide behind another gained.
 *
 *   npm run build -w @iluisa/strata-site
 *   npm run verify:a11y -w @iluisa/strata-site
 *   npm run verify:a11y:selftest -w @iluisa/strata-site   (proves the gate fails on known regressions)
 *
 * `--write-allowlist` rewrites `a11y-allowlist.json` from this run's minor and
 * moderate findings, keeping each rule's written reason; read the diff before
 * keeping it. `--write-expected` rewrites `a11y-expected.json` from this run's
 * walk the same way and prints the ids it adds and drops. `$STRATA_A11Y_DIST` points the gate at another built copy of the
 * site (the self-test uses it). The self-test also sets `$STRATA_A11Y_FAILFAST` (a pattern, with
 * `$STRATA_A11Y_FAILFAST_FLAGS`): the first problem that matches it is printed and the run stops there,
 * exit 1; a run with no such problem runs in full. `$STRATA_A11Y_BROWSER_WS` connects to a Chromium the
 * caller launched (`chromium.launchServer()`) instead of launching one. `$STRATA_A11Y_BASE_URL` walks a site the
 * caller already serves instead of serving `$STRATA_A11Y_DIST` itself (the self-test serves every plant from one
 * server). `$STRATA_A11Y_ONLY` (comma-separated) runs only the named parts: `1280-light`, `1280-dark`,
 * `320-light`, `320-dark`, `overlays-light`, `overlays-dark`, `motion`, `dialogs`, or one section of an
 * overlays part, as `overlays-light/back` (sections: listbox, search-select, popover, menus, dialogs, and in
 * light skip-link, data-table, from-popup, back, late-inline, drawer-confirm, toast, tabs, search, sidebar,
 * download, rings). A scoped run checks the manifest only for the whole parts it ran, and says it is scoped.
 * A value that names nothing (empty, only commas or spaces) or an unknown part or section stops the run
 * with exit 2 before anything is walked.
 *
 * Playwright (`playwright@1.63.0`, a dev dependency; `$STRATA_PLAYWRIGHT`
 * overrides it) and axe-core come from the workspace. Its Chromium is
 * installed once per machine: `npx playwright install chromium`. Every problem
 * is printed before the summary line; any problem fails the run.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { serveFile } from './site-walk.mjs';
import { fileURLToPath } from 'node:url';
import { contrastRatio } from '@iluisa/strata/kit/testing';

const started = Date.now();
const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(process.env.STRATA_A11Y_DIST || resolve(HERE, '../dist'));
const BASE_URL = process.env.STRATA_A11Y_BASE_URL;
if (!BASE_URL && !existsSync(join(DIST, 'index.html'))) { console.error(`${DIST} is missing: run \`npm run build\` first.`); process.exit(2); }
const ALLOW_FILE = join(HERE, 'a11y-allowlist.json');
const WRITE_ALLOW = process.argv.includes('--write-allowlist');
const EXPECT_FILE = join(HERE, 'a11y-expected.json');
const WRITE_EXPECT = process.argv.includes('--write-expected');

// `$STRATA_A11Y_ONLY`: the parts to run, whole (`overlays-light`) or one section of an overlays part
// (`overlays-light/back`). Unset, everything runs. Checked before anything starts: a value that names
// nothing, or a part or section that does not exist, stops the run (exit 2) instead of walking nothing.
const PART_KEYS = ['1280-light', '1280-dark', '320-light', '320-dark', 'overlays-light', 'overlays-dark', 'motion', 'dialogs'];
const SECTIONS = {
  dark: ['listbox', 'search-select', 'popover', 'menus', 'dialogs'],
  light: ['listbox', 'search-select', 'popover', 'menus', 'dialogs', 'skip-link', 'data-table', 'from-popup', 'back', 'late-inline',
    'drawer-confirm', 'three-layers', 'page-inert', 'toast', 'tabs', 'search', 'sidebar', 'download', 'rings'],
};
const SCOPE_NOTE = (tokens) => `scoped to ${tokens.join(', ')} ($STRATA_A11Y_ONLY): this run is not the whole gate`;
const ONLY = (() => {
  const raw = process.env.STRATA_A11Y_ONLY;
  if (raw === undefined) return null;
  const stop = (why) => { console.error(`$STRATA_A11Y_ONLY=${JSON.stringify(raw)}: ${why}. Unset it to run the whole gate.`); process.exit(2); };
  const tokens = raw.split(',').map((t) => t.trim()).filter(Boolean);
  if (!tokens.length) stop('it is set but names no part');
  for (const t of tokens) {
    if (PART_KEYS.includes(t)) continue;
    const m = t.match(/^overlays-(light|dark)\/(.+)$/);
    if (!m) stop(`no part "${t}" (parts: ${PART_KEYS.join(', ')})`);
    if (!SECTIONS[m[1]].includes(m[2])) stop(`no section "${m[2]}" in overlays-${m[1]} (sections: ${SECTIONS[m[1]].join(', ')})`);
  }
  if (WRITE_EXPECT) { console.error('--write-expected needs the whole walk: unset $STRATA_A11Y_ONLY'); process.exit(2); }
  console.log(`a11y: ${SCOPE_NOTE(tokens)}`);
  return tokens;
})();
const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const FAILING = new Set(['serious', 'critical']);

function playwright() {
  const tries = [process.env.STRATA_PLAYWRIGHT, 'playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch { /* next */ } }
  throw new Error('no Playwright found for the accessibility check: run `npm install` (the site lists playwright@1.63.0), or set STRATA_PLAYWRIGHT to a `playwright` package directory');
}

/** Runs in the page: resolves once fonts are in and nothing on the page moves across two animation frames. */
async function settle() {
  await document.fonts.ready;
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const shape = () => [...document.querySelectorAll('main *, header *')].map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`; }).join(';');
  let last = '';
  for (let i = 0; i < 60; i++) {
    await frame(); await frame();
    const now = shape();
    if (now === last) {
      // A fade moves nothing, so the shape can hold still mid-entrance (the kit's `data-motion`, `motion.css`):
      // wait out the finite animations too (2 s at most), so axe measures colours as drawn at rest.
      const done = Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})));
      await Promise.race([done, new Promise((r) => setTimeout(r, 2000))]);
      return true;
    }
    last = now;
  }
  return false;
}

/**
 * Runs in the page: installs `window.__colour`, which resolves any CSS colour
 * (oklch, color-mix, a variable's value) to sRGB through a canvas, and the
 * helpers that find what an element is drawn on.
 */
function installColour() {
  if (window.__colour) return;
  const cv = document.createElement('canvas');
  cv.width = 1; cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = (css) => {
    if (!css || css === 'transparent') return [0, 0, 0, 0];
    cx.clearRect(0, 0, 1, 1);
    cx.fillStyle = '#000'; cx.fillStyle = css;
    cx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = cx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top, under) => {
    const a = top[3];
    return [0, 1, 2].map((i) => Math.round(top[i] * a + under[i] * (1 - a))).concat(1);
  };
  /** A `background-image` split into its layers, at the commas outside parentheses. */
  const layersOf = (bi) => {
    const out = [];
    let depth = 0; let from = 0;
    for (let i = 0; i < bi.length; i++) {
      if (bi[i] === '(') depth++;
      else if (bi[i] === ')') depth--;
      else if (bi[i] === ',' && depth === 0) { out.push(bi.slice(from, i)); from = i + 1; }
    }
    return [...out, bi.slice(from)];
  };
  const STOP = /(?:rgba?|oklch|oklab|lab|lch|hsla?|color)\([^()]*(?:\([^()]*\)[^()]*)*\)|#[0-9a-f]{3,8}\b/gi;
  /**
   * The opaque colours an element is drawn on: its own background and its
   * ancestors', layered; a gradient on the way gives one result per stop. An
   * image behind it (a picture, a map) is reported, not guessed.
   */
  const backgrounds = (el, self = true) => {
    const layers = [];
    let image = false;
    for (let n = self ? el : el.parentElement; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      const bi = cs.backgroundImage;
      if (bi && bi !== 'none') {
        if (/url\(/.test(bi)) { image = true; break; }
        // Only a gradient drawn over the whole box is under all of its text; an edge shade (a table's scroll shadow) is not.
        const sizes = cs.backgroundSize.split(',').map((x) => x.trim());
        const stops = layersOf(bi).flatMap((g, i) => (/^(auto|auto auto|100% 100%|cover)$/.test(sizes[i % sizes.length]) ? g.match(STOP) ?? [] : [])).map(rgba);
        if (stops.length) layers.push(stops);
      }
      const bg = rgba(cs.backgroundColor);
      if (bg[3] > 0) layers.push([bg]);
      if (bg[3] >= 0.999) break;
    }
    // From the bottom up: the page's own colour first, then each layer over it.
    let under = [rgba(getComputedStyle(document.documentElement).backgroundColor)];
    if (under[0][3] < 1) under = [[255, 255, 255, 1]];
    for (const layer of layers.reverse()) {
      const next = [];
      for (const top of layer) for (const u of under) next.push(over(top, u));
      under = next;
    }
    return { colours: under, image };
  };
  const hex = (c) => `#${c.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('[inert], [aria-hidden="true"], [data-tile-picture], .sr-only');
  };
  const disabled = (el) => !!el.closest(':disabled, [aria-disabled="true"]');
  const opacity = (el) => { let o = 1; for (let n = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o; };
  const label = (el) => {
    const t = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return `${el.tagName.toLowerCase()}${el.getAttribute('role') ? `[role=${el.getAttribute('role')}]` : ''}${el.tagName === 'INPUT' ? `[type=${el.type}]` : ''}${t ? ` "${t}"` : ''}`;
  };
  window.__colour = { rgba, over, backgrounds, hex, visible, disabled, opacity, label };
}

/** Runs in the page: the colours of every control boundary, for the gate to measure. */
function controlColours() {
  const { rgba, over, backgrounds, hex, visible, disabled, label } = window.__colour;
  const out = [];
  const SEL = ['[role="switch"]', 'input[type="checkbox"]', 'input[type="radio"]', 'input:not([type="checkbox"], [type="radio"], [type="hidden"], [type="range"], [type="file"])', 'textarea', 'select', 'button[role="combobox"]'];
  for (const el of document.querySelectorAll(SEL.map((s) => `main ${s}, [data-popover-layer] ${s}`).join(', '))) {
    // A focused control draws its focus state, measured on its own (`ringColours`).
    if (!visible(el) || disabled(el) || el === document.activeElement) continue;
    const cs = getComputedStyle(el);
    const outside = backgrounds(el, false);
    if (outside.image) continue;
    const border = parseFloat(cs.borderTopWidth) > 0 ? rgba(cs.borderTopColor) : null;
    const fill = rgba(cs.backgroundColor);
    for (const bg of outside.colours) {
      const edge = border && border[3] > 0 ? hex(over(border, bg)) : null;
      const face = fill[3] > 0 ? hex(over(fill, bg)) : null;
      // A borderless, unfilled field (inside a combobox's own frame) is not a boundary of its own.
      if (!edge && !face) continue;
      out.push({ what: label(el), bg: hex(bg), edge, face });
    }
  }
  return out;
}

/**
 * Runs in the page: the focus indicator of the focused element and the colours
 * under it. The indicator is every mark focus draws (an outline, a ring drawn
 * as a box-shadow, a border turned the accent) that is not there at rest;
 * the best of them is measured.
 */
function ringColours(rest) {
  const { rgba, over, backgrounds, hex, label } = window.__colour;
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const cs = getComputedStyle(el);
  const marks = [];
  if (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 && `${cs.outlineStyle} ${cs.outlineColor}` !== rest.outline) marks.push(['outline', rgba(cs.outlineColor)]);
  for (const m of (cs.boxShadow === 'none' || cs.boxShadow === rest.shadow ? '' : cs.boxShadow).matchAll(/((?:rgba?|color|oklch|oklab)\([^)]*\))[^,]*?(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/g)) {
    if (parseFloat(m[5]) > 0) marks.push(['ring', rgba(m[1])]);
  }
  if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopColor !== rest.border) marks.push(['border', rgba(cs.borderTopColor)]);
  const outside = backgrounds(el, false);
  return { what: label(el), marks: marks.filter(([, c]) => c[3] > 0).map(([kind, c]) => ({ kind, on: outside.colours.map((bg) => [hex(over(c, bg)), hex(bg)]) })) };
}

/** Runs in the page: the text colours and backgrounds of the nodes axe could not decide on. */
function undecidedText() {
  const { rgba, backgrounds, hex, over, visible, disabled, opacity, label } = window.__colour;
  const out = [];
  for (const el of window.__undecided ?? []) {
    if (!el || !el.isConnected || !visible(el) || disabled(el)) continue;
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    const large = size >= 24 || (Number(cs.fontWeight) >= 700 && size >= 18.66);
    const fg = rgba(cs.color);
    fg[3] *= opacity(el);
    const under = backgrounds(el);
    if (under.image) { out.push({ what: label(el), image: true }); continue; }
    for (const bg of under.colours) out.push({ what: label(el), fg: hex(over(fg, bg)), bg: hex(bg), need: large ? 3 : 4.5 });
  }
  return out;
}

/** Runs in the page: what fails reflow at this width. */
function reflow() {
  const out = [];
  const vw = document.documentElement.clientWidth;
  const se = document.scrollingElement;
  if (se.scrollWidth > vw + 1) {
    // Name the widest offenders that are not inside a scroller of their own.
    const off = [...document.querySelectorAll('body *')].filter((n) => {
      const r = n.getBoundingClientRect();
      if (!r.width || r.right <= vw + 1) return false;
      for (let a = n.parentElement; a && a !== document.body; a = a.parentElement) {
        if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(a).overflowX) && a.getBoundingClientRect().right <= vw + 1) return false;
      }
      return true;
    }).slice(0, 3).map((n) => `${n.tagName.toLowerCase()}${typeof n.className === 'string' && n.className.trim() ? `.${n.className.trim().split(/\s+/).slice(0, 3).join('.')}` : ''} to x=${Math.round(n.getBoundingClientRect().right)}`);
    out.push(`the page is ${se.scrollWidth} px wide in a ${vw} px window (${off.join(', ')})`);
  }
  const theme = document.querySelector('header [role="radiogroup"]');
  if (theme) { const r = theme.getBoundingClientRect(); if (r.right > vw + 1 || r.left < -1) out.push(`the theme switch is off screen (x ${Math.round(r.left)}..${Math.round(r.right)})`); }
  // Prose in a sideways scroller: a paragraph or list item whose scrolling ancestor is not code, a table, a map or a stage.
  for (const n of document.querySelectorAll('main p, main li')) {
    if (n.closest('pre, table, [data-code-block], [role="application"], svg, [data-preview]')) continue;
    for (let a = n.parentElement; a && a.tagName !== 'MAIN'; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (/(auto|scroll)/.test(cs.overflowX) && a.scrollWidth > a.clientWidth + 1) { out.push(`prose scrolls sideways: "${n.textContent.trim().slice(0, 40)}"`); break; }
    }
  }
  // A preview stage that scrolls sideways is a named region with a tab stop; one that fits has neither.
  for (const s of document.querySelectorAll('main [data-preview]')) {
    const scrolls = /(auto|scroll)/.test(getComputedStyle(s).overflowX) && s.scrollWidth > s.clientWidth + 1;
    const stop = s.getAttribute('tabindex') === '0' && s.getAttribute('role') === 'region' && !!s.getAttribute('aria-label');
    const which = s.closest('[data-example]')?.dataset.example ?? 'Try it';
    if (scrolls && !stop) out.push(`a preview stage scrolls sideways with no named tab stop (${which})`);
    if (!scrolls && s.hasAttribute('tabindex')) out.push(`a preview stage that fits is still a tab stop (${which})`);
  }
  // Any other sideways scroller has a tab stop of its own or a control inside to reach it by.
  for (const a of document.querySelectorAll('main *')) {
    if (a.matches('[data-preview]') || a.closest('[data-tile-picture], [inert]')) continue;
    const cs = getComputedStyle(a);
    if (!/(auto|scroll)/.test(cs.overflowX) || a.scrollWidth <= a.clientWidth + 1) continue;
    if (a.tabIndex >= 0 || a.querySelector('a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex="0"]')) continue;
    out.push(`a ${a.tagName.toLowerCase()} scrolls sideways with nothing in it to reach from the keyboard`);
  }
  // A segmented control wraps its segments inside its stage instead of running past it.
  for (const g of document.querySelectorAll('main [data-preview] [role="radiogroup"]')) {
    if (!g.querySelector('[data-segment-selected]')) continue;
    const stage = g.closest('[data-preview]');
    // The track is capped at its stage, so a segment that does not wrap shows as one past the track's edge.
    const room = Math.min(g.getBoundingClientRect().right, stage.getBoundingClientRect().left + stage.clientLeft + stage.clientWidth);
    const right = Math.max(...[...g.children].map((c) => c.getBoundingClientRect().right));
    if (right > room + 1) out.push(`a segmented control runs past its stage, to x=${Math.round(right)} of ${Math.round(room)} (${stage.closest('[data-example]')?.dataset.example ?? 'Try it'}): its segments do not wrap`);
  }
  // Overview tiles: the picture never runs past its tile.
  for (const fit of document.querySelectorAll('[data-tile-picture] [data-fit-scale]')) {
    const box = fit.getBoundingClientRect();
    const inner = fit.firstElementChild?.getBoundingClientRect();
    if (inner && (inner.right > box.right + 1 || inner.left < box.left - 1 || inner.bottom > box.bottom + 1)) {
      out.push(`the ${fit.closest('[data-overview-tile]').dataset.overviewTile} tile clips its picture (${Math.round(inner.width)}x${Math.round(inner.height)} in ${Math.round(box.width)}x${Math.round(box.height)})`);
    }
  }
  return out;
}

/** Runs in the page: things that are wrong at any width. */
function statics() {
  const out = [];
  if (document.querySelectorAll('main').length !== 1) out.push(`the page has ${document.querySelectorAll('main').length} <main> landmarks, not one`);
  // One toast region for the site, with one polite live line that says the newest toast, so a toast is read when it arrives.
  const regions = [...document.querySelectorAll('.toast-region')];
  if (regions.length !== 1) out.push(`${regions.length} toast regions on the page, not one`);
  for (const r of regions) {
    const line = r.querySelector(':scope > [data-toast-announce]');
    if (line?.getAttribute('role') !== 'status' || line.getAttribute('aria-live') !== 'polite') out.push(`the toast region has no polite live region line (role ${line?.getAttribute('role')}, aria-live ${line?.getAttribute('aria-live')})`);
  }
  for (const n of document.querySelectorAll('[data-tile-picture] :is([role="alert"], [role="status"], [role="log"], [aria-live]:not([aria-live="off"]))')) {
    out.push(`the ${n.closest('[data-overview-tile]')?.dataset.overviewTile} tile's picture holds a live region (${n.getAttribute('role') ?? n.getAttribute('aria-live')})`);
  }
  for (const t of document.querySelectorAll('main [role="tab"][aria-selected="true"]')) {
    if (t.closest('[data-tile-picture]')) continue;
    const id = t.getAttribute('aria-controls');
    const panel = id && document.getElementById(id);
    if (!panel || panel.getAttribute('role') !== 'tabpanel') out.push(`the selected tab "${t.textContent.trim()}" controls no tabpanel`);
  }
  return out;
}

/** Runs in the page: the accessible name of an element, from its labelledby, label or text. */
function nameOf(el) {
  if (!el) return '';
  const by = el.getAttribute('aria-labelledby');
  // A referenced element is named by its own aria-label first (an icon button), then its text.
  if (by) return by.split(/\s+/).map((id) => { const r = document.getElementById(id); return r?.getAttribute('aria-label') || r?.textContent || ''; }).join(' ').replace(/\s+/g, ' ').trim();
  const l = el.getAttribute('aria-label');
  if (l) return l.trim();
  if (el.id) { const lab = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (lab) return lab.textContent.trim(); }
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
}

// The self-test's fail-fast: the first problem matching its plant's pattern is all it needs, so the run stops
// there. A run whose plant is missed finds no such line and runs in full.
const FAILFAST = process.env.STRATA_A11Y_FAILFAST ? new RegExp(process.env.STRATA_A11Y_FAILFAST, process.env.STRATA_A11Y_FAILFAST_FLAGS ?? '') : null;
/** A list of problem lines; with `$STRATA_A11Y_FAILFAST`, a matching line ends the run as it is added. */
function lines() {
  const a = [];
  if (FAILFAST) {
    a.push = (...xs) => {
      for (const x of xs) {
        if (!FAILFAST.test(`  ${x}`)) continue;
        console.log(`  ${x}`);
        console.log(`a11y: stopped at the first problem matching $STRATA_A11Y_FAILFAST; ${Math.round((Date.now() - started) / 1000)}s`);
        process.exit(1);
      }
      return Array.prototype.push.apply(a, xs);
    };
  }
  return a;
}

const server = BASE_URL ? null : createServer((req, res) => serveFile(DIST, req, res));
if (server) await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = BASE_URL ?? `http://127.0.0.1:${server.address().port}/`;

const runs = (part) => !ONLY || ONLY.some((t) => t === part || t.startsWith(`${part}/`));
const whole = (part) => !ONLY || ONLY.includes(part);

const counts = { axeDraws: 0, overlays: 0, reflowRoutes: 0, keyboard: 0, moderate: 0, undecided: 0, rings: 0, motion: 0 };
let routes;
// Every walk the run made, by id ("axe 1280 dark #/menu", "light flow #/listbox 2", "ring #/input"); checked
// id for id against `a11y-expected.json`, so a walk that went away fails even when another was added.
const walked = new Set();
const twice = new Set();
// Problems found outside a draw's own list (a page that did not draw in its theme).
const problems = lines();
const saw = (id) => { if (walked.has(id)) twice.add(id); walked.add(id); };
const expected = existsSync(EXPECT_FILE) ? JSON.parse(readFileSync(EXPECT_FILE, 'utf8')) : { walked: [], opensNothing: {} };
const opensNothing = {};
// How many preview buttons the "dialogs on every route" part pressed on each route, against the manifest's
// `pressed`: a part that stops pressing (or is emptied) fails, though no route outside the dialog pages opens a modal.
const pressedOn = {};

// A closing surface's exit picture (`data-motion-ghost`, kit `motion.ts`) is inert for its ~160 ms on purpose: it is
// a picture, not a part of the page, so the inert counts after a close leave it out.
const MODAL = '[role="dialog"][aria-modal="true"], [role="alertdialog"]';
const ANY_DIALOG = '[role="dialog"], [role="alertdialog"]';
/** The routes whose every preview button must open a modal dialog, or be listed as opening none. */
const DIALOG_ROUTES = ['#/dialog', '#/modal', '#/drawer', '#/side-panel'];
// The first preview on `#/modal`, the dialogs part's fixture: the Tab stops in its dialog and its button's name.
const FIXTURE_DIALOG = { stops: 3, opener: 'New bucket' };

/**
 * Runs in the page: the open modal's Tab stops as a browser counts them, written out here rather than taken
 * from the kit: tabIndex ≥ 0, enabled, drawn, not inert or hidden, and a native radio group once (its checked
 * radio, else its first). Returns the count, whether focus sits on a stop (or on the panel, or on an element
 * marked `data-autofocus`), what it sits on, and every control in the whole document outside what stays live
 * (`keptLive`) that is not inert.
 */
function modalStops([sel, keptSrc]) {
  const keptLive = (0, eval)(keptSrc);
  const tops = [...document.querySelectorAll(sel)].filter((e) => !e.closest('[inert]'));
  const panel = tops[tops.length - 1] ?? document.querySelector(sel);
  if (!panel) return null;
  const stop = (el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length > 0 && !el.closest('[inert], [hidden]')
    && getComputedStyle(el).visibility !== 'hidden' && !(el.tagName === 'INPUT' && el.type === 'hidden');
  const all = [...panel.querySelectorAll('a[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable]:not([contenteditable="false"])')].filter(stop);
  const stops = all.filter((el) => {
    if (el.tagName !== 'INPUT' || el.type !== 'radio' || !el.name) return true;
    const group = all.filter((r) => r.tagName === 'INPUT' && r.type === 'radio' && r.name === el.name && r.form === el.form);
    return el === (group.find((r) => r.checked) ?? group[0]);
  });
  window.__gateStops = stops;
  window.__gateSeen = new Set([document.activeElement]);
  const a = document.activeElement;
  // The whole document, not a few landmarks: anything a person could Tab to, click or operate.
  const keep = keptLive(panel);
  const CONTROL = 'a[href], button, input, select, textarea, summary, iframe, details, [tabindex], [contenteditable]:not([contenteditable="false"]), '
    + '[role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="option"], [role="checkbox"], [role="radio"], [role="switch"], [role="slider"], [onclick]';
  // An ancestor of what stays live (`main` holding an inline dialog, focusable for the skip link) is not behind it.
  const reach = [...document.querySelectorAll(CONTROL)].filter((e) => !keep.some((k) => k.contains(e) || e.contains(k)) && !e.closest('[inert]') && e.getClientRects().length > 0);
  const what = (e) => `${e.tagName.toLowerCase()}${e.getAttribute('role') ? `[role=${e.getAttribute('role')}]` : ''} "${(e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30)}"`;
  return {
    n: stops.length,
    // The panel itself only when it holds no stop at all (the kit's rule: focus opens on a Tab stop).
    onStop: !!a && (stops.includes(a) || (a === panel && !stops.some((el) => !el.closest('[data-dialog-close]'))) || a.hasAttribute('data-autofocus') || (a.tagName === 'INPUT' && a.type === 'radio' && stops.some((s) => s.name === a.name))),
    at: a ? `${a.tagName.toLowerCase()}${a.getAttribute('role') ? `[role=${a.getAttribute('role')}]` : ''} "${(a.getAttribute('aria-label') || a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30)}" tabindex ${a.tabIndex}` : 'nothing',
    live: reach.length,
    liveWhat: reach.slice(0, 3).map(what).join(', '),
    // The fixed layer that holds the panel (the scrim) covers the whole window, wherever the dialog is rendered.
    cover: (() => {
      let f = panel.parentElement;
      while (f && getComputedStyle(f).position !== 'fixed') f = f.parentElement;
      if (!f) return '';
      const r = f.getBoundingClientRect();
      return Math.round(r.left) <= 0 && Math.round(r.top) <= 0 && Math.round(r.right) >= innerWidth && Math.round(r.bottom) >= innerHeight
        ? '' : `${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)} of ${innerWidth}x${innerHeight}`;
    })(),
  };
}

/**
 * Runs in the page: what stays live while `panel` (an open modal) is open. The overlay it sits in (its scrim
 * and it), a popover or menu opened from it (portalled to `<body>`, not inert, and not holding the modal), and
 * the kit's announcer. Its own source is passed to `modalStops`, which runs it in the page too.
 */
function keptLive(panel) {
  const keep = [panel.parentElement ?? panel];
  for (const l of document.querySelectorAll('[data-popover-layer]')) if (!l.closest('[inert]') && !l.contains(panel)) keep.push(l);
  const announcer = document.querySelector('body > [data-strata-announcer]');
  if (announcer) keep.push(announcer);
  return keep;
}

const KEPT = `(${keptLive})`;

/**
 * The accessibility tree, read from Chromium over CDP, with a modal open: every node it does not ignore must be
 * in what stays live (`keptLive`) or an ancestor of it. Returns the count and the first few outside.
 */
async function axOutside(page, sel) {
  const marked = await page.evaluate(([s, src]) => {
    const keptLive = (0, eval)(src);
    const tops = [...document.querySelectorAll(s)].filter((e) => !e.closest('[inert]'));
    const panel = tops[tops.length - 1];
    if (!panel) return false;
    for (const k of keptLive(panel)) {
      for (let a = k; a; a = a.parentElement) a.setAttribute('data-gate-ax', '');
      for (const e of k.querySelectorAll('*')) e.setAttribute('data-gate-ax', '');
    }
    return true;
  }, [sel, KEPT]);
  if (!marked) return { n: 0, what: '' };
  const cdp = await page.context().newCDPSession(page);
  try {
    const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
    const ok = new Map();
    const walk = (n, parentOk) => {
      let me = parentOk;
      if (n.nodeType === 1) { me = false; for (let i = 0; i < (n.attributes ?? []).length; i += 2) if (n.attributes[i] === 'data-gate-ax') me = true; }
      else if (n.nodeType === 9) me = true;
      ok.set(n.backendNodeId, me);
      for (const c of [...(n.children ?? []), ...(n.pseudoElements ?? []), ...(n.contentDocument ? [n.contentDocument] : [])]) walk(c, me);
    };
    walk(root, true);
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const out = nodes.filter((x) => !x.ignored && x.backendDOMNodeId && ok.get(x.backendDOMNodeId) === false);
    return { n: out.length, what: out.slice(0, 3).map((x) => `${x.role?.value ?? '?'} "${String(x.name?.value ?? '').slice(0, 30)}"`).join(', ') };
  } finally {
    await cdp.detach().catch(() => {});
    await page.evaluate(() => { for (const e of document.querySelectorAll('[data-gate-ax]')) e.removeAttribute('data-gate-ax'); });
  }
}

/**
 * A modal dialog that has just opened and taken focus: it opened on a real Tab stop (on the panel only when
 * Close is its one stop), the page behind it is inert, and Tab, then Shift+Tab, go round the whole cycle and two more (stops + 2 presses each) without focus
 * ever leaving it, reaching every stop on the way. `desc` describes where focus went, for the message.
 */
async function tabCycle(page, { where, label, fail, desc }) {
  const st = await page.evaluate(modalStops, [MODAL, KEPT]);
  if (!st) { fail(`${where}: the dialog "${label}" was gone before its Tab cycle`); return null; }
  // What was walked, for a caller that checks the walk ran: the stops counted and the rounds gone all the way.
  const walkedCycle = { n: st.n, rounds: 0 };
  if (!st.onStop) fail(`${where}: the dialog "${label}" opened with focus on ${st.at}, which is not a Tab stop`);
  if (st.cover) fail(`${where}: the dialog "${label}" sits on a scrim that does not cover the window (${st.cover})`);
  if (st.live) fail(`${where}: with the dialog "${label}" open, ${st.live} controls outside it are not inert (${st.liveWhat})`);
  const ax = await axOutside(page, MODAL);
  if (ax.n) fail(`${where}: with the dialog "${label}" open, ${ax.n} accessibility-tree nodes outside it and the announcer are not inert (${ax.what})`);
  for (const key of ['Tab', 'Shift+Tab']) {
    await page.evaluate(() => { window.__gateSeen = new Set([document.activeElement]); });
    for (let i = 0; i < st.n + 2; i++) {
      await page.keyboard.press(key);
      const ok = await page.evaluate((sel) => { window.__gateSeen.add(document.activeElement); return !!document.activeElement?.closest(sel); }, MODAL);
      if (!ok) { fail(`${where}: ${key} ${i + 1} of ${st.n + 2} took focus out of the dialog "${label}" (to ${await desc()})`); return walkedCycle; }
    }
    walkedCycle.rounds++;
    const missed = await page.evaluate(() => window.__gateStops.filter((s) => !window.__gateSeen.has(s)).map((s) => `${s.tagName.toLowerCase()} "${(s.getAttribute('aria-label') || s.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30)}"`));
    if (missed.length) fail(`${where}: ${key} round the dialog "${label}" never reached ${missed.join(', ')}`);
  }
  return walkedCycle;
}

async function go(page, route) {
  await page.evaluate((h) => { location.hash = h; }, route);
  await page.waitForSelector('#main-content h1, #main-content [data-overview]');
  await page.evaluate(settle);
}

/**
 * The route drawn afresh. Setting the hash it already has draws nothing, so what one press changed (a caret
 * left in an editor's table, a row removed) would decide what the next press finds. Away to the not-found page
 * (the route's page unmounts, its state with it) and back.
 */
async function redraw(page, route) {
  await page.evaluate(() => { location.hash = '#/does-not-exist'; });
  await page.waitForSelector('[data-not-found]');
  await page.evaluate((h) => { location.hash = h; }, route);
  await page.waitForSelector('[data-not-found]', { state: 'detached' });
  await go(page, route);
}

/** axe on the page as it is now: its violations; the elements whose contrast it left undecided are kept for `measure`. */
async function axeRun(page) {
  for (const f of page.frames()) {
    try {
      await f.evaluate(AXE);
      // An unavailable menu row is named by its label and described by its reason, shown under it (the
      // kit's menu tests hold both). axe counts every shown word as label, so its Label-in-Name rule
      // skips those rows only; every other control is still checked.
      // The gate checks every such row's wiring when its menu is open (`exemptRows`).
      await f.evaluate(() => window.axe.configure({ rules: [{ id: 'label-content-name-mismatch', selector: ':not([role="menuitem"][aria-disabled="true"][aria-labelledby][aria-describedby])' }] }));
    } catch { /* a frame that went away */ }
  }
  return page.evaluate(async (tags) => {
    // What a modal dialog makes inert behind it is out of reach and out of the accessibility tree while it is
    // open, so axe judges the dialog and what stays live; the page itself is judged with nothing open.
    const r = await window.axe.run({ exclude: [['[inert]']] }, { iframes: true, elementRef: true, runOnly: { type: 'tag', values: tags } });
    // A scroller kept live only for a live region inside it, with the rest of it inert behind a dialog, has
    // nothing to reach by design while the dialog holds focus; it is judged in the draws with nothing open.
    // A scroller in the dialog, or one with no inert content, is still judged.
    for (const v of r.violations) if (v.id === 'scrollable-region-focusable') v.nodes = v.nodes.filter((n) => !n.element?.querySelector('[inert]') || n.element.querySelector('[role="dialog"], [role="alertdialog"]'));
    r.violations = r.violations.filter((v) => v.nodes.length);
    window.__undecided = r.incomplete.filter((v) => v.id === 'color-contrast').flatMap((v) => v.nodes.map((n) => n.element).filter(Boolean));
    // Each finding is keyed by the element it is on, in words that survive a rebuild: the example it sits
    // in, its tag, role and text. A repeat of the same key on the page is numbered.
    const used = new Map();
    const key = (n) => {
      const e = n.element;
      if (!e) return n.target.join(' ').replace(/#[^\s>]*:r[\w]*:/g, '#*');
      const ex = e.closest('[data-example]')?.dataset.example;
      const where = ex ? `example "${ex}"` : e.closest('[data-preview]') ? 'Try it' : e.closest('[data-popover-layer]') ? 'popover layer' : e.closest('header') ? 'header' : 'page';
      const role = e.getAttribute('role');
      const words = (e.getAttribute('aria-label') || e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      const k = `${where} ${e.tagName.toLowerCase()}${role ? `[${role}]` : ''}${words ? ` "${words}"` : ''}`;
      const n2 = (used.get(k) ?? 0) + 1;
      used.set(k, n2);
      return n2 > 1 ? `${k} (${n2})` : k;
    };
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map(key) }));
  }, TAGS);
}

const ratio = (a, b) => Math.round(contrastRatio(a, b) * 100) / 100;

/** The gate's own measures after an axe run: the text contrast axe left undecided, and every control's boundary. */
async function measure(page, where, out) {
  await page.evaluate(installColour);
  const seen = new Set();
  const once = (line) => { if (!seen.has(line)) { seen.add(line); out.push(line); } };
  const text = await page.evaluate(undecidedText);
  counts.undecided += text.length;
  for (const t of text) {
    if (t.image) continue; // Text on a picture or a map tile: there is no single colour under it to measure.
    const r = ratio(t.fg, t.bg);
    if (r < t.need) once(`${where}: text contrast ${r}:1 under ${t.need}:1 (${t.what}, ${t.fg} on ${t.bg})`);
  }
  for (const c of await page.evaluate(controlColours)) {
    const best = Math.max(c.edge ? ratio(c.edge, c.bg) : 0, c.face ? ratio(c.face, c.bg) : 0);
    if (best < 3) once(`${where}: non-text contrast ${best}:1 under 3:1 (${c.what}: border ${c.edge ?? 'none'}, fill ${c.face ?? 'none'} on ${c.bg})`);
  }
}

// Minor and moderate findings: listed by rule, draw, route and element; anything not listed fails, so a
// new finding of an allowlisted rule on an allowlisted page still fails.
const allow = existsSync(ALLOW_FILE) ? JSON.parse(readFileSync(ALLOW_FILE, 'utf8')) : { rules: {} };
const seenMinor = new Map();
// Serious findings the site keeps at phone width only, while desktop is the supported width: `desktopOnly` in the
// allowlist, by rule, each element listed exactly at a 320 draw. Only the rules below may be listed, and only at
// 320; the same finding at 1280, or on any element not listed, still fails.
const DESKTOP_ONLY_RULES = new Set(['target-size']);
const desktopOnly = allow.desktopOnly ?? {};
const seenDesktopOnly = new Set();
for (const [rule, entry] of Object.entries(desktopOnly)) {
  if (!DESKTOP_ONLY_RULES.has(rule)) problems.push(`a11y-allowlist.json desktopOnly lists ${rule}: only ${[...DESKTOP_ONLY_RULES].join(', ')} may be kept at phone width`);
  if (!entry.why || /^TODO\b/.test(entry.why)) problems.push(`a11y-allowlist.json desktopOnly ${rule} has no reason`);
  for (const w of entry.where ?? []) if (!/^320 (light|dark) #\/\S+ :: ./.test(w)) problems.push(`a11y-allowlist.json desktopOnly ${rule}: "${w}" is not one element at a 320 draw`);
}
function axeLines(where, violations, out) {
  for (const v of violations) {
    if (FAILING.has(v.impact)) {
      const kept = DESKTOP_ONLY_RULES.has(v.id) && where.startsWith('320 ') ? (desktopOnly[v.id]?.where ?? []) : [];
      const left = v.nodes.filter((node) => {
        const at = `${where} :: ${node}`;
        if (!kept.includes(at)) return true;
        seenDesktopOnly.add(`${at}\t${v.id}`);
        return false;
      });
      if (left.length) out.push(`${where}: axe ${v.impact} ${v.id}: ${v.help} (${left.slice(0, 4).join(' | ')})`);
      continue;
    }
    const entry = allow.rules[v.id];
    for (const node of v.nodes) {
      const at = `${where} :: ${node}`;
      seenMinor.set(`${at}\t${v.id}`, v);
      counts.moderate++;
      if (!WRITE_ALLOW && !entry?.where?.includes(at)) out.push(`${where}: axe ${v.impact} ${v.id} is not in a11y-allowlist.json: ${v.help} (${node})`);
      // An entry counts only once it says why the finding stays.
      else if (!WRITE_ALLOW && (!entry.why || /^TODO\b/.test(entry.why))) out.push(`${where}: axe ${v.impact} ${v.id} is allowlisted without a reason in a11y-allowlist.json`);
    }
  }
}

async function newPage(browser, { width, height = 900, theme = 'light' }) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, acceptDownloads: true });
  const page = await context.newPage();
  await page.goto(`${base}#/`);
  await page.waitForSelector('[data-overview] [data-tile-picture]');
  // A named problem, not a stop: the rest of the run still reports.
  if (await page.evaluate(() => document.documentElement.classList.contains('dark')) !== (theme === 'dark')) problems.push(`${width} ${theme}: the site did not draw in ${theme} with the system set to ${theme}`);
  return { context, page };
}

/** axe and the gate's measures on every route at one size and theme; reflow when `layout`. */
async function sweep(browser, { width, theme, axe = true, layout = false }) {
  const out = lines();
  const { context, page } = await newPage(browser, { width, height: width < 400 ? 640 : 900, theme });
  const tag = `${width} ${theme}`;
  for (const route of routes) {
    await go(page, route);
    if (axe) {
      axeLines(`${tag} ${route}`, await axeRun(page), out);
      await measure(page, `${tag} ${route}`, out);
      counts.axeDraws++;
      saw(`axe ${tag} ${route}`);
    }
    for (const f of await page.evaluate(statics)) out.push(`${tag} ${route}: ${f}`);
    if (layout) {
      for (const f of await page.evaluate(reflow)) out.push(`${tag} ${route}: ${f}`);
      counts.reflowRoutes++;
      saw(`reflow ${tag} ${route}`);
    }
  }
  if (layout) {
    // The Overview also at 640 (200%).
    await page.setViewportSize({ width: 640, height: 640 });
    await go(page, '#/changelog');
    await go(page, '#/');
    for (const f of await page.evaluate(reflow)) out.push(`640 ${theme} #/: ${f}`);
    counts.reflowRoutes++;
    saw(`reflow 640 ${theme} #/`);
  }
  await context.close();
  return out;
}

const NAME = `(${nameOf})`;

/** Every overlay on its pages, every instance, opened from the keyboard; axe with each open. The other flows run in light. */
async function overlays(browser, theme) {
  const out = lines();
  const flows = theme === 'light';
  const want = (section) => {
    if (!SECTIONS[theme].includes(section)) throw new Error(`overlays-${theme}: section "${section}" is not in SECTIONS`);
    return whole(`overlays-${theme}`) || ONLY.includes(`overlays-${theme}/${section}`);
  };
  const { context, page } = await newPage(browser, { width: 1280, theme });
  const fail = (line) => out.push(`${theme} ${line}`);
  // A keyboard flow walked, by id.
  const flow = (id) => { counts.keyboard++; saw(`${theme} flow ${id}`); };
  const each = async (sel) => { const n = await page.locator(sel).count(); return Array.from({ length: n }, (_, i) => page.locator(sel).nth(i)); };
  // `nameOf` runs in the page from its source, the same function for a locator and a selector.
  const nameIn = (loc) => loc.evaluate((e, src) => (0, eval)(src)(e), NAME);
  const named = (sel) => page.evaluate(`${NAME}(document.querySelector(${JSON.stringify(sel)}))`);
  const activeIs = (loc) => loc.evaluate((e) => document.activeElement === e);
  // Focus that comes back on the next frame (a closing overlay) is waited for, two seconds at most.
  const returnsTo = async (loc) => page.waitForFunction((e) => document.activeElement === e, await loc.elementHandle(), { timeout: 2000 }).then(() => true, () => false);
  const focusDesc = () => page.evaluate(`(() => { const a = document.activeElement; if (!a || a === document.body) return 'the page body'; return a.tagName.toLowerCase() + ' "' + ${NAME}(a).slice(0, 40) + '"'; })()`);
  const axeOpen = async (where) => {
    // The overlay's opening transition ends first: axe measures the colours it comes to rest at.
    await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
    axeLines(`${theme} ${where}`, await axeRun(page), out);
    await measure(page, `${theme} ${where}`, out);
    counts.overlays++;
    saw(`${theme} overlay ${where}`);
  };
  // Text that arrives in a polite live region (a status), two seconds at most.
  // `role="status"` is polite by default.
  const said = (text) => page.waitForFunction((t) => [...document.querySelectorAll('[role="status"]:not([aria-live]), [aria-live="polite"]')].some((r) => r.textContent.includes(t)), text, { timeout: 2000 }).then(() => true, () => false);
  // An unavailable menu row is the one Label-in-Name exemption: it must be named by its label alone (one
  // id, inside the row, not the reason) and described by its reason.
  const exemptRows = async (where) => {
    const rows = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"][aria-disabled="true"][aria-describedby]')].map((e) => {
      const by = (e.getAttribute('aria-labelledby') ?? '').trim().split(/\s+/).filter(Boolean);
      const desc = e.getAttribute('aria-describedby');
      const label = by.length === 1 ? document.getElementById(by[0]) : null;
      const reason = document.getElementById(desc);
      const ok = !!label && by[0] !== desc && e.contains(label) && !label.closest('[data-menu-reason]') && !!label.textContent.trim()
        && !!reason?.textContent.trim() && !reason.contains(label) && !label.contains(reason);
      return { ok, label: label?.textContent.trim() ?? '', labelledby: by.join(' '), describedby: desc, text: e.textContent.replace(/\s+/g, ' ').trim() };
    }));
    for (const r of rows) {
      if (!r.ok) fail(`${where}: the unavailable row "${r.text}" is not named by its label and described by its reason (labelledby "${r.labelledby}", describedby "${r.describedby}")`);
      saw(`${theme} unavailable row ${where} "${r.text}"`);
    }
  };
  // A pick from a menu hands focus back to what opened it, and it stays there.
  const pickReturns = async (open, back, where) => {
    await open();
    if (!await page.waitForSelector('[role="menu"]', { timeout: 2000 }).then(() => true, () => false)) { fail(`${where}: the menu did not open again for a pick`); return; }
    const item = page.locator('[role="menu"] [role="menuitem"]:not([aria-disabled="true"]):not(:disabled):not([href]):not([aria-haspopup])').first();
    if (!await item.count()) { await page.keyboard.press('Escape'); return; }
    const label = await nameIn(item);
    await item.focus();
    await page.keyboard.press('Enter');
    // A pick that opens a dialog: close it, and focus comes back through it.
    if (await page.waitForSelector(ANY_DIALOG, { timeout: 400 }).then(() => true, () => false)) {
      await page.keyboard.press('Escape');
      await page.waitForSelector(ANY_DIALOG, { state: 'detached', timeout: 2000 }).catch(() => {});
    }
    const settled = await returnsTo(back) && await back.evaluate((e) => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => r(document.activeElement === e), 50)))));
    if (!settled) fail(`${where}: after picking "${label}", focus is on ${await focusDesc()}, not back on what opened the menu`);
    flow(`${where} pick`);
  };

  if (want('listbox')) {
    // Listbox and Select (one engine, the select-only combobox): every trigger on each page.
    for (const slug of ['listbox', 'select']) {
    await go(page, `#/${slug}`);
    for (const [n, cb] of (await each('[data-preview] button[role="combobox"]:not([data-search-select-trigger]):not(:disabled)')).entries()) {
      const tag = slug === 'listbox' ? `${n + 1}` : `select ${n + 1}`;
      await cb.scrollIntoViewIfNeeded();
      await cb.focus();
      await page.keyboard.press('ArrowDown');
      const open = await cb.evaluate((e) => ({ expanded: e.getAttribute('aria-expanded'), active: e.getAttribute('aria-activedescendant'), focused: document.activeElement === e }));
      if (open.expanded !== 'true' || !open.active || !open.focused) fail(`#/listbox ${tag}: ArrowDown did not open the list with an active option and focus on the trigger (${JSON.stringify(open)})`);
      await axeOpen(`#/listbox open ${tag}`);
      const marks = await page.evaluate(() => {
        const opts = [...document.querySelectorAll('[role="listbox"] [role="option"]')].filter((o) => o.getClientRects().length);
        return { n: opts.length, unmarked: opts.filter((o) => !['true', 'false'].includes(o.getAttribute('aria-selected'))).length, chosen: opts.filter((o) => o.getAttribute('aria-selected') === 'true').length };
      });
      if (!marks.n || marks.unmarked || marks.chosen > 1) fail(`#/listbox ${tag}: every option says whether it is selected, and at most one is (${JSON.stringify(marks)})`);
      const options = await page.locator('[role="listbox"]:visible [role="option"]').count();
      await page.keyboard.press('ArrowDown');
      if (options > 1 && await cb.getAttribute('aria-activedescendant') === open.active) fail(`#/listbox ${tag}: ArrowDown did not move the active option`);
      await page.keyboard.press('Escape');
      const closed = await cb.evaluate((e) => ({ expanded: e.getAttribute('aria-expanded'), focused: document.activeElement === e }));
      if (closed.expanded !== 'false' || !closed.focused) fail(`#/listbox ${tag}: Escape did not close onto the trigger (${JSON.stringify(closed)})`);
      flow(`#/listbox ${tag}`);
    }
    }
  }

  if (want('search-select')) {
    // SearchSelect and MultiSearchSelect: every trigger; in light also every clear button and chip list.
    await go(page, '#/search-select');
    for (const [i, t] of (await each('[data-preview] [data-search-select-trigger]:not(:disabled)')).entries()) {
      await t.scrollIntoViewIfNeeded();
      await t.focus();
      await page.keyboard.press('Enter');
      const search = page.locator('input[role="combobox"]:focus');
      if (!await search.count()) { fail(`#/search-select ${i + 1}: Enter on the trigger did not put focus in the search field (${await focusDesc()})`); continue; }
      if (!await nameIn(search)) fail(`#/search-select ${i + 1}: the search field has no name`);
      await axeOpen(`#/search-select open ${i + 1}`);
      await page.keyboard.press('Escape');
      if (!await returnsTo(t)) fail(`#/search-select ${i + 1}: Escape did not return focus to the trigger (${await focusDesc()})`);
      flow(`#/search-select ${i + 1}`);
    }
    if (flows) {
      for (const [i, c] of (await each('[data-preview] [data-search-select-clear]')).entries()) {
        const shape = await c.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return { tag: e.tagName, nested: !!e.parentElement.closest('button, [role="combobox"]'), w: r.width, h: r.height, tab: e.tabIndex };
        });
        shape.name = await nameIn(c);
        if (shape.tag !== 'BUTTON' || shape.nested || shape.w < 24 || shape.h < 24 || !/^Clear\b/.test(shape.name) || shape.tab < 0) fail(`#/search-select clear ${i + 1}: not a named, focusable 24 px button outside the trigger (${JSON.stringify(shape)})`);
      }
      // Clear with the button, choose again with the keyboard, then clear with Delete; focus stays on the trigger.
      const clear = page.locator('[data-preview] [data-search-select-clear]').first();
      if (await clear.count()) {
        // Found by its place among the triggers: the clear button itself goes away when it clears.
        const TRIGGERS = '[data-preview] [data-search-select-trigger]';
        const at = await clear.evaluate((e, sel) => [...document.querySelectorAll(sel)].indexOf(e.parentElement.querySelector('[data-search-select-trigger]')), TRIGGERS);
        const trigger = page.locator(TRIGGERS).nth(at);
        const root = trigger.locator('xpath=..');
        await clear.click();
        if (!await returnsTo(trigger)) fail(`#/search-select: after Clear, focus is on ${await focusDesc()}, not the trigger`);
        if (await root.locator('[data-search-select-clear]').count()) fail('#/search-select: Clear left a value');
        await page.keyboard.press('Enter');
        await page.keyboard.press('Enter');
        if (!await root.locator('[data-search-select-clear]').count()) fail('#/search-select: choosing an option with Enter set no value');
        if (!await returnsTo(trigger)) fail(`#/search-select: after choosing, focus is on ${await focusDesc()}, not the trigger`);
        await page.keyboard.press('Delete');
        if (await root.locator('[data-search-select-clear]').count()) fail('#/search-select: Delete on the trigger did not clear the value');
        flow('#/search-select clear, choose, Delete');
      } else fail('#/search-select: no example shows a clearable value');
      for (const [i, list] of (await each('[data-preview] [data-chips]')).entries()) {
        const nm = await nameIn(list);
        if (!nm || await list.evaluate((e) => e.tagName) !== 'UL') fail(`#/search-select chips ${i + 1}: the chips are not a named list ("${nm}")`);
        const removes = list.locator('[data-chip-remove]');
        const before = await removes.count();
        for (const b of await removes.all()) {
          const box = await b.boundingBox();
          if (!box || box.width < 24 || box.height < 24) fail(`#/search-select chips ${i + 1}: a remove target is ${box ? `${Math.round(box.width)}x${Math.round(box.height)}` : 'hidden'}, under 24x24`);
        }
        if (before < 1) { saw(`${theme} flow #/search-select chips ${i + 1} (no chips)`); continue; }
        const field = list.locator('xpath=ancestor::*[.//*[@data-search-select-trigger]][1]').locator('[data-search-select-trigger]').first();
        const fn = await nameIn(field);
        if (!/\b(chosen|\d+)\b/i.test(fn)) fail(`#/search-select chips ${i + 1}: the field's name "${fn}" says nothing of its values`);
        await removes.first().focus();
        await page.keyboard.press('Enter');
        const after = await page.evaluate(() => ({ chip: !!document.activeElement?.hasAttribute('data-chip-remove'), trigger: !!document.activeElement?.hasAttribute('data-search-select-trigger') }));
        if (!(before > 1 ? after.chip : after.trigger)) fail(`#/search-select chips ${i + 1}: after removing a chip, focus is on ${await focusDesc()}, not the ${before > 1 ? 'next chip' : 'field'}`);
        flow(`#/search-select chips ${i + 1}`);
      }
    }
  }

  if (want('popover')) {
    // Popover: every dialog trigger.
    await go(page, '#/popover');
    for (const [i, t] of (await each('[data-preview] [aria-haspopup="dialog"]')).entries()) {
      await t.scrollIntoViewIfNeeded();
      const closedName = await nameIn(t);
      await t.focus();
      await page.keyboard.press('Enter');
      await page.waitForSelector('[role="dialog"]');
      await page.waitForFunction(() => document.activeElement?.closest('[role="dialog"]'));
      if (!await named('[role="dialog"]')) fail(`#/popover ${i + 1}: the dialog has no name`);
      const openName = await nameIn(t);
      if (openName !== closedName) fail(`#/popover ${i + 1}: the trigger renames itself when open ("${closedName}" to "${openName}"), so its dialog is announced by the new word`);
      await axeOpen(`#/popover open ${i + 1}`);
      await page.keyboard.press('Escape');
      if (!await returnsTo(t)) fail(`#/popover ${i + 1}: Escape did not return focus to the trigger`);
      if (flows) {
        await t.press('Enter');
        await page.waitForSelector('[role="dialog"]');
        await t.focus();
        await page.keyboard.press('Tab');
        if (!await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))) fail(`#/popover ${i + 1}: Tab from the open trigger did not go into the panel`);
        await page.keyboard.press('Escape');
      }
      flow(`#/popover ${i + 1}`);
    }
  }

  if (want('menus')) {
    // Menus: every button menu on the menu pages, and every context-menu target.
    for (const route of ['#/menu', '#/menu-button']) {
      await go(page, route);
      for (const [i, t] of (await each('[data-preview] [aria-haspopup="menu"]:not(:disabled)')).entries()) {
        await t.scrollIntoViewIfNeeded();
        await t.focus();
        await page.keyboard.press('Enter');
        await page.waitForSelector('[role="menu"]');
        if (!await named('[role="menu"]')) fail(`${route} ${i + 1}: the menu has no name`);
        if (!await page.evaluate(() => !!document.activeElement?.closest('[role="menu"]'))) fail(`${route} ${i + 1}: Enter did not put focus in the menu`);
        await axeOpen(`${route} open ${i + 1}`);
        if (flows) await exemptRows(`${route} ${i + 1}`);
        await page.keyboard.press('Escape');
        if (!await returnsTo(t)) fail(`${route} ${i + 1}: Escape did not return focus to the trigger`);
        flow(`${route} ${i + 1}`);
        if (flows) await pickReturns(async () => { await t.focus(); await page.keyboard.press('Enter'); }, t, `${route} ${i + 1}`);
      }
    }
    await go(page, '#/menu');
    for (const [i, t] of (await each('[data-context-menu-target]')).entries()) {
      await t.scrollIntoViewIfNeeded();
      // The scroll event from bringing the target into view fires on the next frame; a context menu closes on
      // scroll, so let it land before opening.
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      await t.focus();
      await page.keyboard.press('Shift+F10');
      if (!await page.waitForSelector('[role="menu"]', { timeout: 2000 }).then(() => true, () => false)) { fail(`#/menu context ${i + 1}: Shift+F10 opened no menu`); continue; }
      if (!await named('[role="menu"]')) fail(`#/menu context ${i + 1}: the menu has no name`);
      await axeOpen(`#/menu context ${i + 1}`);
      if (flows) await exemptRows(`#/menu context ${i + 1}`);
      await page.keyboard.press('Escape');
      if (!await returnsTo(t)) fail(`#/menu context ${i + 1}: Escape did not return focus to the target (${await focusDesc()})`);
      flow(`#/menu context ${i + 1}`);
      if (flows) await pickReturns(async () => { await t.focus(); await page.keyboard.press('Shift+F10'); }, t, `#/menu context ${i + 1}`);
    }
  }

  if (want('dialogs')) {
    // Dialogs: every preview button that opens one.
    for (const route of DIALOG_ROUTES) {
      await go(page, route);
      // What the page marks inert itself (a decorative picture) is not a dialog's: after each close, no more than this.
      const own = await page.evaluate(() => document.querySelectorAll('[inert]:not([data-motion-ghost])').length);
      // A trigger with `aria-haspopup` opens a popup (a menu, a popover); the dialogs those open are walked below
      // (`dialogs from a menu and a popover`).
      for (const [i, b] of (await each('[data-preview] button:not(:disabled):not([aria-haspopup]):not([role])')).entries()) {
        await b.scrollIntoViewIfNeeded();
        await b.focus();
        await page.keyboard.press('Enter');
        // A button that opens nothing is a problem unless the manifest lists it; one that opens a dialog
        // that is not modal is always one.
        const label = await nameIn(b);
        if (!await page.waitForSelector(ANY_DIALOG, { timeout: 700 }).then(() => true, () => false)) {
          (opensNothing[route] ??= []).push(label);
          if (!WRITE_EXPECT && !(expected.opensNothing?.[route] ?? []).includes(label)) fail(`${route} ${i + 1}: "${label}" opened no dialog, and a11y-expected.json does not list it as a button that opens none`);
          continue;
        }
        if (!await page.evaluate((sel) => !!document.querySelector(sel), MODAL)) {
          const d = await page.evaluate((sel) => { const e = document.querySelector(sel); return `role ${e.getAttribute('role')}, aria-modal ${e.getAttribute('aria-modal')}`; }, ANY_DIALOG);
          fail(`${route} ${i + 1}: "${label}" opened a dialog that is not modal (${d})`);
          await page.keyboard.press('Escape');
          await page.waitForSelector(ANY_DIALOG, { state: 'detached', timeout: 2000 }).catch(() => {});
          continue;
        }
        if (!await page.waitForFunction(() => document.activeElement?.closest('[role="dialog"], [role="alertdialog"]'), null, { timeout: 2000 }).then(() => true, () => false)) fail(`${route} ${i + 1}: the dialog did not take focus`);
        if (!await named(MODAL)) fail(`${route} ${i + 1}: the dialog has no name`);
        await axeOpen(`${route} open ${i + 1}`);
        // Tab and Shift+Tab go round the whole cycle, and focus never reaches the page behind.
        await tabCycle(page, { where: `${route} ${i + 1}`, label, fail, desc: focusDesc });
        flow(`${route} ${i + 1} "${label}" Tab cycle`);
        await page.keyboard.press('Escape');
        if (!await page.waitForSelector(MODAL, { state: 'detached', timeout: 2000 }).then(() => true, () => false)) { fail(`${route} ${i + 1}: Escape did not close the dialog`); continue; }
        const left = await page.evaluate(() => document.querySelectorAll('[inert]:not([data-motion-ghost])').length);
        if (left > own) fail(`${route} ${i + 1}: after the dialog closed, ${left - own} parts of the page are still inert`);
        if (!await page.waitForFunction((e) => document.activeElement === e, await b.elementHandle(), { timeout: 2000 }).then(() => true, () => false)) fail(`${route} ${i + 1}: closing did not return focus to its button (${await focusDesc()})`);
        flow(`${route} ${i + 1} "${label}"`);
      }
    }
  }

  if (flows) {
    // The skip link, on a page just loaded: the first Tab reaches it, Enter moves focus into the main
    // content, and the next Tab goes on from there, not back to the top of the page.
    if (want('skip-link')) {
      const fresh = await newPage(browser, { width: 1280 });
      const fp = fresh.page;
      const at = () => fp.evaluate(`(() => { const a = document.activeElement; if (!a || a === document.body) return 'the page body'; return a.tagName.toLowerCase() + ' "' + ${NAME}(a).slice(0, 40) + '"'; })()`);
      await fp.goto(`${base}#/button`);
      await fp.waitForSelector('#main-content h1');
      await fp.keyboard.press('Tab');
      if (!await fp.evaluate(() => !!document.activeElement?.matches('[data-skip-link]'))) fail(`#/button: the first Tab reaches ${await at()}, not a skip link`);
      else {
        await fp.keyboard.press('Enter');
        if (!await fp.waitForFunction(() => document.activeElement?.id === 'main-content', null, { timeout: 2000 }).then(() => true, () => false)) fail(`#/button: the skip link left focus on ${await at()}, not on the main content`);
        await fp.keyboard.press('Tab');
        if (!await fp.evaluate(() => !!document.activeElement?.closest('#main-content'))) fail(`#/button: the Tab after the skip link went to ${await at()}, outside the main content`);
      }
      await fresh.context.close();
      flow('skip link');
    }

    const ROW_MENU = '[data-preview] button[aria-label^="Actions for "]';
    if (want('data-table')) {
      // DataTable: delete a row from its menu; focus stays in the table, not on the page body.
      await go(page, '#/data-table');
      const act = page.locator(ROW_MENU).first();
      if (await act.count()) {
        const row = (await act.getAttribute('aria-label')).replace('Actions for ', '');
        const example = await act.evaluate((e) => e.closest('[data-example]')?.dataset.example ?? '');
        const inExample = `[data-example="${example}"]`;
        await act.scrollIntoViewIfNeeded();
        await act.focus();
        await page.keyboard.press('Enter');
        await page.locator('[role="menu"] [role="menuitem"]', { hasText: 'Delete' }).click();
        await page.waitForSelector(MODAL);
        await tabCycle(page, { where: '#/data-table delete', label: `Delete ${row}`, fail, desc: focusDesc });
        await page.locator('[role="dialog"] input, [role="alertdialog"] input').first().focus();
        await page.keyboard.type(row);
        await page.locator('[role="dialog"] button, [role="alertdialog"] button', { hasText: /^Delete/ }).click();
        await page.waitForSelector(MODAL, { state: 'detached' });
        await page.evaluate(settle);
        if (await page.locator(`${inExample} button[aria-label="Actions for ${row}"]`).count()) fail('#/data-table: Delete did not remove the row');
        if (!await page.evaluate((sel) => !!document.activeElement?.closest(`${sel} [data-preview]`), inExample)) fail(`#/data-table: after deleting a row, focus is on ${await focusDesc()}, not in the table`);
        if (!await said(`Deleted ${row}`)) fail(`#/data-table: deleting ${row} said nothing in a polite live region`);
        flow('#/data-table delete');
      } else fail('#/data-table: no row menu to walk');
    }

    // Dialogs from a menu and a popover. A dialog opened from a menu item, and one opened from a button in a
    // popover, take focus and keep it through the whole Tab cycle, the popover staying open under the dialog;
    // Escape in each popup inside the dialog (a Listbox, a SearchSelect, a Menu, a Popover) closes that popup
    // only, with focus on its trigger, and the dialog stays; Escape then closes the dialog, focus back on what
    // opened it, and the next Escape the popover.
    if (want('from-popup')) {
      const EX = '[data-example="examples/dialog/07-from-a-popover.tsx"]';
      const EXM = '[data-example="examples/dialog/08-from-a-menu.tsx"]';
      await go(page, '#/dialog');
      const opensModal = () => page.waitForFunction((sel) => document.activeElement?.closest(sel), MODAL, { timeout: 2000 }).then(() => true, () => false);
      const actions = page.locator(`${EXM} button[aria-haspopup="menu"]`, { hasText: 'Report actions' });
      if (await actions.count()) {
        await actions.scrollIntoViewIfNeeded();
        await actions.focus();
        await page.keyboard.press('Enter');
        await page.waitForSelector('[role="menu"] [role="menuitem"]');
        await page.locator('[role="menu"] [role="menuitem"]', { hasText: 'Rename' }).focus();
        await page.keyboard.press('Enter');
        if (!await opensModal()) fail('#/dialog: the menu item "Rename" opened no modal dialog that took focus');
        else {
          await tabCycle(page, { where: '#/dialog from a menu item', label: 'Rename the report', fail, desc: focusDesc });
          await page.keyboard.press('Escape');
          if (!await page.waitForSelector(MODAL, { state: 'detached', timeout: 2000 }).then(() => true, () => false)) fail('#/dialog: Escape did not close the dialog opened from a menu item');
          else if (!await returnsTo(actions)) fail(`#/dialog: closing the dialog opened from a menu item left focus on ${await focusDesc()}, not on the menu's trigger`);
          flow('#/dialog from a menu item');
        }
      } else fail('#/dialog: no "Report actions" menu in the example "From a menu"');

      const share = page.locator(`${EX} button[aria-haspopup="dialog"]`, { hasText: 'Share' });
      if (await share.count()) {
        await share.focus();
        await page.keyboard.press('Enter');
        const invite = page.locator('[data-popover-layer] button', { hasText: 'Invite people' });
        await invite.waitFor({ timeout: 2000 }).catch(() => {});
        await invite.focus();
        await page.keyboard.press('Enter');
        if (!await opensModal()) fail('#/dialog: "Invite people" in the popover opened no modal dialog that took focus');
        else {
          await tabCycle(page, { where: '#/dialog from a popover', label: 'Invite people', fail, desc: focusDesc });
          if (!await page.evaluate((sel) => !!document.querySelector(sel)?.closest('[data-popover-layer]'), MODAL)) fail('#/dialog: Tab in the dialog opened from a popover closed the popover, or the dialog with it');
          flow('#/dialog from a popover');
          // Escape in each popup inside the dialog closes that popup only.
          const popups = [
            ['Listbox', `[aria-modal="true"] button[aria-haspopup="listbox"]:not([data-search-select-trigger])`],
            ['SearchSelect', `[aria-modal="true"] [data-search-select-trigger]`],
            ['Menu', `[aria-modal="true"] button[aria-haspopup="menu"]`],
            ['Popover', `[aria-modal="true"] button[aria-haspopup="dialog"]`],
          ];
          for (const [kind, sel] of popups) {
            const trigger = page.locator(sel).first();
            if (!await trigger.count()) { fail(`#/dialog: no ${kind} in the dialog "Invite people"`); continue; }
            const handle = await trigger.elementHandle();
            await trigger.focus();
            await page.keyboard.press('Enter');
            if (!await page.waitForFunction((e) => e.getAttribute('aria-expanded') === 'true', handle, { timeout: 2000 }).then(() => true, () => false)) { fail(`#/dialog: Enter on the ${kind} in the dialog opened nothing`); continue; }
            await page.evaluate(settle);
            await page.keyboard.press('Escape');
            await page.evaluate(settle);
            const after = await page.evaluate(([sel2, e]) => ({ modal: !!document.querySelector(sel2), open: e.getAttribute('aria-expanded') === 'true', on: document.activeElement === e }), [MODAL, handle]);
            if (!after.modal) { fail(`#/dialog: Escape in the ${kind} inside the dialog closed the dialog, not only the ${kind}`); break; }
            if (after.open) fail(`#/dialog: Escape in the ${kind} inside the dialog left the ${kind} open`);
            else if (!after.on) fail(`#/dialog: Escape in the ${kind} inside the dialog left focus on ${await focusDesc()}, not on its trigger`);
            flow(`#/dialog Escape in a ${kind} inside a dialog`);
          }
          // A re-render under the layers: ticking "Email them a link" in Notify sets the example's state, so the
          // dialog's parent renders again while Notify is open over the dialog. Escape still closes Notify only.
          const notify = page.locator('[aria-modal="true"] button[aria-haspopup="dialog"]', { hasText: 'Notify' }).first();
          if (await page.evaluate((sel) => !!document.querySelector(sel), MODAL)) {
            if (!await notify.count()) fail('#/dialog: no "Notify" popover in the dialog "Invite people"');
            else {
              const handle = await notify.elementHandle();
              await notify.focus();
              await page.keyboard.press('Enter');
              const box = page.getByRole('checkbox', { name: 'Email them a link' });
              await box.waitFor({ timeout: 2000 }).catch(() => {});
              const was = await box.isChecked().catch(() => null);
              await box.focus().catch(() => {});
              await page.keyboard.press('Space');
              await page.evaluate(settle);
              if (was === null || await box.isChecked().catch(() => was) === was) fail('#/dialog: "Email them a link" in Notify did not change, so the re-render under the layers was not walked');
              else {
                await page.keyboard.press('Escape');
                await page.evaluate(settle);
                const after = await page.evaluate(([sel2, e]) => ({ modal: !!document.querySelector(sel2), open: e.getAttribute('aria-expanded') === 'true', on: document.activeElement === e }), [MODAL, handle]);
                if (!after.modal) fail('#/dialog: after ticking "Email them a link", Escape in Notify closed the dialog "Invite people", not only Notify');
                else if (after.open) fail('#/dialog: after ticking "Email them a link", Escape left Notify open');
                else if (!after.on) fail(`#/dialog: after ticking "Email them a link", Escape in Notify left focus on ${await focusDesc()}, not on "Notify"`);
                flow('#/dialog Escape in Notify after a re-render');
              }
            }
          }
          if (await page.evaluate((sel) => !!document.querySelector(sel), MODAL)) {
            await page.keyboard.press('Escape');
            if (!await page.waitForSelector(MODAL, { state: 'detached', timeout: 2000 }).then(() => true, () => false)) fail('#/dialog: Escape did not close the dialog opened from a popover');
            else if (!await returnsTo(invite)) fail(`#/dialog: closing the dialog opened from a popover left focus on ${await focusDesc()}, not on "Invite people"`);
            else {
              await page.keyboard.press('Escape');
              if (!await returnsTo(share)) fail(`#/dialog: Escape in the popover after its dialog closed left focus on ${await focusDesc()}, not on "Share"`);
            }
          }
        }
      } else fail('#/dialog: no "Share" popover in the example "From a popover"');
    }

    // Browser Back behind an open modal: the route changes under the delete confirm. The page that renders
    // there is inert as well (whole document and accessibility tree), its route announcement is said through
    // the kit's announcer, and Escape then puts focus in the main content, not on the page body.
    if (want('back')) {
      await go(page, '#/button');
      // What the page marks inert itself (a decorative picture) is not the modal's.
      const own = await page.evaluate(() => document.querySelectorAll('[inert]:not([data-motion-ghost])').length);
      await go(page, '#/data-table');
      const menu = page.locator(ROW_MENU).first();
      await menu.scrollIntoViewIfNeeded();
      await menu.focus();
      await page.keyboard.press('Enter');
      await page.locator('[role="menu"] [role="menuitem"]', { hasText: 'Delete' }).click();
      await page.waitForSelector(MODAL);
      await page.evaluate(() => history.back());
      if (!await page.waitForFunction(() => location.hash === '#/button' && document.querySelector('[data-route-announcer]')?.textContent.trim() === 'Button', null, { timeout: 3000 }).then(() => true, () => false)) fail('#/data-table: browser Back with the delete confirm open did not reach #/button');
      else if (!await page.evaluate((sel) => !!document.querySelector(sel), MODAL)) fail('#/data-table: browser Back closed the delete confirm (the walk expects it to stay over the new page)');
      else {
        // Content that mounts at the top of <body> after the route change (a portal, a banner) is behind the modal too.
        await page.evaluate(() => { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Late banner'; b.setAttribute('data-gate-late', ''); document.body.appendChild(b); });
        await page.evaluate(settle);
        const st = await page.evaluate(modalStops, [MODAL, KEPT]);
        if (st.live) fail(`#/data-table: after browser Back behind the delete confirm, ${st.live} controls outside it are not inert (${st.liveWhat})`);
        const ax = await axOutside(page, MODAL);
        if (ax.n) fail(`#/data-table: after browser Back behind the delete confirm, ${ax.n} accessibility-tree nodes outside it and the announcer are not inert (${ax.what})`);
        if (!await page.waitForFunction(() => document.querySelector('body > [data-strata-announcer] [data-announce-polite]')?.textContent.includes('Button'), null, { timeout: 2000 }).then(() => true, () => false)) {
          fail(`#/data-table: the route change behind the delete confirm was not said through the announcer (it says "${await page.evaluate(() => document.querySelector('body > [data-strata-announcer]')?.textContent ?? 'no announcer')}")`);
        }
        if (await page.evaluate(() => !!document.querySelector('body > [data-strata-announcer]')?.closest('[inert]'))) fail('#/data-table: the announcer is inert behind the delete confirm');
        await page.evaluate(() => document.querySelector('[data-gate-late]')?.remove());
        await page.keyboard.press('Escape');
        await page.waitForSelector(MODAL, { state: 'detached', timeout: 2000 }).catch(() => {});
        if (!await page.waitForFunction(() => document.activeElement && document.activeElement !== document.body && !document.activeElement.closest('[inert]'), null, { timeout: 2000 }).then(() => true, () => false)) fail(`#/data-table: closing the delete confirm after browser Back left focus on ${await focusDesc()}`);
        if (await page.evaluate(() => document.querySelectorAll('[inert]:not([data-motion-ghost])').length) > own) fail('#/data-table: after the confirm closed over the new page, parts of it are still inert');
        flow('#/data-table Back behind a modal');
      }
    }

    // Content that mounts after an inline modal opened (one rendered inside the route's content, not portalled to
    // <body>): a branch added beside the modal in its parent, and one added to <main>. Both are inside branches
    // the modal walked into, so only a watch over the whole subtree sees them; they must be inert too.
    if (want('late-inline')) {
      await go(page, '#/modal');
      const own = await page.evaluate(() => document.querySelectorAll('[inert]:not([data-motion-ghost])').length);
      const opener = page.locator('[data-preview] button:not([role]):not([aria-haspopup])').first();
      await opener.scrollIntoViewIfNeeded();
      await opener.focus();
      await page.keyboard.press('Enter');
      if (!await page.waitForFunction((sel) => document.activeElement?.closest(sel), MODAL, { timeout: 2000 }).then(() => true, () => false)) fail('#/modal: the first preview button opened no modal that took focus');
      else {
        const placed = await page.evaluate((sel) => {
          const panel = document.querySelector(sel);
          const host = panel?.parentElement?.parentElement;
          const main = document.querySelector('main');
          if (!host || !main || host === main || !main.contains(host)) return false;
          const add = (where, text) => { const d = document.createElement('div'); d.setAttribute('data-gate-late-inline', ''); d.innerHTML = `<p>${text}</p><button type="button">${text}</button>`; where.appendChild(d); };
          add(host, 'Late beside the modal');
          add(main, 'Late in main');
          return true;
        }, MODAL);
        if (!placed) fail('#/modal: the first preview modal is not rendered inside <main>, so the inline late-mount walk has nothing to walk');
        else {
          await page.evaluate(settle);
          const st = await page.evaluate(modalStops, [MODAL, KEPT]);
          if (st.live) fail(`#/modal: content mounted inside the page beside an inline modal after it opened is not inert: ${st.live} controls outside it are live (${st.liveWhat})`);
          const ax = await axOutside(page, MODAL);
          if (ax.n) fail(`#/modal: content mounted inside the page beside an inline modal after it opened is not inert: ${ax.n} accessibility-tree nodes outside it (${ax.what})`);
          await page.evaluate(() => document.querySelectorAll('[data-gate-late-inline]').forEach((d) => d.remove()));
          await page.keyboard.press('Escape');
          if (!await returnsTo(opener)) fail(`#/modal: closing the inline modal after late content left focus on ${await focusDesc()}`);
          if (await page.evaluate(() => document.querySelectorAll('[inert]:not([data-motion-ghost])').length) > own) fail('#/modal: after the inline modal closed, parts of the page are still inert');
          flow('#/modal late content beside an inline modal');
        }
      }
    }

    // A confirm over a drawer: both mark the page, each counted. With the confirm open the drawer is inert too;
    // once it closes, focus is back on its button in the drawer and the page behind the drawer is still inert
    // (whole document and accessibility tree); once the drawer closes, nothing is inert.
    if (want('drawer-confirm')) {
      const EX = '[data-example="examples/drawer/03-a-confirm-over-it.tsx"]';
      await go(page, '#/drawer');
      const own = await page.evaluate(() => document.querySelectorAll('[inert]:not([data-motion-ghost])').length);
      const opener = page.locator(`${EX} [data-preview] button`, { hasText: 'Open the service' });
      if (await opener.count()) {
        // A part of the page at the top of <body> beside the app (a chat widget, a banner portal): both the drawer and
        // the confirm, a portal of its own, mark it, so it is what the count keeps inert when the confirm closes.
        await page.evaluate(() => { const d = document.createElement('div'); d.setAttribute('data-gate-shared', ''); d.innerHTML = '<button type="button">Help</button>'; document.body.appendChild(d); });
        await opener.scrollIntoViewIfNeeded();
        await opener.focus();
        await page.keyboard.press('Enter');
        const disable = page.locator('[aria-modal="true"] button', { hasText: 'Disable the service' });
        await disable.waitFor({ timeout: 2000 }).catch(() => {});
        await disable.focus();
        await page.keyboard.press('Enter');
        if (!await page.waitForFunction(() => document.activeElement?.closest('[role="alertdialog"], [role="dialog"][aria-modal="true"]')?.textContent.includes('Disable the payments service'), null, { timeout: 2000 }).then(() => true, () => false)) fail('#/drawer: "Disable the service" opened no confirm over the drawer');
        else {
          // The drawer refreshes its request rate every second: wait for one refresh, so the drawer's parent has
          // rendered again under the open confirm before Tab and Escape are walked.
          const before = await page.evaluate(() => document.querySelector('[data-side-panel]')?.textContent ?? '');
          if (!await page.waitForFunction((t) => (document.querySelector('[data-side-panel]')?.textContent ?? '') !== t, before, { timeout: 3000 }).then(() => true, () => false)) {
            fail('#/drawer: the drawer did not render again under its confirm (its rate did not refresh), so the re-render walk did not run');
          }
          await tabCycle(page, { where: '#/drawer confirm over a drawer', label: 'Disable the payments service?', fail, desc: focusDesc });
          // Closing the confirm must not take inert off the page behind the drawer, not even for a moment
          // (the drawer still holds it): record every removal outside the drawer's layer.
          await page.evaluate(() => {
            const layer = document.querySelector('[data-side-panel]');
            window.__gateFlaps = 0;
            window.__gateFlapWatch = new MutationObserver((rs) => {
              for (const r of rs) {
                const el = r.target;
                // It had `inert` before this change, so it was taken off (a watch may have put it back by now, so the
                // current state says nothing). The drawer's own layer and its ancestors are freed rightly.
                if (r.oldValue === null) continue;
                if (!(layer && (el.contains(layer) || layer.contains(el)))) window.__gateFlaps += 1;
              }
            });
            window.__gateFlapWatch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['inert'], attributeOldValue: true });
          });
          await page.keyboard.press('Escape');
          if (!await returnsTo(disable)) fail(`#/drawer: closing the confirm over the drawer left focus on ${await focusDesc()}, not on "Disable the service"`);
          await page.evaluate(settle);
          const flaps = await page.evaluate(() => { window.__gateFlapWatch?.disconnect(); return window.__gateFlaps ?? 0; });
          if (flaps) fail(`#/drawer: after the confirm over the drawer closed, inert came off ${flaps} parts of the page behind the drawer, if only for a moment`);
          const st = await page.evaluate(modalStops, [MODAL, KEPT]);
          if (!st) fail('#/drawer: Escape on the confirm closed the drawer under it too');
          else {
            if (st.live) fail(`#/drawer: after the confirm over the drawer closed, ${st.live} controls outside the drawer are not inert (${st.liveWhat})`);
            const ax = await axOutside(page, MODAL);
            if (ax.n) fail(`#/drawer: after the confirm over the drawer closed, ${ax.n} accessibility-tree nodes outside the drawer and the announcer are not inert (${ax.what})`);
            await page.keyboard.press('Escape');
            if (!await returnsTo(opener)) fail(`#/drawer: closing the drawer after its confirm left focus on ${await focusDesc()}, not on "Open the service"`);
            if (await page.evaluate(() => document.querySelectorAll('[inert]:not([data-motion-ghost])').length) > own) fail('#/drawer: after the confirm and the drawer closed, parts of the page are still inert');
          }
          flow('#/drawer confirm over a drawer');
          await page.evaluate(() => document.querySelector('[data-gate-shared]')?.remove());
        }
      } else fail('#/drawer: no "Open the service" button in the example "A confirm over it"');
    }

    // Three modals deep (the modal example "Three deep"): a confirm over a dialog over a dialog. Closing the top
    // one leaves the middle one live: focus back on the button that opened the top one, its whole Tab cycle, the
    // page and the bottom dialog inert, and its Cancel clickable. Closing that leaves the bottom one live the
    // same way, and closing it frees the page.
    if (want('three-layers')) {
      const EX = '[data-example="examples/modal/04-three-deep.tsx"]';
      await go(page, '#/modal');
      const own = await page.evaluate(() => document.querySelectorAll('[inert]:not([data-motion-ghost])').length);
      const opener = page.locator(`${EX} [data-preview] button`, { hasText: 'Project settings' });
      // The title of the top modal that is not inert, or null with none open.
      const top = () => page.evaluate((sel) => {
        const tops = [...document.querySelectorAll(sel)].filter((e) => !e.closest('[inert]'));
        const p = tops[tops.length - 1];
        return p ? (document.getElementById(p.getAttribute('aria-labelledby') ?? '')?.textContent ?? p.textContent).trim() : null;
      }, MODAL);
      const press = async (loc) => { await loc.waitFor({ timeout: 2000 }).catch(() => {}); await loc.focus(); await page.keyboard.press('Enter'); };
      const transfer = page.locator(MODAL).locator('button', { hasText: 'Transfer ownership' });
      const ask = page.locator(MODAL).locator('button', { hasText: /^Transfer…$/ });
      if (!await opener.count()) fail('#/modal: no "Project settings" button in the example "Three deep"');
      else {
        await opener.scrollIntoViewIfNeeded();
        await press(opener);
        await press(transfer);
        await press(ask);
        if (!await page.waitForFunction((sel) => /^Transfer payments-api/.test(document.activeElement?.closest(sel)?.textContent ?? ''), MODAL, { timeout: 2000 }).then(() => true, () => false)) {
          fail(`#/modal three deep: "Transfer…" opened no confirm over the two dialogs that took focus (focus on ${await focusDesc()})`);
        } else {
          await page.keyboard.press('Escape');
          if (!await returnsTo(ask)) fail(`#/modal three deep: closing the confirm on top left focus on ${await focusDesc()}, not on "Transfer…" in the dialog under it`);
          await page.evaluate(settle);
          const middle = await top();
          if (middle !== 'Transfer ownership') fail(`#/modal three deep: after the confirm on top closed, the live dialog is ${middle === null ? 'none' : `"${middle}"`}, not "Transfer ownership"`);
          else {
            await tabCycle(page, { where: '#/modal three deep, the middle dialog after the top one closed', label: 'Transfer ownership', fail, desc: focusDesc });
            // Its Cancel takes a real pointer click (an inert button is not hit).
            await page.locator(MODAL).locator('button', { hasText: /^Cancel$/ }).click({ timeout: 2000 }).catch(() => {});
            await page.evaluate(settle);
            const bottom = await top();
            if (bottom !== 'Project settings') fail(`#/modal three deep: clicking Cancel in the middle dialog did not close it (the live dialog is ${bottom === null ? 'none' : `"${bottom}"`})`);
            else {
              if (!await returnsTo(transfer)) fail(`#/modal three deep: closing the middle dialog left focus on ${await focusDesc()}, not on "Transfer ownership…"`);
              await tabCycle(page, { where: '#/modal three deep, the bottom dialog after the middle one closed', label: 'Project settings', fail, desc: focusDesc });
              await page.keyboard.press('Escape');
              if (!await returnsTo(opener)) fail(`#/modal three deep: closing the last dialog left focus on ${await focusDesc()}, not on "Project settings"`);
              await page.evaluate(settle);
              const stuck = await page.evaluate(() => [...document.querySelectorAll('[inert]:not([data-motion-ghost])')].map((e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${e.getAttribute('data-example') ? `[${e.getAttribute('data-example')}]` : ''}`));
              if (stuck.length > own) fail(`#/modal three deep: after all three closed, parts of the page are still inert (${stuck.join(', ')})`);
            }
          }
          flow('#/modal three modals deep');
        }
      }
    }

    // Inert the page writes while a modal is open is the page's, whatever its value: a part the page makes inert
    // (`inert="inert"`, the value the kit writes too) stays inert after the modal closes, and one the page takes
    // the kit's inert off is made inert again while the modal is open and is live once it closes.
    if (want('page-inert')) {
      await go(page, '#/modal');
      // Inert outside the root ToastRegion: a toast raised earlier in the walk (the data-table delete) times out
      // on its own clock and leaves as an inert ghost for a moment, which is the region's, not the modal's.
      const INERT = '[inert]:not(.toast-region *):not([data-motion-ghost])';
      const own = await page.evaluate((sel) => document.querySelectorAll(sel).length, INERT);
      await page.evaluate(() => {
        for (const id of ['keep', 'free']) {
          const d = document.createElement('aside');
          d.setAttribute('data-gate-page', id);
          d.innerHTML = `<button type="button">${id}</button>`;
          document.body.appendChild(d);
        }
      });
      const opener = page.locator('[data-preview] button:not([role]):not([aria-haspopup])').first();
      await opener.scrollIntoViewIfNeeded();
      await opener.focus();
      await page.keyboard.press('Enter');
      if (!await page.waitForFunction((sel) => document.activeElement?.closest(sel), MODAL, { timeout: 2000 }).then(() => true, () => false)) fail('#/modal page-inert: the first preview button opened no modal that took focus');
      else {
        const marked = await page.evaluate(() => [...document.querySelectorAll('[data-gate-page]')].every((d) => d.hasAttribute('inert')));
        if (!marked) fail('#/modal page-inert: the parts at the end of <body> are not inert behind the modal');
        await page.evaluate(() => {
          document.querySelector('[data-gate-page="keep"]').setAttribute('inert', 'inert');
          document.querySelector('[data-gate-page="free"]').removeAttribute('inert');
        });
        await page.evaluate(settle);
        if (!await page.evaluate(() => document.querySelector('[data-gate-page="free"]').hasAttribute('inert'))) fail('#/modal page-inert: a part behind the modal the page took the inert off stayed live while the modal is open');
        await page.keyboard.press('Escape');
        if (!await returnsTo(opener)) fail(`#/modal page-inert: closing the modal left focus on ${await focusDesc()}`);
        await page.evaluate(settle);
        const after = await page.evaluate(() => ({ keep: document.querySelector('[data-gate-page="keep"]').getAttribute('inert'), free: document.querySelector('[data-gate-page="free"]').hasAttribute('inert') }));
        if (after.keep !== 'inert') fail(`#/modal page-inert: the page's inert="inert" on a part behind the modal was undone when it closed (now ${after.keep === null ? 'none' : `"${after.keep}"`})`);
        if (after.free) fail('#/modal page-inert: a part the page took the kit\'s inert off is still inert after the modal closed');
        await page.evaluate(() => document.querySelectorAll('[data-gate-page]').forEach((d) => d.remove()));
        const left = await page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}${[...e.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}]`).join('')} inert="${e.getAttribute('inert')}"`), INERT);
        if (left.length > own) {
          // Whether the closing modal is still in the page tells a release that never came from one not yet run.
          const still = await page.evaluate((sel) => !!document.querySelector(sel), MODAL);
          fail(`#/modal page-inert: after the modal closed, parts of the page are still inert (${left.length} inert, ${own} before the modal; a modal ${still ? 'is still' : 'is no longer'} in the page: ${left.slice(0, 6).join(', ')})`);
        }
        flow('#/modal inert the page writes behind a modal');
      }
    }

    if (want('toast')) {
      // A toast lands in the polite live region, so it is read when it arrives.
      await go(page, '#/toast');
      const info = page.locator('[data-preview] button', { hasText: /^Info$/ }).first();
      if (await info.count()) {
        const text = 'Queued behind 2 runs';
        await info.click();
        if (!await said(text)) fail(`#/toast: "${text}" did not land in a polite live region`);
        // The line says the newest toast only: an earlier one is not read again with it.
        const warn = page.locator('[data-preview] button', { hasText: /^Warning$/ }).first();
        if (await warn.count()) {
          await warn.click();
          const line = await page.waitForFunction((t) => { const l = document.querySelector('[data-toast-announce]'); return l && !l.textContent.includes(t) && l.textContent.trim() ? l.textContent : null; }, text, { timeout: 2000 }).then((h) => h.jsonValue(), () => null);
          if (!line) fail(`#/toast: after a second toast the live line still says the first ("${await page.evaluate(() => document.querySelector('[data-toast-announce]')?.textContent ?? '')}")`);
        }
        flow('#/toast raise');
      } else fail('#/toast: no Info toast to raise');
    }

    if (want('tabs')) {
      // Tabs: a count reads as its own word ("Pull requests 3"), with no stray space before a comma; every
      // selected tab controlling a panel is `statics`.
      await go(page, '#/tabs');
      for (const t of await page.locator('[data-preview] [role="tab"]').all()) {
        // The name Chromium computes (its accessibility tree, through Playwright's aria snapshot), not textContent.
        const snap = (await t.ariaSnapshot()).split('\n')[0];
        const m = snap.match(/tab "((?:[^"\\]|\\.)*)"/) ?? snap.match(/tab ([^[:]+)/);
        const words = (m?.[1] ?? '').replace(/\s+/g, ' ').trim();
        if (!words || /[a-z]\d/i.test(words) || /\s[,.]/.test(words)) fail(`#/tabs: a tab's name runs its count into its label or spaces a comma ("${words}")`);
      }
      flow('#/tabs names');
    }

    if (want('search')) {
      // The header search: one clear control while it has text.
      const search = page.locator('[data-site-search] input');
      await search.fill('button');
      const clears = await page.locator('[data-site-search] button:visible').count();
      // getComputedStyle cannot read the browser's own clear button, so the gate reads the rule that hides it.
      const native = await search.evaluate((e) => {
        if (e.type !== 'search') return 'none';
        const rules = [...document.styleSheets].flatMap((sh) => { try { return [...sh.cssRules]; } catch { return []; } });
        const flat = (list) => list.flatMap((r) => [r, ...(r.cssRules ? flat([...r.cssRules]) : [])]);
        const hides = flat(rules).some((r) => r.selectorText?.split(',').some((sel) => {
          if (!sel.includes('::-webkit-search-cancel-button')) return false;
          const host = sel.replace('::-webkit-search-cancel-button', '').trim() || '*';
          try { return e.matches(host) && r.style.display === 'none'; } catch { return false; }
        }));
        return hides ? 'none' : 'shown';
      });
      if (clears !== 1 || native !== 'none') fail(`the header search draws ${clears} clear buttons and the browser's own is ${native === 'none' ? 'hidden' : 'shown'}`);
      // The count, and that nothing matches, are said in a polite live region.
      if (!await said(' result')) fail('the header search does not say how many results it found in a polite live region');
      await search.fill('zzqqxx');
      if (!await said('Nothing matches')) fail('the header search does not say that nothing matches in a polite live region');
      await search.fill('');
      await page.keyboard.press('Escape');
      flow('header search');
    }

    if (want('sidebar')) {
      // A sidebar route change keeps focus on the link and says the new page in a polite live region.
      await go(page, '#/button');
      const link = page.locator('aside[data-band="section-nav"] a[href="#/checkbox"]').first();
      if (await link.count()) {
        await link.focus();
        await page.keyboard.press('Enter');
        await page.waitForSelector('#main-content h1');
        if (!await said('Checkbox')) fail('a sidebar route change to Checkbox is not said in a polite live region');
        flow('sidebar route announced');
      } else fail('the sidebar has no Checkbox link to follow');
    }

    if (want('download')) {
      // A download saves the text it was given.
      await go(page, '#/command-block');
      const dl = page.locator('[data-preview] button', { hasText: /^Download/ }).first();
      if (await dl.count()) {
        const [file] = await Promise.all([page.waitForEvent('download'), dl.click()]);
        // saveAs, not path(): path() is not available when the browser is shared over a websocket.
        const saved = join(mkdtempSync(join(tmpdir(), 'strata-a11y-dl-')), 'download');
        await file.saveAs(saved);
        const body = readFileSync(saved, 'utf8');
        rmSync(dirname(saved), { recursive: true, force: true });
        const first = body.split('\n').find((l) => l.trim()) ?? '';
        // The file is the example's own text (its code shows it), never the site's page saved under the file's name.
        const shown = first && await page.locator('[data-example]', { hasText: first.trim() }).count();
        if (!shown || /<!doctype|<html/i.test(body)) fail(`#/command-block: the download (${file.suggestedFilename()}) is not the text the example gives it`);
        flow('#/command-block download');
      } else fail('#/command-block: no download to check');
    }

    if (want('rings')) {
      // Focus rings: a button, a link and fields, focused from the keyboard, stand 3:1 against the page.
      for (const [route, sel] of [['#/button', '[data-preview] button'], ['#/input', '[data-preview] input'], ['#/get-started', 'main a[href]'], ['#/switch', '[data-preview] [role="switch"]'], ['#/checkbox', '[data-preview] input[type="checkbox"]'], ['#/listbox', '[data-preview] button[role="combobox"]']]) {
        await go(page, route);
        await page.keyboard.press('Tab');
        const el = page.locator(`${sel}:not(:disabled)`).first();
        if (!await el.count()) { fail(`${route}: nothing matches ${sel} for the ring check`); continue; }
        await el.scrollIntoViewIfNeeded();
        const rest = await el.evaluate((e) => { const cs = getComputedStyle(e); return { outline: `${cs.outlineStyle} ${cs.outlineColor}`, shadow: cs.boxShadow, border: cs.borderTopColor }; });
        await el.focus();
        await page.evaluate(installColour);
        await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
        const r = await page.evaluate(ringColours, rest);
        if (!r) { fail(`${route}: nothing took focus for the ring check`); continue; }
        const best = Math.max(0, ...r.marks.map((m) => Math.min(...m.on.map(([c, bg]) => ratio(c, bg)))));
        if (best < 3) fail(`${route}: the focus indicator of ${r.what} is at best ${best}:1 against the page, under 3:1 (${r.marks.map((m) => `${m.kind} ${m.on.map(([c]) => c).join('/')}`).join(', ') || 'none drawn'})`);
        counts.rings++;
        saw(`ring ${route}`);
      }
    }
  }
  await context.close();
  return out;
}

/**
 * Every route, every preview button: one that opens a modal dialog gets the full Tab cycle (`tabCycle`), and
 * Escape gives focus back to it. The dialog pages' own walk (in `overlays`) also checks naming and axe; this
 * one reaches the dialogs the other pages open. A button that opens a popup that is not modal is closed with
 * Escape and passed over. In light, at 1280. No route outside the dialog pages opens a modal today, so the part
 * checks itself: it walks the first modal on `#/modal` as a fixture (its walk id is in the manifest), and the
 * number of buttons it pressed on each route must match the manifest's `pressed`. Its two checks prove they ran
 * on the fixture: the Tab cycle counted the fixture dialog's known stops and went round both ways, and focus
 * came back to the fixture's known button. A modal that opens without taking focus is a problem, not a pass.
 */
async function dialogsEverywhere(browser) {
  const out = lines();
  const { context, page } = await newPage(browser, { width: 1280 });
  const fail = (line) => out.push(`light ${line}`);
  const desc = () => page.evaluate(`(() => { const a = document.activeElement; if (!a || a === document.body) return 'the page body'; return a.tagName.toLowerCase() + ' "' + ${NAME}(a).slice(0, 40) + '"'; })()`);
  // A modal opener: not disabled, not a toggle (`aria-pressed`), not a popup's trigger, except one that says it
  // opens a dialog (`aria-haspopup="dialog"`).
  const BUTTONS = '[data-preview] button:not(:disabled):not([role]):not([aria-pressed]):not([aria-expanded]):not([aria-haspopup]:not([aria-haspopup="dialog"]):not([aria-haspopup="false"]))';
  // The walk checks itself: it also walks one dialog page, where the first button that opens a modal must be
  // walked (its id is in the manifest), and it counts what it pressed on every other route (`pressedOn`).
  const FIXTURE = '#/modal';
  // The fixture dialog ("New bucket" on `#/modal`, the first preview): its Tab stops and its button.
  const FIXTURE_STOPS = FIXTURE_DIALOG.stops;
  const FIXTURE_OPENER = FIXTURE_DIALOG.opener;
  let fixtureWalked = 0;
  let fixtureCycle = null;
  let fixtureBack = null;
  const pages = [FIXTURE, ...routes.filter((r) => !DIALOG_ROUTES.includes(r) && r !== '#/does-not-exist')];
  for (const route of pages) {
    const fixture = route === FIXTURE;
    await go(page, route);
    const n = await page.locator(BUTTONS).count();
    let pressed = 0;
    for (let i = 0; i < n && !(fixture && fixtureWalked); i++) {
      // The page is drawn again for each button: what one button changed does not decide what the next one opens.
      if (i) await redraw(page, route);
      const b = page.locator(BUTTONS).nth(i);
      if (!await b.count() || !await b.isVisible()) continue;
      await b.scrollIntoViewIfNeeded();
      await b.focus();
      const handle = await b.elementHandle();
      // Named before the press: a button can go away when pressed (a Dismiss).
      const label = await handle.evaluate((e, src) => (0, eval)(src)(e), NAME);
      await page.keyboard.press('Enter');
      pressed++;
      // Whether the button opened a modal is read once the page has settled after the key (fonts in, nothing
      // moving across two frames), not inside a fixed window: a slow machine only takes longer to settle. A
      // modal that is there then gets two seconds to take focus.
      await page.evaluate(settle);
      const where = `${route} ${i + 1}`;
      const modal = await page.evaluate((sel) => !!document.querySelector(sel), MODAL);
      const opened = modal && await page.waitForFunction((sel) => document.activeElement?.closest(sel), MODAL, { timeout: 2000 }).then(() => true, () => false);
      if (!opened) {
        // A modal that is open and does not hold focus leaves a keyboard user behind it.
        if (modal) fail(`${where}: the button "${label}" opened a modal dialog that did not take focus (focus on ${await desc()})`);
        if (await page.evaluate((sel) => !!document.querySelector(sel), ANY_DIALOG)) await page.keyboard.press('Escape');
        continue;
      }
      const cycle = await tabCycle(page, { where, label, fail, desc });
      await page.keyboard.press('Escape');
      if (!await page.waitForSelector(MODAL, { state: 'detached', timeout: 2000 }).then(() => true, () => false)) { fail(`${where}: Escape did not close the dialog "${label}"`); continue; }
      const back = await page.waitForFunction((e) => document.activeElement === e, handle, { timeout: 2000 }).then(() => desc(), () => null);
      if (!back) fail(`${where}: closing the dialog "${label}" did not return focus to its button (${await desc()})`);
      counts.keyboard++;
      saw(`light dialog ${where} "${label}" Tab cycle`);
      if (fixture) { fixtureWalked++; fixtureCycle = cycle; fixtureBack = back; }
    }
    if (!fixture) pressedOn[route] = pressed;
    else if (!fixtureWalked) fail(`${FIXTURE}: the walk opened no modal on its fixture page, so what it finds on the other routes says nothing`);
    else {
      // The checks prove they ran, on what the fixture is known to hold.
      if (fixtureCycle?.n !== FIXTURE_STOPS || fixtureCycle?.rounds !== 2) fail(`${FIXTURE}: the Tab cycle on the fixture dialog counted ${fixtureCycle?.n ?? 'no'} stops and went round ${fixtureCycle?.rounds ?? 0} of 2 ways, not ${FIXTURE_STOPS} stops both ways: the cycle check did not run`);
      if (fixtureBack !== `button "${FIXTURE_OPENER}"`) fail(`${FIXTURE}: closing the fixture dialog put focus back on ${fixtureBack ?? 'nothing the walk read'}, not on button "${FIXTURE_OPENER}": the focus-return check did not run`);
    }
  }
  await context.close();
  return out;
}

/**
 * With the system asking for less motion, nothing on a page the kit draws (a dialog and a toast open, a
 * segmented control, a progress) animates or transitions for longer than 1 ms.
 */
async function motion(browser) {
  const out = lines();
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`${base}#/`);
  await page.waitForSelector('[data-overview] [data-tile-picture]');
  const moving = () => page.evaluate(() => {
    const ms = (v) => Math.max(0, ...v.split(',').map((x) => (x.trim().endsWith('ms') ? parseFloat(x) : parseFloat(x) * 1000) || 0));
    const found = [];
    for (const el of document.querySelectorAll('main *, [role="dialog"], [role="dialog"] *, [role="alertdialog"] *, .toast-region *, [data-popover-layer] *')) {
      const cs = getComputedStyle(el);
      const a = cs.animationName !== 'none' ? ms(cs.animationDuration) : 0;
      const t = ms(cs.transitionDuration);
      if (a > 1 || t > 1) found.push(`${el.tagName.toLowerCase()}${el.getAttribute('role') ? `[${el.getAttribute('role')}]` : ''} ${a > 1 ? `animates ${cs.animationName} for ${cs.animationDuration}` : `transitions ${cs.transitionProperty} for ${cs.transitionDuration}`}`);
    }
    return found;
  });
  const steps = [
    ['#/modal', async () => { await page.locator('[data-preview] button:not([role])').first().click(); return page.waitForSelector('[role="dialog"], [role="alertdialog"]', { timeout: 2000 }).then(() => true, () => false); }],
    ['#/toast', async () => { await page.locator('[data-preview] button', { hasText: /^Info$/ }).first().click(); return page.waitForSelector('.toast-region [data-toast-id]', { timeout: 2000 }).then(() => true, () => false); }],
    ['#/segmented-control', async () => true],
    ['#/progress', async () => true],
  ];
  for (const [route, open] of steps) {
    await go(page, route);
    if (!await open()) { out.push(`reduced motion ${route}: what the check opens did not open`); continue; }
    const found = await moving();
    if (found.length) out.push(`reduced motion ${route}: ${found.length} parts still move under prefers-reduced-motion, past 1 ms (${[...new Set(found)].slice(0, 3).join('; ')})`);
    counts.motion++;
    saw(`reduced motion ${route}`);
    await page.keyboard.press('Escape');
  }
  await context.close();
  return out;
}

const out = lines();
let failed = true;
let browser;
try {
  browser = process.env.STRATA_A11Y_BROWSER_WS
    ? await playwright().chromium.connect(process.env.STRATA_A11Y_BROWSER_WS)
    : await playwright().chromium.launch();
  {
    // Routes: every in-site link the shell and the overview show, and a missing page.
    const { context, page } = await newPage(browser, { width: 1280 });
    routes = await page.evaluate(() => [...new Set(['#/', ...[...document.querySelectorAll('a[href^="#/"]')].map((a) => a.getAttribute('href')), '#/does-not-exist'])]);
    await context.close();
  }
  // The draws are independent, so they run side by side.
  // A part that stops on an error is a named problem, and the other parts still report.
  const part = (name, run) => run.catch((e) => [`${name}: the walk stopped: ${(e.message ?? String(e)).split('\n')[0]}`]);
  // Each part with its token for `$STRATA_A11Y_ONLY` and the walk ids it owns in the manifest.
  const PARTS = [
    ['1280-light', '1280 light', /^(axe|reflow) 1280 light /, () => sweep(browser, { width: 1280, theme: 'light' })],
    ['1280-dark', '1280 dark', /^(axe|reflow) 1280 dark /, () => sweep(browser, { width: 1280, theme: 'dark' })],
    ['320-light', '320 light', /^(axe|reflow) (320|640) light /, () => sweep(browser, { width: 320, theme: 'light', layout: true })],
    ['320-dark', '320 dark', /^(axe|reflow) (320|640) dark /, () => sweep(browser, { width: 320, theme: 'dark', layout: true })],
    ['overlays-light', 'light overlays and flows', /^(light (flow|overlay|unavailable row) |ring )/, () => overlays(browser, 'light')],
    ['overlays-dark', 'dark overlays', /^dark (flow|overlay|unavailable row) /, () => overlays(browser, 'dark')],
    ['motion', 'reduced motion', /^reduced motion /, () => motion(browser)],
    ['dialogs', 'dialogs on every route', /^light dialog /, () => dialogsEverywhere(browser)],
  ];
  if (PARTS.map(([k]) => k).join() !== PART_KEYS.join()) throw new Error('PART_KEYS and PARTS disagree');
  const ran = PARTS.filter(([k]) => runs(k));
  const parts = await Promise.all(ran.map(([, name, , run]) => part(name, run())));
  out.push(...problems);
  for (const p of parts) out.push(...p);

  // The walk against the manifest, id for id: one missing fails, one new fails until the manifest lists it.
  // A scoped run checks the ids of the whole parts it ran; the route ids go with the 1280 light sweep.
  if (!ONLY || ONLY.includes('1280-light')) for (const r of routes) saw(`route ${r}`);
  const owned = (id) => !ONLY || (id.startsWith('route ') ? ONLY.includes('1280-light') : ran.some(([k, , ids]) => whole(k) && ids.test(id)));
  const listed = new Set((expected.walked ?? []).filter(owned));
  const missing = [...listed].filter((id) => !walked.has(id)).sort();
  // A scoped run judges only the ids of the whole parts it ran; a section's walks are not the manifest's to judge.
  const added = [...walked].filter((id) => owned(id) && !listed.has(id)).sort();
  for (const id of [...twice].sort()) out.push(`two walks share the id "${id}": give each its own, or one can stand in for the other`);
  if (!WRITE_EXPECT) {
    if (whole('dialogs')) {
      const want = expected.pressed ?? {};
      for (const r of [...new Set([...Object.keys(want), ...Object.keys(pressedOn)])].sort()) {
        if ((pressedOn[r] ?? 0) !== (want[r] ?? 0)) out.push(`dialogs on every route: pressed ${pressedOn[r] ?? 0} preview buttons on ${r}, a11y-expected.json lists ${want[r] ?? 0}: the walk stopped pressing, or the page changed (rewrite with --write-expected and read the diff)`);
      }
    }
    if (!existsSync(EXPECT_FILE)) out.push('a11y-expected.json is missing: run with --write-expected once and read what it records');
    for (const id of missing) out.push(`not walked: ${id} (a11y-expected.json lists it): something stopped opening or went away`);
    for (const id of added) out.push(`walked ${id}, which a11y-expected.json does not list: add it with --write-expected and read the diff`);
  } else {
    const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
    const nothing = Object.fromEntries(Object.entries(opensNothing).map(([r, l]) => [r, [...new Set(l)].sort()]));
    writeFileSync(EXPECT_FILE, `${JSON.stringify({ about: expected.about, walked: [...walked].sort(), opensNothing: sorted(nothing), pressed: sorted(pressedOn) }, null, 2)}\n`);
    console.log(`wrote ${EXPECT_FILE}: ${walked.size} walks (${added.length} added, ${missing.length} dropped)`);
    for (const id of added) console.log(`  + ${id}`);
    for (const id of missing) console.log(`  - ${id}`);
  }

  // Allowlist entries no longer seen are named, so the list shrinks with the findings.
  const stale = [];
  for (const [rule, entry] of Object.entries(allow.rules)) for (const w of entry.where ?? []) if (!seenMinor.has(`${w}\t${rule}`)) stale.push(`${w} ${rule}`);
  for (const [rule, entry] of Object.entries(desktopOnly)) for (const w of entry.where ?? []) if (!seenDesktopOnly.has(`${w}\t${rule}`)) stale.push(`${w} ${rule} (desktopOnly)`);
  if (WRITE_ALLOW) {
    const rules = {};
    for (const [key, v] of [...seenMinor.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      rules[v.id] ??= { impact: v.impact, why: allow.rules[v.id]?.why ?? 'TODO: why this finding stays', where: [] };
      rules[v.id].where.push(key.split('\t')[0]);
    }
    // `desktopOnly` is written back as it is: it lists serious findings, which this rewrite never adds.
    writeFileSync(ALLOW_FILE, `${JSON.stringify({ about: allow.about, rules, ...(allow.desktopOnly ? { desktopOnly: allow.desktopOnly } : {}) }, null, 2)}\n`);
    console.log(`wrote ${ALLOW_FILE}: ${seenMinor.size} findings under ${Object.keys(rules).length} rules`);
  }

  for (const line of out) console.log(`  ${line}`);
  if (stale.length && !WRITE_ALLOW && !ONLY) console.log(`  (allowlisted, no longer seen; drop with --write-allowlist: ${stale.join('; ')})`);
  const secs = Math.round((Date.now() - started) / 1000);
  console.log(`a11y: axe on ${counts.axeDraws} route draws (${routes.length} routes at 1280 and 320, light and dark) and with ${counts.overlays} overlays open; ${counts.moderate} minor or moderate findings, all allowlisted unless listed above; ${counts.undecided} contrast results axe left undecided, measured; reflow on ${counts.reflowRoutes} route draws; ${counts.keyboard} keyboard flows; ${counts.rings} focus rings; ${counts.motion} reduced-motion pages; ${walked.size} walks by id, as a11y-expected.json lists them unless listed above; ${out.length} problems; ${secs}s${ONLY ? `; ${SCOPE_NOTE(ONLY)}` : ''}`);
  failed = out.length > 0;
} catch (e) {
  console.error(e.stack ?? e.message);
} finally {
  await browser?.close();
  server?.close();
}
process.exit(failed ? 1 : 0);
