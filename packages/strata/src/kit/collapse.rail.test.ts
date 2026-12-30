/**
 * The collapse rail: every row and pane component rendered in containers of
 * every `COLLAPSE_RAIL_WIDTHS` width (320–1280 px) inside a 1280 px viewport,
 * in real Chromium, light and dark. It fails on
 *
 *  - **overflow**: an element outside its container (scrollable or clipped
 *    content excepted), or a container that scrolls sideways;
 *  - **clipped focus**: a control whose focus ring (outline plus offset) is
 *    cut by an ancestor that clips;
 *  - **a folded primary**: the case's primary (the primary action, the
 *    selected tab, the page crumb, the pressed chip, the pane's name) not on
 *    screen in the row;
 *  - **a squeezed item**: an item of a folding row (`[data-fold-key]`)
 *    drawn narrower than its one-line width, so its label wraps or is cut
 *    where it should have folded;
 *  - **instability**: stepping a strip of rows narrower and wider, the number
 *    folded must move one way only, and a width held still must not change it.
 *
 * Four planted negative controls (inline styles, no kit) must each be
 * caught by their check, so a check that silently passes everything fails
 * the rail.
 *
 * Needs the built sheet (`dist/css/styles.css`, `npm run build`) and
 * Playwright's Chromium. `COLLAPSE_RAIL_SHOTS=<dir>` also writes a shot of
 * each component at three widths, light and dark.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const ROOT = join(__dirname, '..', '..');
const SHEET = join(ROOT, 'dist', 'css', 'styles.css');
const FIXTURE = join(__dirname, 'testutil', 'collapseRail.fixture.tsx');

type Browser = { newPage: (o: object) => Promise<Page>; close: () => Promise<void> };
type Page = {
  setContent: (html: string, o?: object) => Promise<void>;
  evaluate: <T>(fn: string | ((arg: never) => T), arg?: unknown) => Promise<T>;
  waitForFunction: (fn: string, arg?: unknown, o?: object) => Promise<unknown>;
  screenshot: (o: object) => Promise<Buffer>;
  locator: (s: string) => { screenshot: (o: object) => Promise<Buffer> };
  close: () => Promise<void>;
};

let browser: Browser;
let html = '';

async function bundle(): Promise<string> {
  const esbuild = require('esbuild');
  const out = await esbuild.build({
    entryPoints: [FIXTURE], bundle: true, write: false, format: 'iife', jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'silent', target: 'es2020',
  });
  return out.outputFiles[0].text;
}

beforeAll(async () => {
  if (!existsSync(SHEET)) throw new Error(`collapse rail: ${SHEET} is missing; run npm run build first`);
  const css = readFileSync(SHEET, 'utf8');
  const js = await bundle();
  html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style>`
    + '<style>body{margin:0}</style></head><body><div id="root"></div>'
    + `<script>${js.replace(/<\/script/g, '<\\/script')}</script></body></html>`;
  const { chromium } = require('playwright');
  browser = await chromium.launch();
}, 120_000);

afterAll(async () => { await browser?.close(); });

async function open(theme: 'light' | 'dark', cfg: object = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.setContent(
    html.replace('<html>', `<html class="${theme === 'dark' ? 'dark' : ''}">`)
      .replace('<div id="root">', `<script>window.__RAIL=${JSON.stringify(cfg)}</script><div id="root">`),
  );
  await page.waitForFunction('!!document.querySelector("#root main")');
  await settle(page);
  return page;
}

/** Two frames: the shared ResizeObserver fires, the plan renders, the layout is read again. */
const settle = (page: Page) => page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))');

