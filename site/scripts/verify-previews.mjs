#!/usr/bin/env node
/**
 * Every Overview tile and every component page's live preview, drawn at 1280 px
 * in light and dark, checked for the breaks a person sees at a glance:
 *
 *  - **overflow:** a render's text or a control reaching past its tile or stage;
 *  - **spill:** a line of text running past its own box, into what sits beside it
 *    (a number under a chart's line);
 *  - **wrapped buttons:** a row of two or more buttons whose buttons sit on more
 *    than one line (a button pair staggered under itself);
 *  - **unstable:** a tile, or a page, whose layout keeps changing after it settled;
 *  - **not drawn:** a map that shows its "could not be drawn" state instead of the map.
 *
 * Runs on the built site (`npm run build` first), offline, in Playwright's
 * Chromium: a real browser, so resize observers and animation frames run as they
 * do for a person. Before each page is measured it waits for its fonts and for
 * its layout to hold still (two animation frames in which no box moves). It
 * then watches every Overview tile for 2 s: a fitting scale or a tile's drawn
 * box that still changes after the page settled is a fourth problem,
 * **unstable** (a tile that redraws for ever).
 *
 *   npm run verify:previews -w @iluisa/strata-site
 *
 * Playwright is a dev dependency of the site (`playwright@1.63.0`).
 * `$STRATA_PLAYWRIGHT` (a path to a `playwright` package) overrides it. Its
 * Chromium is installed once per machine: `npx playwright install chromium`.
 *
 * Previews drawn in their own document (`IsolatedFrame`, a whole page) are
 * counted and skipped: their own page owns their layout. Every problem is
 * printed (theme, component, preview, what, and its measurements) before the
 * summary line; any problem fails the run.
 */
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openOverview, gotoRoute, playwright, serveDist, settle } from './site-walk.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIST = resolve(HERE, '../dist');
if (!existsSync(join(DIST, 'index.html'))) { console.error('site/dist is missing: run `npm run build` first.'); process.exit(2); }

/** Runs in the page: checks one route's boxes and returns its findings. Every finding carries its measurements. */
function checkRoute({ theme, slug }) {
  const R = (e) => e.getBoundingClientRect();
  const px = (r) => `${Math.round(r.left)}..${Math.round(r.right)} x ${Math.round(r.top)}..${Math.round(r.bottom)}`;
  const name = (e) => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  const visible = (e) => { const r = R(e); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('.sr-only, details:not([open]) > :not(summary)'); };
  // The nearest ancestor (inside the box) that clips or scrolls: content it hides on purpose is not an overflow.
  // (The Overview's fitting frame clips too, but only to the tile: what it cuts off is what this looks for.)
  const clippedInside = (e, box) => { for (let p = e.parentElement; p && p !== box; p = p.parentElement) { if (p.hasAttribute('data-fit-scale')) continue; const cs = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX + cs.overflowY)) return true; } return false; };
  function check(box, where, out) {
    const b = R(box);
    for (const e of box.querySelectorAll('button, input, select, textarea, a, svg, [role="meter"], [role="progressbar"]')) {
      if (!visible(e) || clippedInside(e, box)) continue;
      const r = R(e);
      if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) out.push(`${where}: overflow: ${e.tagName.toLowerCase()} "${name(e)}" at ${px(r)} past the box at ${px(b)}`);
    }
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      const el = t.parentElement;
      if (!t.textContent.trim() || !el || !visible(el) || el.closest('svg')) continue;
      const range = document.createRange(); range.selectNodeContents(t);
      const tr = range.getBoundingClientRect();
      if (!tr.width) continue;
      const text = t.textContent.trim().slice(0, 30);
      if (!clippedInside(el, box) && (tr.right > b.right + 1 || tr.left < b.left - 1)) out.push(`${where}: overflow: text "${text}" at ${px(tr)} past the box at ${px(b)}`);
      // Spill: the text runs past its own element, which does not clip it.
      let own = el; while (own !== box && getComputedStyle(own).display === 'inline') own = own.parentElement;
      const er = R(own); const cs = getComputedStyle(own);
      if (own !== box && cs.overflowX === 'visible' && tr.right > er.right + 1.5) out.push(`${where}: spill: text "${text}" ends at ${Math.round(tr.right)}, ${Math.round(tr.right - er.right)} px past its box at ${px(er)}`);
    }
    // Wrapped buttons: a row (a flex container) with two or more buttons on different lines.
    for (const row of box.querySelectorAll('*')) {
      const cs = getComputedStyle(row);
      if (!cs.display.includes('flex') || cs.flexDirection.startsWith('column')) continue;
      const btns = [...row.children].filter((c) => visible(c) && (c.matches('button, a[role="button"], [data-button]') || (c.children.length === 1 && c.firstElementChild.matches('button'))));
      if (btns.length < 2) continue;
      // On different lines: one button starts below where another ends (sizes may differ on one line).
      const rs = btns.map(R);
      if (rs.some((a) => rs.some((c) => c.top >= a.bottom - 1))) out.push(`${where}: wrapped buttons: ${btns.map((x, i) => `${name(x)} at ${px(rs[i])}`).join(' / ')}`);
    }
    // Not drawn: a map that drew its error state (the kit's "could not be drawn" message) instead of the map.
    for (const m of box.querySelectorAll('[data-geomap="root"]')) {
      if (/could not be drawn/.test(m.textContent)) out.push(`${where}: not drawn: a map shows "${m.textContent.replace(/\s+/g, ' ').trim().slice(0, 120)}"`);
    }
  }
  const out = []; let tiles = 0; let previews = 0; let frames = 0;
  if (!slug) {
    for (const t of document.querySelectorAll('[data-tile-picture]')) { tiles++; check(t, `${theme} overview, ${t.closest('[data-overview-tile]').dataset.overviewTile} tile`, out); }
  } else {
    for (const p of document.querySelectorAll('[data-content-column] [data-preview]')) {
      if (p.querySelector('iframe')) { frames++; continue; }
      const head = p.closest('section')?.querySelector('[data-section-header] :is(h2, h3, h4)')?.textContent?.trim() ?? 'preview';
      previews++; check(p, `${theme} ${slug}, "${head}"`, out);
    }
  }
  return { tiles, previews, frames, out };
}

