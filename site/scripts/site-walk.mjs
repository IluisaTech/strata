/**
 * The route walk the site's browser checks share (`verify-previews`, `verify-pixels`): find Playwright, serve a
 * built site, list the component routes from the Overview, go to a route and wait until it holds still.
 *
 * A built site is any directory with the site's `index.html` and `assets/`: `site/dist`, or a saved build of an
 * earlier release (the pixel baseline). Each build gets its own HTTP server on its own free port.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';

/** Playwright: `$STRATA_PLAYWRIGHT` (a path to a `playwright` package) first, then the site's dev dependency. */
export function playwright() {
  const require = createRequire(import.meta.url);
  const tries = [process.env.STRATA_PLAYWRIGHT, 'playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch { /* next */ } }
  throw new Error('no Playwright found for the site check: run `npm install` (the site lists playwright@1.63.0), or set STRATA_PLAYWRIGHT to a `playwright` package directory');
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.md': 'text/markdown', '.txt': 'text/plain', '.woff2': 'font/woff2', '.png': 'image/png' };

/**
 * Answers one request for a file of a built site at `root`; unknown paths get `index.html` (the site routes by
 * hash). It sends a content length and serves a `Range` request (206, or 416 past the end), as a static host
 * does: a module worker (`.mjs`) loads only with a JavaScript type, and a PMTiles basemap reads its archive in
 * byte ranges, so without both a map draws its error state instead of the map.
 */
export function serveFile(root, req, res) {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const p = join(root, path);
  const file = path !== '/' && p.startsWith(root) && existsSync(p) && statSync(p).isFile() ? p : join(root, 'index.html');
  const body = readFileSync(file);
  const head = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'accept-ranges': 'bytes' };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2])) {
    const size = body.length;
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) { res.writeHead(416, { 'content-range': `bytes */${size}` }); res.end(); return; }
    res.writeHead(206, { ...head, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
    res.end(body.subarray(start, end + 1));
    return;
  }
  res.writeHead(200, { ...head, 'content-length': body.length });
  res.end(body);
}

/** Throws unless `dir` holds a built site. */
export function assertBuilt(dir, what = dir) {
  if (!existsSync(join(dir, 'index.html'))) throw new Error(`${what} is not a built site (no index.html in ${dir}): run \`npm run build\` first`);
}

/** Serves a built site on 127.0.0.1 at a free port; unknown paths get `index.html` (the site routes by hash). */
export async function serveDist(dir) {
  const root = resolve(dir);
  assertBuilt(root);
  const server = createServer((req, res) => serveFile(root, req, res));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((r) => server.close(() => r())) };
}

/** Runs in the page: the slugs of every component that has an Overview tile, in navigation order. */
export function listSlugs() {
  return [...document.querySelectorAll('nav a[href^="#/"]')].map((a) => a.getAttribute('href').slice(2))
    .filter((s) => s && document.querySelector(`[data-overview-tile="${s}"]`));
}

/**
 * The selector that says a route has drawn: the Overview's tiles, a component page, or a parity matrix page
 * (`parity/<slug>`, or `parity` for its index).
 */
export const routeReady = (slug) => {
  if (!slug) return '[data-overview] [data-tile-picture]';
  if (slug === 'parity' || slug.startsWith('parity/')) return `[data-parity-page="${slug.split('/')[1] ?? 'index'}"]`;
  return `[data-component-page="${slug}"]`;
};

/** True when `dir` is a build made with the parity matrix routes (`VITE_STRATA_PARITY=1`: its lazy chunk is there). */
export function hasParity(dir) {
  const assets = join(resolve(dir), 'assets');
  return existsSync(assets) && readdirSync(assets).some((f) => /^ParityPage-.*\.js$/.test(f));
}

/** The parity matrix slugs, read from `#/parity` (only in a build `hasParity` accepts). */
export async function listParity(page) {
  await gotoRoute(page, 'parity');
  return page.evaluate(() => [...document.querySelectorAll('a[data-parity-slug]')].map((a) => a.dataset.paritySlug));
}

