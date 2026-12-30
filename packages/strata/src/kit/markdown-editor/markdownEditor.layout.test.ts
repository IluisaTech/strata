/**
 * A document's layout, measured in real Chromium against `MarkdownEditor.css` and the shell's own columns
 * (`documentColumns`); jsdom has no layout, so these are the only checks of where things are drawn.
 *
 *  - **A comment's composer is an editor of its own.** It sits in a card inside the document, and the document's
 *    rules (the toolbar-height top padding, the page's minimum height, its five columns) must not reach it: its
 *    text fills the card, a line of padding above it.
 *  - **The outline and the rail hug the edges** (as Word and Google Docs): the outline a page gutter in from the
 *    start edge, the rail a page gutter in from the end edge, at two widths; the measure stays its width, centred
 *    between them, so a wider window widens the space either side of it. Right-to-left mirrors it.
 *
 * Planted controls: the document's rules without their scope (the composer squeezed into a column of the
 * document), and the previous columns (outline and rail floating in toward the text); each must be caught.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { documentColumns } from './documentColumns';

const require = createRequire(import.meta.url);
const CSS = readFileSync(join(__dirname, 'MarkdownEditor.css'), 'utf8');
const GUTTER = readFileSync(join(__dirname, '..', '..', '..', 'css', 'strata.css'), 'utf8').match(/--page-gutter:\s*([^;]+);/)![1];
const OUTLINE = 184;
const RAIL = 272;
const SCOPE = ':not(.strata-md-editor .strata-md-editor *)';
/** The columns before the outline and the rail moved to the edges (each floated in beside the measure). */
const OLD_COLUMNS = `minmax(${OUTLINE}px, 1fr) minmax(0, var(--strata-md-measure, 44rem)) minmax(${RAIL}px, 1fr)`;

type Page = { setContent: (h: string) => Promise<void>; evaluate: <T>(fn: string) => Promise<T>; setViewportSize: (s: { width: number; height: number }) => Promise<void>; close: () => Promise<void> };
let browser: { newPage: (o: object) => Promise<Page>; close: () => Promise<void> };

beforeAll(async () => {
  const { chromium } = require('playwright');
  browser = await chromium.launch();
}, 60_000);
afterAll(async () => { await browser?.close(); });

interface Measured {
  box: { left: number; right: number };
  outline: { left: number; right: number };
  text: { left: number; right: number };
  rail: { left: number; right: number };
  composer: { left: number; right: number; padTop: number };
  card: { left: number; right: number };
  gutter: number;
}

/** A document with its outline and rail docked and a reply composer open in a card, as the shell draws it. */
async function measure(width: number, o: { css?: string; columns?: string; dir?: 'ltr' | 'rtl' } = {}): Promise<Measured> {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const columns = o.columns ?? documentColumns(OUTLINE, RAIL);
  await page.setContent(`<!doctype html><html dir="${o.dir ?? 'ltr'}"><head><style>
    :root { --page-gutter: ${GUTTER}; --strata-md-rows: 4; }
    body { margin: 0; font: 16px/1.5 sans-serif; }
    ${o.css ?? CSS}
  </style></head><body>
    <div class="strata-md-editor strata-md-rich" data-variant="document" id="doc">
      <div class="strata-md-editor__panes" data-outline data-rail style="grid-template-columns: ${columns}">
        <nav class="strata-md-outline" id="outline"><ol class="strata-md-outline__list"><li><button class="strata-md-outline__item">Plan</button></li></ol></nav>
        <div class="strata-md-editor__write" data-rail><div class="ProseMirror" id="text"><p>The quick brown fox.</p></div></div>
        <aside class="strata-md-rail" id="rail" style="height: 400px"><div data-rail-card id="card" style="padding: 8px">
          <div class="strata-md-editor strata-md-rich"><div class="strata-md-editor__box"><div class="strata-md-editor__panes">
            <div class="strata-md-editor__write"><div class="ProseMirror" id="composer"><p>Thanks, noted.</p></div></div>
          </div></div></div>
        </div></aside>
      </div>
    </div>
  </body></html>`);
  const m = await page.evaluate<Measured>(`(() => {
    const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { left: Math.round(b.left), right: Math.round(b.right) }; };
    const probe = document.createElement('div'); probe.style.width = 'var(--page-gutter)'; document.body.append(probe);
    const gutter = Math.round(probe.getBoundingClientRect().width); probe.remove();
    return { box: r('doc'), outline: r('outline'), text: r('text'), rail: r('rail'), card: r('card'),
      composer: { ...r('composer'), padTop: parseFloat(getComputedStyle(document.getElementById('composer')).paddingTop) }, gutter };
  })()`);
  await page.close();
  return m;
}