/**
 * Runs in the page: watches every Overview tile for about 2 s after the page has settled. A tile whose
 * fitting scale or drawn box changes after that is unstable (a fit that flips between two scales
 * redraws the tile for ever), whatever either state looks like on its own.
 */
async function watchTiles({ theme, ms }) {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const read = () => new Map([...document.querySelectorAll('[data-overview-tile]')].map((t) => {
    const fit = t.querySelector('[data-fit-scale]');
    const inner = fit?.firstElementChild;
    const r = (inner ?? t).getBoundingClientRect();
    return [t.dataset.overviewTile, `scale ${fit?.dataset.fitScale ?? '-'}, box ${Math.round(r.width)}x${Math.round(r.height)}`];
  }));
  const first = read();
  const changes = new Map();
  const start = performance.now();
  let frames = 0;
  while (performance.now() - start < ms) {
    await frame(); frames++;
    for (const [slug, now] of read()) {
      if (now === first.get(slug)) continue;
      const c = changes.get(slug) ?? { from: first.get(slug), to: new Set(), n: 0 };
      if (!c.to.has(now)) c.n++;
      c.to.add(now); changes.set(slug, c);
    }
  }
  return [...changes].map(([slug, c]) => `${theme} overview, ${slug} tile: unstable: settled at ${c.from}, then ${[...c.to].join(' / ')} within ${ms} ms (${frames} frames)`);
}

const server = await serveDist(DIST);
const base = server.url;
let failed = true;
let browser;
try {
  browser = await playwright().chromium.launch();
  const total = { tiles: 0, previews: 0, frames: 0, out: [] };
  let routes = 0;
  for (const theme of ['light', 'dark']) {
    // A fresh page per theme: the site follows the system scheme, so each theme is drawn from mount.
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme });
    const page = await context.newPage();
    const slugs = await openOverview(page, base, theme);
    routes = slugs.length;
    for (const slug of ['', ...slugs]) {
      await gotoRoute(page, slug);
      const still = await page.evaluate(settle);
      const r = await page.evaluate(checkRoute, { theme, slug });
      total.tiles += r.tiles; total.previews += r.previews; total.frames += r.frames; total.out.push(...r.out);
      if (!slug) total.out.push(...await page.evaluate(watchTiles, { theme, ms: 2000 }));
      else if (!still) total.out.push(`${theme} ${slug}: unstable: the page's layout never held still for two frames`);
    }
    await context.close();
  }
  for (const line of total.out) console.log(`  ${line}`);
  console.log(`previews: ${total.tiles} overview tiles and ${total.previews} component-page previews checked across ${routes} components in light and dark (${total.frames} drawn in their own document, skipped); ${total.out.length} problems`);
  failed = total.out.length > 0;
} catch (e) {
  console.error(e.message);
} finally {
  await browser?.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