/** The checks, run in the page. Each returns the failures for one case. */
const CHECKS = String.raw`
window.__visible = (el) => {
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return false;
  for (let n = el; n; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (s.display === 'none' || s.visibility === 'hidden' || n.hidden) return false;
    if (n.getAttribute && n.getAttribute('role') === 'menu') return false;
  }
  return true;
};
window.__clips = (s) => ['hidden', 'clip', 'auto', 'scroll'].some((v) => s.overflowX === v || s.overflowY === v);
window.__overflow = (box) => {
  const out = [];
  const b = box.getBoundingClientRect();
  if (box.scrollWidth > box.clientWidth + 1) out.push('scrolls sideways (' + box.scrollWidth + ' > ' + box.clientWidth + ')');
  for (const el of box.querySelectorAll('*')) {
    if (!window.__visible(el)) continue;
    let clipped = false;
    for (let n = el.parentElement; n && n !== box; n = n.parentElement) if (window.__clips(getComputedStyle(n))) { clipped = true; break; }
    if (clipped) continue;
    const r = el.getBoundingClientRect();
    if (r.left < b.left - 0.5 || r.right > b.right + 0.5) { out.push('outside: ' + el.tagName.toLowerCase() + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24) + '" ' + Math.round(r.left - b.left) + '..' + Math.round(r.right - b.left) + ' of ' + Math.round(b.width)); }
  }
  return out;
};
window.__focus = (box) => {
  const out = [];
  const ctl = box.querySelectorAll('button:not([disabled]), a[href], input, [tabindex="0"]');
  for (const el of ctl) {
    if (!window.__visible(el)) continue;
    el.focus({ focusVisible: true });
    if (document.activeElement !== el) continue;
    const s = getComputedStyle(el);
    const ring = s.outlineStyle === 'none' ? 0 : (parseFloat(s.outlineWidth) || 0) + (parseFloat(s.outlineOffset) || 0);
    const r = el.getBoundingClientRect();
    const need = { l: r.left - Math.max(0, ring), r: r.right + Math.max(0, ring), t: r.top - Math.max(0, ring), b: r.bottom + Math.max(0, ring) };
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      const ns = getComputedStyle(n);
      if (!window.__clips(ns)) continue;
      const c = n.getBoundingClientRect();
      const x = ns.overflowX !== 'visible', y = ns.overflowY !== 'visible';
      if ((x && (need.l < c.left - 0.5 || need.r > c.right + 0.5)) || (y && (need.t < c.top - 0.5 || need.b > c.bottom + 0.5))) {
        out.push('focus ring of ' + el.tagName.toLowerCase() + ' "' + (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24) + '" cut by ' + n.tagName.toLowerCase() + '.' + String(n.className).split(' ')[0]);
        break;
      }
    }
    el.blur();
  }
  return out;
};
window.__primary = (box) => {
  const name = box.dataset.primary;
  const hit = [...box.querySelectorAll('*')].some((el) => window.__visible(el)
    && (el.textContent.trim() === name || el.getAttribute('aria-label') === name));
  return hit ? [] : ['primary "' + name + '" not on screen'];
};
window.__squeeze = (box) => {
  const out = [];
  for (const el of box.querySelectorAll('[data-fold-key]')) {
    if (!window.__visible(el)) continue;
    const drawn = el.getBoundingClientRect().width;
    const prev = [el.style.width, el.style.maxWidth, el.style.flex, el.style.whiteSpace];
    el.style.width = 'max-content'; el.style.maxWidth = 'none'; el.style.flex = 'none'; el.style.whiteSpace = 'nowrap';
    const natural = el.getBoundingClientRect().width;
    [el.style.width, el.style.maxWidth, el.style.flex, el.style.whiteSpace] = prev;
    if (drawn < natural - 1) out.push('squeezed: "' + (el.textContent || '').trim().slice(0, 24) + '" ' + Math.round(drawn) + ' < ' + Math.round(natural));
  }
  return out;
};
window.__check = (box) => ({ overflow: window.__overflow(box), focus: window.__focus(box), primary: window.__primary(box), squeeze: window.__squeeze(box) });
`;

type Result = { case: string; w: number; plant?: string; overflow: string[]; focus: string[]; primary: string[]; squeeze: string[] };

async function runChecks(page: Page): Promise<Result[]> {
  await page.evaluate(CHECKS);
  return page.evaluate(`[...document.querySelectorAll('[data-case]')].map((box) => ({ case: box.dataset.case, w: Number(box.dataset.w), plant: box.dataset.plant, ...window.__check(box) }))`);
}

for (const theme of ['light', 'dark'] as const) {
  describe(`collapse rail (${theme})`, () => {
    let results: Result[] = [];
    let page: Page;
    beforeAll(async () => { page = await open(theme); results = await runChecks(page); }, 120_000);
    afterAll(async () => { await page?.close(); });

    it('renders every case at every width', () => {
      expect(results.filter((r) => !r.plant).length).toBe(8 * 10);
    });
    it('no case overflows its container', () => {
      expect(results.filter((r) => !r.plant && r.overflow.length).map((r) => `${r.case}@${r.w}: ${r.overflow.join('; ')}`)).toEqual([]);
    });
    it('no focus ring is clipped', () => {
      expect(results.filter((r) => !r.plant && r.focus.length).map((r) => `${r.case}@${r.w}: ${r.focus.join('; ')}`)).toEqual([]);
    });
    it('the primary never folds', () => {
      expect(results.filter((r) => !r.plant && r.primary.length).map((r) => `${r.case}@${r.w}: ${r.primary.join('; ')}`)).toEqual([]);
    });
    it('no item of a folding row is squeezed (it folds instead)', () => {
      expect(results.filter((r) => !r.plant && r.squeeze.length).map((r) => `${r.case}@${r.w}: ${r.squeeze.join('; ')}`)).toEqual([]);
    });
    it('each planted negative control is caught by its check', () => {
      const plants = results.filter((r) => r.plant);
      expect(plants.map((r) => [r.case, (r[r.plant as 'overflow' | 'focus' | 'primary' | 'squeeze'] ?? []).length > 0])).toEqual([
        ['plant-nowrap', true], ['plant-primary-in-menu', true], ['plant-squeeze', true], ['plant-clip', true],
      ]);
    });
    it('panes dock at 720 px and up, and are a button below', async () => {
      const state = await page.evaluate<Array<[string, number, boolean]>>(`[...document.querySelectorAll('[data-case="pane"],[data-case="split"]')].map((b) => [b.dataset.case, Number(b.dataset.w), !!b.querySelector('[data-pane-sheet]')])`);
      expect(state.filter(([, w, sheet]) => sheet !== (w < 720)).map(([c, w, sheet]) => `${c}@${w}: ${sheet ? 'folded' : 'docked'}`)).toEqual([]);
    });
  });
}