/** The checks, as messages (none: it holds). */
function edgeProblems(m: Measured, dir: 'ltr' | 'rtl' = 'ltr'): string[] {
  const out: string[] = [];
  const [startGap, endGap] = dir === 'ltr' ? [m.outline.left - m.box.left, m.box.right - m.rail.right] : [m.box.right - m.outline.right, m.rail.left - m.box.left];
  if (Math.abs(startGap - m.gutter) > 1) out.push(`outline ${startGap}px from the start edge, not the page gutter (${m.gutter}px)`);
  if (Math.abs(endGap - m.gutter) > 1) out.push(`rail ${endGap}px from the end edge, not the page gutter (${m.gutter}px)`);
  const [inner0, inner1] = dir === 'ltr' ? [m.outline.right, m.rail.left] : [m.rail.right, m.outline.left];
  const before = m.text.left - inner0;
  const after = inner1 - m.text.right;
  if (Math.abs(before - after) > 1) out.push(`measure not centred between the outline and the rail (${before}px / ${after}px)`);
  if (Math.abs(m.text.right - m.text.left - 704) > 1) out.push(`measure ${m.text.right - m.text.left}px, not 44rem`);
  return out;
}
function composerProblems(m: Measured): string[] {
  const out: string[] = [];
  if (m.composer.right - m.composer.left < m.card.right - m.card.left - 16 - 4) out.push(`composer ${m.composer.right - m.composer.left}px wide in a ${m.card.right - m.card.left}px card`);
  if (m.composer.padTop > 16) out.push(`composer has ${m.composer.padTop}px above its text (the document's toolbar room)`);
  return out;
}

describe('a document, laid out (Chromium)', () => {
  it('a reply composer in a card is laid out as its own editor, not as the document', async () => {
    expect(composerProblems(await measure(1280))).toEqual([]);
  }, 30_000);

  it('planted: the document\'s rules without their scope reach the composer, and are caught', async () => {
    const leaky = await measure(1280, { css: CSS.split(SCOPE).join('') });
    expect(composerProblems(leaky).length).toBeGreaterThan(0);
  }, 30_000);

  it.each([1280, 1920])('at %ipx the outline and the rail hug the edges, the measure centred between them', async (w) => {
    const m = await measure(w);
    expect(edgeProblems(m)).toEqual([]);
  }, 30_000);

  it('a wider window widens the space beside the measure, not the measure', async () => {
    const [a, b] = [await measure(1280), await measure(1920)];
    expect(b.text.right - b.text.left).toBe(a.text.right - a.text.left);
    expect(b.text.left - b.outline.right).toBeGreaterThan(a.text.left - a.outline.right);
    expect(b.rail.left - b.text.right).toBeGreaterThan(a.rail.left - a.text.right);
  }, 30_000);

  it('right to left mirrors it', async () => {
    expect(edgeProblems(await measure(1440, { dir: 'rtl' }), 'rtl')).toEqual([]);
  }, 30_000);

  it('planted: the previous columns (outline and rail beside the text) are caught at 1920', async () => {
    const was = CSS
      .replace('grid-column: 1; margin-inline-start: var(--page-gutter, 1rem);', 'grid-column: 1;')
      .replace('grid-column: 3;', 'grid-column: 2;')
      .replace('grid-column: 5; margin-inline-end: var(--page-gutter, 1rem);', 'grid-column: 3; max-width: 22rem;')
      .replace('justify-self: stretch; max-height', 'justify-self: end; width: min(100%, 15rem); max-height');
    expect(was).not.toBe(CSS);
    const old = await measure(1920, { columns: OLD_COLUMNS, css: was });
    expect(edgeProblems(old).length).toBeGreaterThan(0);
  }, 30_000);
});