/** Opens the Overview in a fresh page, checks it drew in `theme`, and returns the component slugs. */
export async function openOverview(page, base, theme) {
  await page.goto(`${base}#/`);
  await page.waitForSelector(routeReady(''));
  if (await page.evaluate(() => document.documentElement.classList.contains('dark')) !== (theme === 'dark')) throw new Error(`the site did not draw in ${theme}`);
  return page.evaluate(listSlugs);
}

/** Moves a page to a route by hash and waits for it to draw (not to settle: see `settle`). */
export async function gotoRoute(page, slug) {
  await page.evaluate((h) => { location.hash = h; }, `#/${slug}`);
  await page.waitForSelector(routeReady(slug));
}

/**
 * Runs in the page: resolves once its fonts are in, every map (a kit GeoMap) has loaded its engine and drawn
 * (`data-geomap-idle="1"`: its basemap tiles arrive after the boxes stop moving), and no box in the content column
 * moves across two animation frames; false if it never holds still.
 */
export async function settle() {
  await document.fonts.ready;
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const mapsBusy = () => !!document.querySelector('[data-geomap-part="placeholder"], [data-geomap-part="canvas-root"]:not([data-geomap-idle="1"])');
  for (let i = 0; i < 600 && mapsBusy(); i++) await frame();
  const shape = () => [...document.querySelectorAll('[data-content-column] *')].map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`; }).join(';');
  let last = '';
  for (let i = 0; i < 60; i++) {
    await frame(); await frame();
    const now = shape();
    if (now === last) return true;
    last = now;
  }
  return false;
}

/**
 * Chromium flags for pixel comparison: a deterministic raster. On the default GPU path two draws of the same page
 * differ at a few rounded-corner edge pixels (up to 8/255) in about one shot in twenty; SwiftShader with whole-tile
 * raster gave zero across every run measured. `$STRATA_PIXELS_ARGS` replaces them. The baseline and the candidate
 * must be drawn with the same flags (a selftest's shared browser too).
 */
export function pixelChromiumArgs() {
  return (process.env.STRATA_PIXELS_ARGS ?? '--use-gl=swiftshader --disable-partial-raster').split(' ').filter(Boolean);
}

/**
 * The pairing key of each preview on a route, from its heading (an example's title, an overview tile's slug):
 * the heading as a slug, with `#<n>` on its second and later repeats. Both sides of a pixel comparison key their
 * previews this way, so an example added in the middle of a page pairs nothing it should not.
 */
export function previewKeys(heads) {
  const seen = new Map();
  return heads.map((h) => {
    const slug = h.replace(/[/\s]+/g, '-').toLowerCase();
    const n = (seen.get(slug) ?? 0) + 1; seen.set(slug, n);
    return n > 1 ? `${slug}#${n}` : slug;
  });
}

/**
 * Both builds' state targets for each preview, merged by DOM path (the baseline's order, then the candidate's
 * own), so a state either build would force is forced on both. Previews pair by `previewKeys` (as their
 * differences are reported), not by position: pairing by position would hand the preview after an inserted
 * example the inserted example's targets. A preview in one build only keeps its own targets. `order` is the
 * state order to keep. Returns `[a, b]`, each indexed as that build's outline.
 */
export function mergeTargets(oa, ob, order) {
  const ka = previewKeys(oa.map((p) => p.head)); const kb = previewKeys(ob.map((p) => p.head));
  const byKey = (outline, keys) => new Map(outline.map((p, i) => [keys[i], p]));
  const A = byKey(oa, ka); const B = byKey(ob, kb);
  const merge = (pa, pb) => {
    const m = new Map();
    for (const t of [...pa.targets, ...pb.targets]) { const have = m.get(t.path) ?? new Set(); t.states.forEach((x) => have.add(x)); m.set(t.path, have); }
    return [...m].map(([path, set]) => ({ path, states: order.filter((x) => set.has(x)) }));
  };
  const a = oa.map((p, i) => (B.has(ka[i]) ? merge(p, B.get(ka[i])) : p.targets));
  const b = ob.map((p, i) => (A.has(kb[i]) ? merge(A.get(kb[i]), p) : p.targets));
  return [a, b];
}