describe('collapse rail: stability', () => {
  it('folds one way while narrowing, one way while widening, and holds still at a fixed width', async () => {
    const page = await open('light', { cases: [], plants: false });
    const read = () => page.evaluate<number[]>(`[...document.querySelectorAll('#strip [data-strip]')].map((s) => { const r = s.querySelector('[data-folded]'); return r ? Number(r.getAttribute('data-folded')) : -1; })`);
    // A row whose own layout reflowed in a step (a filter wrapping to its own
    // line, a heading's actions dropping under the title) was handed a new
    // slot, so its fold may move against the resize there, once; the hold
    // check below is what proves it does not flicker.
    const heights = () => page.evaluate<number[]>(`[...document.querySelectorAll('#strip [data-strip]')].map((s) => Math.round(s.getBoundingClientRect().height))`);
    const setW = async (w: number) => { await page.evaluate(`document.getElementById('strip').style.width = '${w}px'`); await settle(page); };
    const errors: string[] = [];
    const reflows: string[] = [];
    let prev = await read();
    let prevH = await heights();
    const first = prev;
    expect(prev.every((n) => n >= 0)).toBe(true);
    for (let w = 1200; w >= 300; w -= 3) {
      await setW(w);
      const now = await read();
      const h = await heights();
      now.forEach((n, i) => { if (n < prev[i] && h[i] !== prevH[i]) reflows.push(`narrowing ${w}: strip ${i}`); else if (n < prev[i]) errors.push(`narrowing to ${w}: strip ${i} unfolded ${prev[i]} -> ${n}`); });
      prev = now; prevH = h;
    }
    for (let w = 300; w <= 1200; w += 3) {
      await setW(w);
      const now = await read();
      const h = await heights();
      now.forEach((n, i) => { if (n > prev[i] && h[i] !== prevH[i]) reflows.push(`widening ${w}: strip ${i}`); else if (n > prev[i]) errors.push(`widening to ${w}: strip ${i} folded ${prev[i]} -> ${n}`); });
      prev = now; prevH = h;
    }
    // Held still on every width the strip just crossed a fold at: five more frames change nothing.
    for (const w of [327, 330, 333, 480, 517, 640, 777]) {
      await setW(w);
      const a = await read();
      for (let k = 0; k < 5; k += 1) await settle(page);
      const b = await read();
      if (a.join() !== b.join()) errors.push(`at ${w}: ${a.join()} -> ${b.join()} with no resize`);
    }
    // Back at full width, the strip is as it started.
    await setW(1200);
    expect(await read()).toEqual(first);
    expect(errors).toEqual([]);
    // A reflow hands a row a new slot once per pass, never back and forth.
    for (const k of [0, 1, 2, 3, 4]) expect(reflows.filter((r) => r.endsWith(`strip ${k}`)).length).toBeLessThanOrEqual(2);
    await page.close();
  }, 300_000);
});

describe('collapse rail: shots', () => {
  const dir = process.env.COLLAPSE_RAIL_SHOTS;
  it.skipIf(!dir)('writes each component at three widths, light and dark', async () => {
    mkdirSync(dir!, { recursive: true });
    for (const theme of ['light', 'dark'] as const) {
      const page = await open(theme, { widths: [360, 640, 1120], plants: false, strip: false });
      for (const c of ['toolbar', 'tabs', 'breadcrumbs', 'chips', 'heading', 'pane', 'split']) {
        for (const w of [360, 640, 1120]) {
          await page.locator(`[data-case="${c}"][data-w="${w}"]`).screenshot({ path: join(dir!, `${c}-${w}-${theme}.png`) });
        }
      }
      await page.close();
    }
  }, 300_000);
});
