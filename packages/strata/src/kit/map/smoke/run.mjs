#!/usr/bin/env node
/**
 * GeoMap's real-browser smoke: build the smoke page with Vite, serve it on
 * 127.0.0.1 (with Range, as an object store would), and drive Chromium
 * (Playwright, WebGL on SwiftShader) through four cases: no basemap and the
 * local PMTiles fixture, light and dark. Each case checks:
 *   - the canvas draws (pixels other than the background), named and described;
 *   - the features in view are buttons (≤ 50) and the key has a row per class;
 *   - no request leaves the page's origin, and the archive is read by range;
 *   - no page error.
 * Then the keyboard: Tab to the surface, `=` zooms (the buttons move), Tab to
 * a feature button, Escape back to the surface; a cluster button zooms in; a
 * feature button chooses. Slice 2 adds two scenes, light and dark:
 *   - `network` (heatmap, lines, points, a time slider): a dash per line
 *     category in the key, the heat bar, the hollow-ring row; line buttons;
 *     the slider by keyboard (Home, End) with the description following;
 *     Play to the end under reduced motion; the controls (fit, zoom, the edge
 *     pans shown on focus) after the feature buttons in Tab order; heat
 *     points named from zoom 8;
 *   - `height` (an extrusion with time): tilted, a button per area, the key's
 *     height note, and the drawing changes with the step.
 * The shipped world basemap (`basemap=world`): the whole world and Europe,
 * light and dark (land and sea both drawn, tiles read by range from the
 * world archive, "Natural Earth" credited), the three scenes on it, and
 * the site's "Sites by state" example and overview tile (`scene=sites|tile`).
 * Phase 2 (data loading + 3D): the `symbol-height-anchor` proof on bare
 * MapLibre; a fake bbox API (`scene=live|air`): load for the view, motion
 * between fixes, no flash while the next view loads, a failure with Retry,
 * 3D view, the compass (drag turns and tilts, a click resets), Shift+arrows,
 * Follow said and ended by a pan; full screen and back; raised arcs; the
 * globe; the zoom-range chip; reduced motion; and 10k planes at 1 Hz (perf,
 * reported in `perf.json`, not gated).
 * Find and the dense click (`--find` runs only these): Find by a registration
 * chooses the flight and moves the map to it, by keyboard, with Follow next,
 * and says the flight's values; the hidden in-view summary; 2000 live
 * planes with no buttons: clicks over the map choose one, or open the menu
 * that lists the ones there, and the menu's pick lands focus on the map.
 * Points by density (`--points` runs only these): 10k live planes over the
 * world (density), at mid zoom (bubbles or dots) and close (markers, named
 * without overlaps); following; no table and no ⋯ on screen (the ⋯ comes only
 * with the app's actions); fps at 10k flat and raised (reported, not gated).
 * Areas by id (`--areas` runs only these): US counties (Census 2024) by value
 * over a year, states outlined, from the PMTiles archive and, with
 * `--us-geojson <dir>` (us-counties.geojson, us-states.geojson from
 * `fixtures/make-us-areas.mjs --geojson`), from GeoJSON: first paint, the
 * bytes read, a step of the slider (feature-state only: no new request, the
 * write's ms), pan and zoom fps (reported, not gated); the pointer over an
 * area, a click opens its card, the arrow walk, Find by name, the key's
 * "No data" and unmatched rows, states below zoom 4.5 and counties above
 * (`levels=1`); shots light and dark.
 * Shots at 1280 go to `--out`.
 *
 *   node src/kit/map/smoke/run.mjs --out <dir> [--port 5757] [--phase2 | --find | --points | --areas [--us-geojson <dir>]]
 *
 * `--phase2` runs only the Phase 2 scenes.
 *
 * Starts one server and one browser and stops both, pass or fail.
 */
import { createServer } from 'node:http';
import { copyFileSync, createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG = resolve(HERE, '../../../..');
const require = createRequire(join(PKG, 'package.json'));
const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const OUT = resolve(arg('out', join(tmpdir(), 'strata-geomap-smoke')));
const PORT = Number(arg('port', '5757'));
const DIST = join(OUT, 'site');
const SHOTS = join(OUT, 'shots');
mkdirSync(SHOTS, { recursive: true });

// ---------------------------------------------------------------- build
const { build } = await import('vite');
const { compileStyles } = await import(join(PKG, 'scripts/build-styles.mjs'));
const sheet = await compileStyles({
  css: readFileSync(join(PKG, 'css/strata.css'), 'utf8'),
  preset: require(join(PKG, 'tailwind/preset.cjs')),
  content: [join(PKG, 'src/kit/**/*.tsx'), join(PKG, 'src/kit/**/*.ts')],
});
const t0 = Date.now();
await build({
  root: HERE,
  base: './',
  logLevel: 'warn',
  configFile: false,
  esbuild: { jsx: 'automatic' },
  plugins: [{
    name: 'strata-styles',
    resolveId: (id) => (id === 'virtual:strata-styles.css' ? '\0strata-styles.css' : null),
    load: (id) => (id === '\0strata-styles.css' ? sheet.css : null),
  }],
  build: { outDir: DIST, emptyOutDir: true, assetsInlineLimit: 0, reportCompressedSize: false, chunkSizeWarningLimit: 4000 },
});
console.log(`smoke: built in ${Date.now() - t0} ms`);
const US_GEOJSON = arg('us-geojson');
if (US_GEOJSON) for (const f of ['us-counties.geojson', 'us-states.geojson']) copyFileSync(join(resolve(US_GEOJSON), f), join(DIST, f));

// ---------------------------------------------------------------- serve (with Range)
const TYPES = { '.geojson': 'application/geo+json', '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.pmtiles': 'application/octet-stream' };
const ranges = [];
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  const file = join(DIST, path === '/' ? 'index.html' : path);
  if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  const size = statSync(file).size;
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
  if (m) {
    const start = Number(m[1]); const end = Math.min(size - 1, m[2] ? Number(m[2]) : size - 1);
    ranges.push({ path, start, end });
    res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1, 'accept-ranges': 'bytes' });
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes' });
  createReadStream(file).pipe(res);
});
await new Promise((ok, fail) => { server.once('error', fail); server.listen(PORT, '127.0.0.1', ok); });
const ORIGIN = `http://127.0.0.1:${PORT}`;
console.log(`smoke: serving ${DIST} on ${ORIGIN} (pid ${process.pid})`);

// ---------------------------------------------------------------- drive
const { chromium } = require('playwright');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const results = [];
const failures = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); if (!ok) failures.push(`${name}${detail ? `: ${detail}` : ''}`); };

/** Distinct colours and the share of pixels unlike the top-left one, from a PNG, decoded in the page. */
async function pixels(page, png) {
  return page.evaluate(async (b64) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    const bg = [d[0], d[1], d[2]]; const seen = new Set(); let other = 0;
    for (let i = 0; i < d.length; i += 4) {
      seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 24) other++;
    }
    return { colours: seen.size, share: other / (d.length / 4), bg };
  }, png.toString('base64'));
}

const overlayState = (page) => page.evaluate(() => [...document.querySelectorAll('[data-geomap-part="feature"],[data-geomap-part="cluster"]')].map((b) => ({ part: b.dataset.geomapPart, name: b.getAttribute('aria-label'), x: b.style.left, y: b.style.top })));

/** The hidden in-view summary (aria-describedby on the canvas), and the polite status beside it. */
const summaryText = (page) => page.$eval('[data-geomap-summary]', (e) => e.textContent).catch(() => '');
const statusText = (page) => page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((e) => e.textContent).join(' | '));
/** Nothing table-like on screen: no table, no Map | List switch, no ⋯ without actions. */
const noTableOnScreen = (page) => page.evaluate(() => !document.querySelector('[data-geomap="root"] table, [data-geomap-part="table"], [data-geomap-part="more"], [role="radio"]') && ![...document.querySelectorAll('button, [role="menuitemcheckbox"]')].some((b) => /view as table/i.test(b.textContent ?? '')));

const FIND_ONLY = process.argv.includes('--find');
const POINTS_ONLY = process.argv.includes('--points');
const LAYOUT_ONLY = process.argv.includes('--layout');
const TIMELINE_ONLY = process.argv.includes('--timeline');
const AREAS_ONLY = process.argv.includes('--areas');
const PHASE2_ONLY = process.argv.includes('--phase2') || FIND_ONLY || POINTS_ONLY || LAYOUT_ONLY || TIMELINE_ONLY || AREAS_ONLY;
const backgrounds = {};
try {
  if (!PHASE2_ONLY) {
  for (const [basemap, theme] of [['none', 'light'], ['pmtiles', 'light'], ['none', 'dark'], ['pmtiles', 'dark']]) {
    const tag = `${basemap}-${theme}`;
    ranges.length = 0;
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const requests = [];
    page.on('request', (r) => requests.push(r.url()));
    const pageErrors = [];
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
    await page.goto(`${ORIGIN}/?basemap=${basemap}&theme=${theme}`);
    await page.waitForSelector('[data-geomap-part="feature"],[data-geomap-part="cluster"]', { timeout: 30000 });
    await page.waitForFunction(() => /in view/i.test(document.querySelector('[data-geomap-summary]')?.textContent ?? ''), null, { timeout: 10000 });

    const surface = await page.$('canvas[data-geomap-part="surface"]');
    check(`${tag}: the canvas is named`, !!surface && /Open incidents\. Map: arrow keys/.test(await surface.getAttribute('aria-label')));
    const described = await page.evaluate(() => { const c = document.querySelector('canvas[data-geomap-part="surface"]'); return (c?.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(' '); });
    check(`${tag}: the canvas is described`, /Sites: 14 places; 1 not reporting; 2 without a location, listed/.test(described), described);
    const frame = await page.$('[data-geomap-part="frame"]');
    const shot = await frame.screenshot();
    await page.screenshot({ path: join(SHOTS, `geomap-${tag}.png`), fullPage: true });
    const px = await pixels(page, shot);
    check(`${tag}: the canvas draws`, px.colours > 8 && px.share > 0.05, JSON.stringify(px));
    backgrounds[tag] = px.bg;
    const buttons = await overlayState(page);
    check(`${tag}: features in view are buttons, at most 50, in name order`, buttons.length > 0 && buttons.length <= 50 && buttons.every((b, i, a) => i === 0 || a[i - 1].name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) <= 0), `${buttons.length}`);
    const legend = await page.$$eval('[data-legend-class]', (els) => els.length);
    check(`${tag}: the key has a row per class`, legend === 5, `${legend}`);
    const off = requests.filter((u) => !u.startsWith(`${ORIGIN}/`) && !u.startsWith('data:') && !u.startsWith('blob:'));
    check(`${tag}: no request leaves the origin`, off.length === 0, off.join(', ') || `${requests.length} requests`);
    if (basemap === 'pmtiles') check(`${tag}: the archive is read by range`, ranges.some((r) => r.path.endsWith('.pmtiles')), JSON.stringify(ranges.slice(0, 4)));
    check(`${tag}: no page error`, pageErrors.length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, pageErrors.join(' | '));

    if (tag === 'pmtiles-light') {
      // Keyboard: Tab to the surface, zoom with `=`, the buttons move; Tab to a button, Escape back.
      const liveSaid = () => page.$eval('[role="status"][data-geomap-part="live"]', (e) => e.textContent ?? '');
      check('keyboard: the map does not talk on load (no focus in it)', (await liveSaid()) === '', await liveSaid());
      // The overlays come first in the frame (search, then the key), then the surface.
      await page.focus('[data-geomap-part="find"] input[role="combobox"]');
      const path = [];
      for (let i = 0; i < 10 && path[path.length - 1] !== 'surface'; i++) { await page.keyboard.press('Tab'); path.push(await page.evaluate(() => { const a = document.activeElement; return a?.closest('[data-geomap-part="key-body"]') ? 'layer' : a?.getAttribute('data-geomap-part') ?? a?.outerHTML.slice(0, 60); })); }
      // The Layers toggle, what is in its body (a checkbox per layer, the rows with no location), then the surface.
      check('keyboard: Tab from Find passes the Layers panel and reaches the map surface', path[0] === 'key-toggle' && path[path.length - 1] === 'surface' && path.slice(1, -1).every((x) => x === 'layer'), JSON.stringify(path));
      check('keyboard: the surface is described by the in-view summary', await page.evaluate(() => { const c = document.querySelector('canvas[data-geomap-part="surface"]'); const s = document.querySelector('[data-geomap-summary]'); return !!s && (c?.getAttribute('aria-describedby') ?? '').split(' ').includes(s.id); }));
      check('keyboard: the summary counts the view and names the nearest', /^In view: [^.]+ \d+[^.]*\. Nearest the centre: .+\.$/.test(await summaryText(page)), await summaryText(page));
      check('keyboard: no table, switch or ⋯ on screen', await noTableOnScreen(page));
      const before = await overlayState(page);
      await page.keyboard.press('Equal');
      await page.waitForFunction((b) => JSON.stringify([...document.querySelectorAll('[data-geomap-part="feature"],[data-geomap-part="cluster"]')].map((x) => x.style.left)) !== b, JSON.stringify(before.map((b) => b.x)), { timeout: 10000 });
      check('keyboard: = zooms and the buttons follow', true);
      const spoke = await page.waitForFunction(() => /in view/i.test(document.querySelector('[role="status"][data-geomap-part="live"]')?.textContent ?? ''), null, { timeout: 5000 }).then(() => true, () => false);
      check('keyboard: with focus on the map, the settled view is said', spoke, await liveSaid());
      await page.keyboard.press('Tab');
      const onButton = await page.evaluate(() => document.activeElement?.getAttribute('data-geomap-part'));
      check('keyboard: Tab from the surface reaches the first feature button', onButton === 'feature' || onButton === 'cluster', String(onButton));
      await page.keyboard.press('Escape');
      check('keyboard: Escape returns to the surface', (await page.evaluate(() => document.activeElement?.getAttribute('data-geomap-part'))) === 'surface');
      // A feature chooses.
      const feature = await page.$('[data-geomap-part="feature"]');
      await feature.focus();
      await page.keyboard.press('Enter');
      const sel = await page.evaluate(() => window.__selected);
      check('a feature button chooses (aria-pressed)', !!sel && (await page.$('[data-geomap-part="feature"][aria-pressed="true"]')) !== null, JSON.stringify(sel));
      const chosenName = await page.$eval('[data-geomap-part="feature"][aria-pressed="true"]', (e) => e.getAttribute('aria-label')).catch(() => '');
      await page.waitForFunction((n) => [...document.querySelectorAll('[role="status"]')].some((e) => (e.textContent ?? '').startsWith(`${n} chosen: `)), chosenName, { timeout: 3000 }).catch(() => {});
      check('the chosen feature\'s values are said', (await statusText(page)).split(' | ').some((t) => t.startsWith(`${chosenName} chosen: `) && /: [^.]+\.( .+\.)?$/.test(t)), await statusText(page));
      await page.screenshot({ path: join(SHOTS, 'geomap-pmtiles-light-zoomed-selected.png'), fullPage: true });
    }
    await page.close();
  }
  {
    // Zoomed out, the sites cluster: the cluster is a button with its count, and Enter zooms in.
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const requests = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.goto(`${ORIGIN}/?basemap=pmtiles&theme=light&view=far`);
    await page.waitForSelector('[data-geomap-part="cluster"]', { timeout: 30000 });
    await page.screenshot({ path: join(SHOTS, 'geomap-pmtiles-light-clustered.png'), fullPage: true });
    const cluster = await page.$('[data-geomap-part="cluster"]');
    const name = await cluster.getAttribute('aria-label');
    check('far: a cluster is a button named with its count', /^Sites: \d+ places here\. Zoom in to see them\.$/.test(name ?? ''), String(name));
    const before = JSON.stringify(await overlayState(page));
    await cluster.focus();
    await page.keyboard.press('Enter');
    const moved = await page.waitForFunction((b) => {
      const now = [...document.querySelectorAll('[data-geomap-part="feature"],[data-geomap-part="cluster"]')].map((x) => ({ part: x.dataset.geomapPart, name: x.getAttribute('aria-label'), x: x.style.left, y: x.style.top }));
      return JSON.stringify(now) !== b;
    }, before, { timeout: 10000 }).then(() => true, () => false);
    check('far: Enter on a cluster zooms in', moved);
    const off = requests.filter((u) => !u.startsWith(`${ORIGIN}/`) && !u.startsWith('data:') && !u.startsWith('blob:'));
    check('far: no request leaves the origin', off.length === 0, off.join(', '));
    await page.close();
  }
  }
  // ---------------------------------------------------------------- slice 2 scenes
  const offOrigin = (requests) => requests.filter((u) => !u.startsWith(`${ORIGIN}/`) && !u.startsWith('data:') && !u.startsWith('blob:'));
  const describedText = (page) => page.evaluate(() => { const f = document.querySelector('figure[data-geomap="root"]'); return document.getElementById(f?.getAttribute('aria-describedby') ?? '')?.textContent ?? ''; });
  const valueText = (page) => page.$eval('[role="slider"]', (el) => el.getAttribute('aria-valuetext'));
  const positions = (page) => page.evaluate(() => JSON.stringify([...document.querySelectorAll('[data-geomap-part="feature"],[data-geomap-part="cluster"]')].map((x) => [x.getAttribute('aria-label'), x.style.left, x.style.top])));
  const movedFrom = (page, before, ms = 10000) => page.waitForFunction((b) => JSON.stringify([...document.querySelectorAll('[data-geomap-part="feature"],[data-geomap-part="cluster"]')].map((x) => [x.getAttribute('aria-label'), x.style.left, x.style.top])) !== b, before, { timeout: ms }).then(() => true, () => false);
  const settle = (page) => page.waitForFunction(() => /in view/i.test(document.querySelector('[data-geomap-summary]')?.textContent ?? ''), null, { timeout: 10000 });
  if (!PHASE2_ONLY) {

  for (const theme of ['light', 'dark']) {
    const tag = `network-${theme}`;
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const requests = []; const pageErrors = [];
    page.on('request', (r) => requests.push(r.url()));
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
    await page.goto(`${ORIGIN}/?scene=network&basemap=pmtiles&theme=${theme}`);
    await page.waitForSelector('[data-geomap-part="feature"][data-layer="routes"]', { timeout: 30000 });
    await settle(page);
    const frame = await page.$('[data-geomap-part="frame"]');
    const px = await pixels(page, await frame.screenshot());
    check(`${tag}: the canvas draws`, px.colours > 8 && px.share > 0.05, JSON.stringify(px));
    await page.screenshot({ path: join(SHOTS, `geomap-${tag}.png`), fullPage: true });
    const d = await describedText(page);
    check(`${tag}: described with the step, the heat, the lines and the ring`, /^Up to Oct\. Events: 120 points; densest around Event \d+: weight \d+\. Routes: 9 lines; 4 live, 3 planned, 2 retired; longest .+\. Sites: 14 places; 1 not reporting; 2 without a location, listed\.$/.test(d), d);
    const dashes = await page.$$eval('[data-legend-category] [data-geomap-part="line-swatch"]', (els) => els.map((e) => e.getAttribute('data-dash')));
    check(`${tag}: the key draws a different dash per line category`, dashes.length === 3 && new Set(dashes).size === 3, JSON.stringify(dashes));
    check(`${tag}: the key has the heat bar and the hollow-ring row`, (await page.$('[data-legend-heat] [data-geomap-part="heat-swatch"]')) !== null && /Not reporting or unknown\s*1/.test(await page.$eval('[data-legend-point="hollow"]', (e) => e.textContent)));
    const routeButtons = await page.$$eval('[data-geomap-part="feature"][data-layer="routes"]', (els) => els.length);
    check(`${tag}: every route in view is a button`, routeButtons === 9, `${routeButtons}`);

    if (theme === 'light') {
      // Time, by keyboard: Home is the first step, End the last; the description and the buttons follow.
      await page.focus('[role="slider"]');
      await page.keyboard.press('Home');
      await page.waitForFunction(() => /^Up to May\./.test(document.getElementById(document.querySelector('figure[data-geomap="root"]').getAttribute('aria-describedby')).textContent));
      check('time: Home steps to the first month, words in aria-valuetext', (await valueText(page)) === 'May');
      check('time: the description follows the step', /Routes: 3 lines/.test(await describedText(page)), await describedText(page));
      await page.waitForFunction(() => document.querySelectorAll('[data-geomap-part="feature"][data-layer="routes"]').length === 3, null, { timeout: 10000 }).catch(() => {});
      check('time: the line buttons follow the step', (await page.$$eval('[data-geomap-part="feature"][data-layer="routes"]', (els) => els.length)) === 3);
      await page.screenshot({ path: join(SHOTS, 'geomap-network-light-may.png'), fullPage: true });
      await page.keyboard.press('ArrowRight');
      check('time: an arrow steps one month', (await valueText(page)) === 'Jun');
      // Play runs to the end and stops (reduced motion: the map changes without fading).
      await page.click('[data-geomap-part="time"] button');
      check('time: Play is a pressed toggle while it runs', (await page.$eval('[data-geomap-part="time"] button', (b) => `${b.textContent}|${b.getAttribute('aria-pressed')}`)) === 'Pause|true');
      const ended = await page.waitForFunction(() => {
        const b = document.querySelector('[data-geomap-part="time"] button');
        return b?.textContent === 'Play' && document.querySelector('[role="slider"]')?.getAttribute('aria-valuetext') === 'Oct';
      }, null, { timeout: 15000 }).then(() => true, () => false);
      check('time: Play steps to the last month and stops', ended);
      await settle(page);

      // The edge pans are out of sight until the pointer is on one or keyboard focus reaches it.
      const edgeOpacity = () => page.$eval('[data-geomap-pad="east"]', (e) => getComputedStyle(e).opacity);
      await page.mouse.move(5, 5);
      await page.focus('[role="slider"]');
      await page.waitForTimeout(200);
      check('pad: the edge pans are hidden at rest', (await edgeOpacity()) === '0', await edgeOpacity());
      // Tab order: after the last feature button, the controls: fit, zoom, then the edge pans.
      const last = await page.$$('[data-geomap-part="features"] button');
      await last[last.length - 1].focus();
      await page.waitForTimeout(200);
      check('pad: focus in the map does not bring up the pans', (await edgeOpacity()) === '0', await edgeOpacity());
      const order = [];
      for (let i = 0; i < 7; i++) { await page.keyboard.press('Tab'); order.push(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))); }
      await page.waitForTimeout(200);
      check('pad: keyboard focus on a pan shows it', (await page.$eval('[data-geomap-pad="south"]', (e) => getComputedStyle(e).opacity)) === '1');
      check('pad: Tab from the last feature button: Zoom to fit, Zoom in, Zoom out, the four pans, Full screen', order.join('|') === 'Zoom to fit|Zoom in|Zoom out|Pan north|Pan west|Pan east|Pan south', order.join('|'));
      await page.keyboard.press('Tab');
      check('pad: then Full screen', (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Full screen', await page.evaluate(() => document.activeElement?.getAttribute('aria-label')));
      check('pad: a named group', (await page.$eval('[data-geomap-part="pad"]', (e) => `${e.getAttribute('role')}|${e.getAttribute('aria-label')}`)) === 'group|Network: move the map');
      let before = await positions(page);
      await page.click('[data-geomap-pad="east"]');
      check('pad: Pan east moves the map', await movedFrom(page, before));
      before = await positions(page);
      await page.focus('[data-geomap-pad="in"]');
      await page.keyboard.press('Enter');
      check('pad: Zoom in by keyboard', await movedFrom(page, before));
      before = await positions(page);
      await page.click('[data-geomap-pad="fit"]');
      check('pad: Fit moves back to the layers', await movedFrom(page, before));
      // Heat points are named from zoom 8, not before.
      check('heat: no heat point buttons when zoomed out', (await page.$('[data-geomap-part="feature"][data-layer="events"]')) === null);
      await page.goto(`${ORIGIN}/?scene=network&basemap=pmtiles&theme=light&view=hot`);
      const heatButtons = await page.waitForSelector('[data-geomap-part="feature"][data-layer="events"]', { timeout: 30000 }).then(() => true, () => false);
      check('heat: zoomed in on a dense spot, the points are named buttons', heatButtons, await page.evaluate(() => document.querySelector('[data-geomap-part="note"]')?.textContent ?? ''));
      await page.screenshot({ path: join(SHOTS, 'geomap-network-light-zoomed.png'), fullPage: true });
    }
    check(`${tag}: no request leaves the origin`, offOrigin(requests).length === 0, offOrigin(requests).join(', '));
    check(`${tag}: no page error`, pageErrors.length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, pageErrors.join(' | '));
    await page.close();
  }

  for (const theme of ['light', 'dark']) {
    const tag = `height-${theme}`;
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const requests = []; const pageErrors = [];
    page.on('request', (r) => requests.push(r.url()));
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
    await page.goto(`${ORIGIN}/?scene=height&basemap=pmtiles&theme=${theme}`);
    await page.waitForSelector('[data-geomap-part="feature"][data-layer="height"]', { timeout: 30000 });
    await settle(page);
    const frame = await page.$('[data-geomap-part="frame"]');
    const shotOct = await frame.screenshot();
    const px = await pixels(page, shotOct);
    check(`${tag}: the canvas draws`, px.colours > 8 && px.share > 0.05, JSON.stringify(px));
    await page.screenshot({ path: join(SHOTS, `geomap-${tag}.png`), fullPage: true });
    check(`${tag}: a button per area`, (await page.$$eval('[data-geomap-part="feature"][data-layer="height"]', (els) => els.length)) === 8);
    check(`${tag}: the key says height follows the value`, (await page.$('[data-legend-note="height"]')) !== null);
    const d = await describedText(page);
    check(`${tag}: described with the step and the height`, /^At Oct\. Open incidents by region: 8 areas in \d classes, height by value; highest /.test(d), d);
    if (theme === 'light') {
      await page.focus('[role="slider"]');
      await page.keyboard.press('Home');
      await page.waitForFunction(() => /^At May\./.test(document.getElementById(document.querySelector('figure[data-geomap="root"]').getAttribute('aria-describedby')).textContent));
      await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-idle="1"]', { timeout: 10000 });
      const shotMay = await frame.screenshot();
      check('height: the drawing changes with the step', !shotMay.equals(shotOct));
      await page.screenshot({ path: join(SHOTS, 'geomap-height-light-may.png'), fullPage: true });
    }
    check(`${tag}: no request leaves the origin`, offOrigin(requests).length === 0, offOrigin(requests).join(', '));
    check(`${tag}: no page error`, pageErrors.length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, pageErrors.join(' | '));
    await page.close();
  }

  // ---------------------------------------------------------------- the shipped world basemap
  /** Shares of frame pixels: within 6 of the land colour (rgb), and darker than it (the sea). */
  const landAndSea = (page, png, rgb) => page.evaluate(async ([b64, c]) => {
    const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
    const k = new OffscreenCanvas(img.width, img.height); const g = k.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data; let land = 0; let sea = 0;
    for (let i = 0; i < d.length; i += 4) {
      const diff = (d[i] - c[0]) + (d[i + 1] - c[1]) + (d[i + 2] - c[2]);
      if (Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) <= 6) land++;
      else if (diff <= -12) sea++;
    }
    return { land: land / (d.length / 4), sea: sea / (d.length / 4) };
  }, [png.toString('base64'), rgb]);
  const tokenRgb = (page, v) => page.evaluate((name) => {
    const p = document.createElement('span'); p.style.transition = 'none'; p.style.color = `var(${name})`; document.body.append(p);
    const m = getComputedStyle(p).color.match(/\d+(\.\d+)?/g).map(Number); p.remove(); return m.slice(0, 3);
  }, v);
  const worldBg = {};
  for (const [view, theme, scene] of [['world', 'light', 'areas'], ['world', 'dark', 'areas'], ['europe', 'light', 'areas'], ['europe', 'dark', 'areas'], ['fit', 'light', 'areas'], ['fit', 'light', 'height'], ['fit', 'light', 'network'], ['fit', 'light', 'sites'], ['fit', 'dark', 'sites'], ['fit', 'light', 'tile'], ['fit', 'dark', 'tile']]) {
    const tag = `world-${view}-${scene}-${theme}`;
    ranges.length = 0;
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const requests = []; const pageErrors = [];
    page.on('request', (r) => requests.push(r.url()));
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
    await page.goto(`${ORIGIN}/?scene=${scene}&basemap=world&theme=${theme}${view === 'fit' ? '' : `&view=${view}`}`);
    await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-idle="1"]', { timeout: 30000 });
    const frame = await page.$('[data-geomap-part="frame"]');
    const shot = await frame.screenshot();
    await page.screenshot({ path: join(SHOTS, `geomap-${tag}.png`), fullPage: true });
    const { land, sea } = await landAndSea(page, shot, await tokenRgb(page, '--bg-surface'));
    if (view !== 'fit' || scene === 'sites' || scene === 'tile') {
      // Land is the surface, the sea is darker: both fill a real share of the frame.
      check(`${tag}: land and sea are both drawn`, land > 0.08 && sea > 0.08, JSON.stringify({ land: +land.toFixed(3), sea: +sea.toFixed(3) }));
      const z = view === 'europe' ? 3 : view === 'world' ? 0 : 'fit';
      // The first read is the header and root directory; tiles follow, by range, never the whole file.
      const reads = ranges.filter((r) => /basemap-world.*\.pmtiles$/.test(r.path));
      check(`${tag}: the world archive is read by range, tiles at z${z}+`, reads.length >= 2 && reads.every((r) => r.end - r.start < 300000), `${reads.length} ranges`);
      worldBg[tag] = [land, sea];
    }
    if (scene === 'tile' || scene === 'sites') {
      // The controls are one slim column in the bottom-right corner; a short tile (under 12rem) keeps Full screen only.
      const col = await page.$eval('[data-geomap-part="column"]', (e) => { const r = e.getBoundingClientRect(); const f = e.closest('[data-geomap-part="frame"]').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(f.right - r.right), bottom: Math.round(f.bottom - r.bottom), fh: Math.round(f.height), full: !!e.closest('[data-geomap-part="canvas-root"]')?.querySelector('[data-geomap-part="fullscreen"]')?.getBoundingClientRect().width }; });
      if (col.fh < 192) check(`${tag}: a short tile keeps Full screen only`, col.w === 0 && col.h === 0 && col.full, JSON.stringify(col));
      else check(`${tag}: the controls are a slim column in the bottom-right corner`, col.w <= 32 && col.h < 140 && col.right < 24 && col.bottom < 48, JSON.stringify(col));
      // A fit leaves the column clear: every site is a button, none under it.
      const under = await page.evaluate(() => {
        const p = document.querySelector('[data-geomap-part="column"]').getBoundingClientRect();
        const bs = [...document.querySelectorAll('[data-geomap-part="feature"]')];
        return { n: bs.length, under: bs.filter((b) => { const r = b.getBoundingClientRect(); return r.right > p.left && r.left < p.right && r.bottom > p.top && r.top < p.bottom; }).map((b) => b.getAttribute('aria-label')) };
      });
      check(`${tag}: every site in view, none under the controls`, under.n === (scene === 'tile' ? 3 : 5) && under.under.length === 0, JSON.stringify(under));
    }
    const credit = await page.$eval('[data-geomap-part="attribution"]', (e) => e.textContent).catch(() => '');
    check(`${tag}: credits Natural Earth`, credit === 'Natural Earth', credit);
    check(`${tag}: no request leaves the origin`, offOrigin(requests).length === 0, offOrigin(requests).join(', '));
    check(`${tag}: no page error`, pageErrors.length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, pageErrors.join(' | '));
    await page.close();
  }

  }
  // ---------------------------------------------------------------- Phase 2: data loading + 3D
  const perf = {};
  const open = async (query, { reduced = false } = {}) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    if (reduced) await page.emulateMedia({ reducedMotion: 'reduce' });
    const requests = []; const pageErrors = [];
    page.on('request', (r) => requests.push(r.url()));
    page.on('pageerror', (e) => pageErrors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
    await page.goto(`${ORIGIN}/?${query}`);
    return { page, requests, pageErrors };
  };
  const clean = async (tag, { page, requests, pageErrors }) => {
    check(`${tag}: no request leaves the origin`, offOrigin(requests).length === 0, offOrigin(requests).join(', '));
    check(`${tag}: no page error`, pageErrors.length === 0 && (await page.evaluate(() => window.__errors.length)) === 0, [...pageErrors, ...(await page.evaluate(() => window.__errors))].join(' | '));
    await page.close();
  };
  const note = (page) => page.$eval('[data-geomap="root"] > [role="status"], [role="status"][data-geomap-part="hidden"]', (e) => e.textContent).catch(() => '');
  const idle = (page) => page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-idle="1"]', { timeout: 30000 });
  // A map with moving points repaints every frame, so it is never idle: give its tiles a moment instead.
  const tiles = (page) => page.waitForTimeout(1500);
  const share = async (page) => (await pixels(page, await (await page.$('[data-geomap-part="frame"]')).screenshot())).share;
  const flightButtons = (page) => page.$$eval('[data-geomap-part="feature"][data-layer="flights"]', (els) => els.length);

  phase2: {
  // ---------------------------------------------------------------- Areas by id: US counties
  if (AREAS_ONLY || !(FIND_ONLY || POINTS_ONLY || LAYOUT_ONLY || TIMELINE_ONLY)) {
    const bytesOf = (page) => {
      const got = []; page.on('requestfinished', async (r) => { try { got.push({ path: new URL(r.url()).pathname, bytes: (await r.sizes()).responseBodySize }); } catch { /* gone */ } });
      return got;
    };
    const sum = (got, re) => got.filter((g) => re.test(g.path)).reduce((n, g) => n + g.bytes, 0);
    const rootAttr = (page, a) => page.$eval('[data-geomap-part="canvas-root"]', (e, n) => e.getAttribute(n), a);
    const fps = async (page, act) => {
      const run = page.evaluate(() => new Promise((ok) => {
        const ds = []; let last = performance.now(); const end = last + 3000;
        const tick = (t) => { ds.push(t - last); last = t; if (t < end) requestAnimationFrame(tick); else ok(ds); };
        requestAnimationFrame(tick);
      }));
      await act();
      const ds = await run; const s2 = [...ds].sort((a, b) => a - b);
      return { fps: +(ds.length / 3).toFixed(1), p95: +s2[Math.floor(s2.length * 0.95)].toFixed(1) };
    };
    const srcs = US_GEOJSON ? ['tiles', 'geojson'] : ['tiles'];
    for (const src of srcs) {
      for (const theme of ['light', 'dark']) {
        const tag = `areas-${src}-${theme}`;
        ranges.length = 0;
        const t0 = Date.now();
        const ctx = await open(`scene=us&src=${src}&basemap=none&theme=${theme}&view=us`, { reduced: true });
        const { page } = ctx;
        const got = bytesOf(page);
        await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-area-writes]', { timeout: 60000 });
        await idle(page);
        const firstMs = Date.now() - t0;
        await page.waitForTimeout(500);
        const legend = await page.evaluate(() => document.querySelector('[data-geomap-part="legend"]')?.textContent ?? '');
        check(`${tag}: the key has "No data" and the rows that match no area`, /No data/.test(legend) && /3 rows match no area/.test(legend), legend.replace(/\s+/g, ' ').slice(0, 300));
        const summary = await page.evaluate(() => /Counties: [^;]*;[^.]*/.exec(document.body.textContent)?.[0] ?? '');
        check(`${tag}: the description counts the areas`, /3,222 areas in 5 classes/.test(summary) && /53 with no data/.test(summary), summary.slice(0, 200));
        const px = await pixels(page, await (await page.$('[data-geomap-part="frame"]')).screenshot());
        check(`${tag}: the counties draw`, px.colours > 40 && px.share > 0.2, JSON.stringify(px));
        if (theme === 'light') {
          perf[`areas-${src}`] = {
            firstPaintMs: firstMs, loadMs: await page.evaluate(() => Math.round(window.__usLoadMs)),
            firstWrites: Number(await rootAttr(page, 'data-geomap-area-writes')), firstWriteMs: Number(await rootAttr(page, 'data-geomap-area-ms')),
            bytes: { index: sum(got, /us-areas.*\.json$/), archive: sum(got, /\.pmtiles$/), geojson: sum(got, /\.geojson$/), ranges: ranges.length, all: sum(got, /./) },
          };
          // A step of the slider: values only, through feature-state; no new request for shapes.
          const before = got.length; const rangesBefore = ranges.length;
          const steps = [];
          await page.focus('[data-geomap-part="time"] [role="slider"], [role="slider"]');
          for (let i = 0; i < 6; i++) {
            await page.keyboard.press(i % 2 ? 'ArrowRight' : 'ArrowLeft');
            await page.waitForTimeout(150);
            steps.push({ writes: Number(await rootAttr(page, 'data-geomap-area-writes')), ms: Number(await rootAttr(page, 'data-geomap-area-ms')) });
          }
          await idle(page).catch(() => {});
          const newPaths = got.slice(before).map((g) => g.path);
          check(`${tag}: a step of the slider sends no shapes again`, !newPaths.some((p) => /\.(pmtiles|geojson|json)$/.test(p)) && ranges.length === rangesBefore, JSON.stringify(newPaths));
          check(`${tag}: a step writes the changed areas`, steps.every((x) => x.writes > 0), JSON.stringify(steps));
          perf[`areas-${src}`].step = { writesMedian: steps.map((x) => x.writes).sort((a, b) => a - b)[3], msMedian: steps.map((x) => x.ms).sort((a, b) => a - b)[3], msMax: Math.max(...steps.map((x) => x.ms)) };
          const box = await (await page.$('[data-geomap-part="frame"]')).boundingBox();
          const cx = box.x + box.width / 2; const cy = box.y + box.height / 2;
          perf[`areas-${src}`].pan = await fps(page, async () => {
            await page.mouse.move(cx + 200, cy + 120); await page.mouse.down();
            for (let i = 0; i < 40; i++) { await page.mouse.move(cx + 200 - i * 8, cy + 120 - i * 3); await page.waitForTimeout(30); }
            await page.mouse.up();
          });
          perf[`areas-${src}`].zoom = await fps(page, async () => {
            await page.mouse.move(cx, cy);
            for (let i = 0; i < 12; i++) { await page.mouse.wheel(0, i < 6 ? -240 : 240); await page.waitForTimeout(120); }
          });
          results.push({ name: `perf areas-${src} (reported, not gated)`, ok: true, detail: JSON.stringify(perf[`areas-${src}`]) });
        }
        await page.screenshot({ path: join(SHOTS, `geomap-areas-${src}-${theme}.png`) });
        await clean(tag, ctx);
      }
    }

    // Interaction on the archive: the pointer, a click, the arrow walk, Find.
    {
      const ctx = await open('scene=us&basemap=none&theme=light&view=mid', { reduced: true });
      const { page } = ctx;
      await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-area-writes]', { timeout: 60000 });
      await idle(page);
      await page.waitForTimeout(400);
      const box = await (await page.$('[data-geomap-part="frame"]')).boundingBox();
      // A spot on the canvas itself (not a button), near the middle of the frame.
      const spot = await page.evaluate(({ x, y, w, h }) => {
        for (let r = 0; r < 200; r += 7) for (let a = 0; a < 6.28; a += 0.5) {
          const px = x + w / 2 + r * Math.cos(a); const py = y + h / 2 + r * Math.sin(a);
          if (document.elementFromPoint(px, py)?.tagName === 'CANVAS') return { x: px, y: py };
        }
        return null;
      }, { x: box.x, y: box.y, w: box.width, h: box.height });
      check('areas: a spot on the canvas to point at', !!spot);
      if (spot) {
        await page.mouse.move(spot.x, spot.y);
        await page.waitForTimeout(300);
        check('areas: the pointer over an area', (await page.$eval('canvas.maplibregl-canvas', (c) => c.style.cursor)) === 'pointer');
        await page.mouse.click(spot.x, spot.y);
        const card = await page.waitForSelector('[data-geomap-part="card"][aria-label$=": details"]', { timeout: 5000 }).catch(() => null);
        const label = card ? await card.getAttribute('aria-label') : '';
        const text = card ? await card.innerText() : '';
        check('areas: a click opens the area\'s card with its name and value', /County|Parish|city/i.test(label) && /Value \d+|No data/.test(text), `${label} | ${text.replace(/\s+/g, ' ').slice(0, 120)}`);
        check('areas: the click chose a county', await page.evaluate(() => window.__selected?.layer === 'counties'));
        await page.screenshot({ path: join(SHOTS, 'geomap-areas-card-light.png') });
        await page.keyboard.press('Escape');
      }
      // The arrow walk, close in (fewer than 50 areas in view, so they are buttons): from a county's button,
      // ArrowRight goes to one to its right.
      await page.goto(`${ORIGIN}/?scene=us&basemap=none&theme=light&view=closer`);
      await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-area-writes]', { timeout: 60000 });
      await idle(page);
      await page.waitForTimeout(400);
      const btn = await page.$('[data-geomap-part="feature"][data-layer="counties"]');
      check('areas: counties in view are buttons', !!btn);
      if (btn) {
        await btn.focus();
        const a = await page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return { x: r.x, name: document.activeElement.getAttribute('aria-label') }; });
        await page.keyboard.press('ArrowRight');
        const b = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { x: r.x, name: e.getAttribute('aria-label'), part: e.dataset.geomapPart }; });
        check('areas: ArrowRight walks to the button on the right', b.part === 'feature' && b.name !== a.name && b.x > a.x, JSON.stringify({ a, b }));
      }
      // Find by name: a county out of view.
      await page.click('[data-geomap-part="find"] input[role="combobox"]');
      await page.keyboard.type('Cook County, IL');
      await page.waitForSelector('[role="option"]', { timeout: 5000 });
      await page.keyboard.press('Enter');
      check('areas: Find by name opens the county\'s card', await page.waitForSelector('[data-geomap-part="card"][aria-label="Cook County, IL: details"]', { timeout: 8000 }).then(() => true, () => false));
      await page.waitForTimeout(800);
      await page.screenshot({ path: join(SHOTS, 'geomap-areas-find-light.png') });
      await clean('areas-interaction', ctx);
    }

    // Levels: states below zoom 4.5, counties above; the state lines over both. Zoomed out the areas are too many
    // for buttons, so the count in view says it: about one per state line, not three thousand.
    {
      const ctx = await open('scene=us&levels=1&basemap=none&theme=light&view=us', { reduced: true });
      const { page } = ctx;
      await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-area-writes]', { timeout: 60000 });
      await idle(page);
      await page.waitForTimeout(400);
      const note = await page.$eval('[data-geomap-part="note"]', (e) => e.textContent).catch(() => '');
      const n = Number(/([\d,]+) features? in view/.exec(note)?.[1]?.replace(/,/g, '') ?? NaN);
      check('areas levels at us: the states, not the counties, are in view', n > 40 && n <= 110, note);
      check('areas levels at us: "Zoom in to see Counties" on the map', (await page.$eval('[data-geomap-chip="zoom"] button', (e) => e.textContent).catch(() => '')) === 'Zoom in to see Counties');
      await page.screenshot({ path: join(SHOTS, 'geomap-areas-levels-us.png') });
      await clean('areas-levels-us', ctx);
    }
    for (const [view, want, not] of [['closer', 'counties', 'state-values']]) {
      const ctx = await open(`scene=us&levels=1&basemap=none&theme=light&view=${view}`, { reduced: true });
      const { page } = ctx;
      await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-area-writes]', { timeout: 60000 });
      await idle(page);
      await page.waitForTimeout(400);
      const n = (layer) => page.$$eval(`[data-geomap-part="feature"][data-layer="${layer}"]`, (els) => els.length);
      const [w, x] = [await n(want), await n(not)];
      check(`areas levels at ${view}: ${want} are the buttons, not ${not}`, w > 0 && x === 0, JSON.stringify({ [want]: w, [not]: x }));
      check(`areas levels at ${view}: no "Zoom out to see" chip for the coarser level`, !(await page.$('[data-geomap-chip="zoom"]')));
      await page.screenshot({ path: join(SHOTS, `geomap-areas-levels-${view}.png`) });
      await clean(`areas-levels-${view}`, ctx);
    }
  }
  if (AREAS_ONLY) { writeFileSync(join(OUT, 'perf.json'), JSON.stringify(perf, null, 1)); break phase2; }

  // ---------------------------------------------------------------- The time bar: recorded tracks and events
  // The bar sits inside the frame at the bottom without touching the controls or the credits; the slider says the
  // time; "where was BAW12 at 14:32" is answered in its card as an estimate; a gap is uncertain; Play moves the
  // map without saying each frame; Pause says the time; events fade in a window. Shots light and dark: at rest,
  // mid-track with the card, playing, a long gap; a video of a scrub and Play; perf at 5,000 tracks × 100 samples.
  if (!FIND_ONLY && !POINTS_ONLY && !LAYOUT_ONLY) {
    const DAY0 = Date.UTC(2026, 0, 15, 12); const MIN = 60_000;
    const bar = (page) => page.evaluate(() => {
      const box = (e) => { const r = e?.getBoundingClientRect(); return r ? { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null; };
      const s = document.querySelector('[data-geomap-part="timeline-track"]');
      return {
        frame: box(document.querySelector('[data-geomap-part="frame"]')), bar: box(document.querySelector('[data-geomap-part="timebar"]')),
        column: box(document.querySelector('[data-geomap-part="column"]')), attribution: box(document.querySelector('[data-geomap-part="attribution"]')),
        foot: box(document.querySelector('[data-geomap-part="dock-foot"]')),
        text: s?.getAttribute('aria-valuetext'), now: Number(s?.getAttribute('aria-valuenow')), min: Number(s?.getAttribute('aria-valuemin')), max: Number(s?.getAttribute('aria-valuemax')),
        label: document.querySelector('[data-geomap-part="timeline-label"]')?.textContent, bars: document.querySelectorAll('[data-geomap-part="histogram"] > span').length,
        playing: document.querySelector('[data-geomap-part="timebar"]')?.hasAttribute('data-geomap-playing'),
      };
    });
    const overlaps = (a, b) => !!a && !!b && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
    const card = (page) => page.$eval('[data-geomap-card="estimate"]', (e) => e.innerText).catch(() => '');
    const choose = async (page, call) => {
      await page.click('[data-geomap-part="find"] input[role="combobox"]');
      await page.keyboard.type(call);
      await page.waitForSelector('[role="option"]', { timeout: 5000 });
      await page.keyboard.press('Enter');
      await page.waitForSelector('[data-geomap-card="estimate"]', { timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(400);
    };
    for (const theme of ['light', 'dark']) {
      const tag = `timeline-${theme}`;
      // At rest: the end of the data.
      let ctx = await open(`scene=tracks&basemap=world&theme=${theme}&view=europe`);
      let { page } = ctx;
      await page.waitForSelector('[data-geomap-part="timeline-track"]', { timeout: 30000 });
      await idle(page).catch(() => {});
      const r = await bar(page);
      check(`${tag}: the bar is inside the frame, along its bottom`, !!r.bar && r.bar.l >= r.frame.l - 0.5 && r.bar.r <= r.frame.r + 0.5 && Math.abs(r.bar.b - r.frame.b) < 1.5, JSON.stringify({ frame: r.frame, bar: r.bar }));
      check(`${tag}: the bar touches neither the controls, the credits nor the Layers panel`, !overlaps(r.bar, r.column) && !overlaps(r.bar, r.attribution) && !overlaps(r.bar, r.foot), JSON.stringify(r));
      check(`${tag}: at rest it is at the end of the data, said with the zone`, r.now === r.max && /UTC$/.test(r.text ?? '') && r.bars === 96, JSON.stringify({ text: r.text, now: r.now, max: r.max, bars: r.bars }));
      const tracks = await page.evaluate(() => document.querySelectorAll('[data-geomap-part="feature"][data-layer="rec"]').length);
      check(`${tag}: tracks are drawn and are buttons at the end`, tracks > 0, String(tracks));
      // At the end of the data most tracks ended earlier and are dimmed where last seen: their names dim with them.
      const labels = await page.evaluate(() => ({ all: document.querySelectorAll('[data-geomap-part="label"]').length, dim: document.querySelectorAll('[data-geomap-part="label"][data-geomap-label-dim]').length }));
      check(`${tag}: the names of dimmed tracks are dimmed`, labels.dim > 0, JSON.stringify(labels));
      await page.screenshot({ path: join(SHOTS, `geomap-timeline-rest-${theme}.png`) });
      await clean(`${tag}-rest`, ctx);

      // "Where was BAW12 at 14:32?"
      ctx = await open(`scene=tracks&basemap=world&theme=${theme}&view=europe&at=${DAY0 + 152 * MIN}`);
      page = ctx.page;
      await page.waitForSelector('[data-geomap-part="timeline-track"]', { timeout: 30000 });
      await idle(page).catch(() => {});
      await choose(page, 'BAW12');
      const est = await card(page);
      check(`${tag}: BAW12 at 14:32 is an estimate between its 14:30 and 15:00 samples`, /Estimated at 14:32:00 UTC/.test(est) && /Between samples at 14:30:00 UTC and 15:00:00 UTC/.test(est) && /Heading/.test(est), est);
      await page.waitForTimeout(600);
      await page.screenshot({ path: join(SHOTS, `geomap-timeline-estimate-${theme}.png`) });
      // Keyboard: a step right is reported once, as a number; Home goes to the start.
      await page.focus('[data-geomap-part="timeline-track"]');
      await page.keyboard.press('ArrowRight');
      const stepped = await page.evaluate(() => window.__timeAt);
      const r2 = await bar(page);
      check(`${tag}: a step right moves and reports the time`, typeof stepped === 'number' && stepped > DAY0 + 152 * MIN && r2.now === Math.round(stepped), `${stepped} ${r2.now}`);
      await page.keyboard.press('Home');
      check(`${tag}: Home goes to the start`, (await page.evaluate(() => window.__timeAt)) === r2.min);
      await clean(`${tag}-estimate`, ctx);

      // A long gap: GAP7 dimmed and uncertain.
      ctx = await open(`scene=tracks&basemap=world&theme=${theme}&view=europe`);
      page = ctx.page;
      await page.waitForSelector('[data-geomap-part="timeline-track"]', { timeout: 30000 });
      const gap = await page.evaluate(() => { const [x] = window.__recorded.filter((f) => f.call === 'GAP7'); return x.samples[29].t + 12 * 60_000; });
      await page.close();
      ctx = await open(`scene=tracks&basemap=world&theme=${theme}&view=europe&at=${gap}`);
      page = ctx.page;
      await page.waitForSelector('[data-geomap-part="timeline-track"]', { timeout: 30000 });
      await idle(page).catch(() => {});
      await choose(page, 'GAP7');
      const g = await card(page);
      check(`${tag}: in a 25-minute gap the card says Position uncertain and when the samples stop and start`, /Position uncertain/.test(g) && /No samples from .* to /.test(g), g);
      await page.waitForTimeout(600);
      await page.screenshot({ path: join(SHOTS, `geomap-timeline-gap-${theme}.png`) });
      await clean(`${tag}-gap`, ctx);

      // Playing: the map moves, the slider's value holds, Pause says the time.
      ctx = await open(`scene=tracks&basemap=world&theme=${theme}&view=europe&at=${DAY0 + 150 * MIN}`);
      page = ctx.page;
      await page.waitForSelector('[data-geomap-part="timeline-track"]', { timeout: 30000 });
      await idle(page).catch(() => {});
      await page.click('[data-geomap-part="play"]');
      const p0 = await bar(page);
      await page.waitForTimeout(1500);
      const p1 = await bar(page);
      check(`${tag}: Play moves the time on screen and holds the slider's value`, p1.playing && p1.label !== p0.label && p1.text === p0.text, JSON.stringify({ l0: p0.label, l1: p1.label, t0: p0.text, t1: p1.text }));
      await page.screenshot({ path: join(SHOTS, `geomap-timeline-playing-${theme}.png`) });
      await page.click('[data-geomap-part="play"]');
      const said = await page.evaluate(() => [...document.querySelectorAll('[role="status"]')].map((e) => e.textContent).join(' | '));
      check(`${tag}: Pause says the time`, /Paused at .*UTC/.test(said), said);
      await clean(`${tag}-playing`, ctx);
    }

    // A narrower map (a 900 px page): the bar takes two rows in reading order, the track at least half the frame.
    {
      const ctx = await open(`scene=tracks&basemap=world&theme=light&view=europe&w=900&at=${DAY0 + 150 * MIN}`);
      const { page } = ctx;
      await page.waitForSelector('[data-geomap-part="timeline-track"]', { timeout: 30000 });
      const r = await bar(page);
      const order = await page.evaluate(() => {
        const parts = [...document.querySelectorAll('[data-geomap-part="timebar"] > *')].filter((e) => e.getBoundingClientRect().width > 0);
        const pos = parts.map((e) => { const b = e.getBoundingClientRect(); return { part: e.getAttribute('data-geomap-part'), row: Math.round(b.top + b.height / 2), x: b.left }; });
        const rows = [...new Set(pos.map((p) => p.row))].sort((a, b) => a - b);
        // Reading order: rows top to bottom (within 8 px), left to right; it must equal the DOM order.
        const seen = [...pos].sort((a, b) => (Math.abs(a.row - b.row) > 8 ? a.row - b.row : a.x - b.x)).map((p) => p.part);
        return { dom: pos.map((p) => p.part), seen, rows: rows.length };
      });
      const track = await page.$eval('[data-geomap-part="timeline-track"]', (e) => e.getBoundingClientRect().width);
      check('timeline narrow: two rows, in reading order, the track at least half the frame', order.rows === 2 && order.dom.join() === order.seen.join() && track >= r.frame.w / 2, JSON.stringify({ ...order, track, frame: r.frame.w }));
      check('timeline narrow: the bar touches neither the controls, the credits nor the Layers panel', !overlaps(r.bar, r.column) && !overlaps(r.bar, r.attribution) && !overlaps(r.bar, r.foot), JSON.stringify(r));
      await idle(page).catch(() => {});
      await page.screenshot({ path: join(SHOTS, 'geomap-timeline-narrow-light.png') });
      await clean('timeline-narrow', ctx);
    }

    // Events over a day: few shown at the start, more mid-day; each fades with age.
    {
      const ctx = await open('scene=incidents&basemap=world&theme=light&view=europe');
      const { page } = ctx;
      await page.waitForSelector('[data-geomap-part="timeline-track"]', { timeout: 30000 });
      await idle(page).catch(() => {});
      const shown = () => page.evaluate(() => document.querySelector('[data-geomap-summary]')?.textContent ?? '');
      await page.focus('[data-geomap-part="timeline-track"]');
      await page.keyboard.press('Home');
      await page.waitForTimeout(800);
      const atStart = await shown();
      await page.keyboard.press('PageUp'); await page.keyboard.press('PageUp'); await page.keyboard.press('PageUp');
      await page.waitForTimeout(800);
      const later = await shown();
      check('timeline events: the in-view count follows the time', atStart !== later, `${atStart} → ${later}`);
      await page.screenshot({ path: join(SHOTS, 'geomap-timeline-incidents-light.png') });
      await clean('timeline-incidents', ctx);
    }

    // Reduced motion: Play steps once a second (no gliding).
    {
      const ctx = await open(`scene=tracks&basemap=none&theme=light&view=europe&at=${DAY0 + 150 * MIN}`, { reduced: true });
      const { page } = ctx;
      await page.waitForSelector('[data-geomap-part="timeline-track"]', { timeout: 30000 });
      await page.click('[data-geomap-part="play"]');
      const labels = [];
      for (let i = 0; i < 5; i++) { labels.push(await page.$eval('[data-geomap-part="timeline-label"]', (e) => e.textContent)); await page.waitForTimeout(300); }
      const distinct = new Set(labels).size;
      check('timeline reduced motion: Play steps (at most two values in 1.2 s), not a glide', distinct <= 3, labels.join(' | '));
      await page.click('[data-geomap-part="play"]');
      await clean('timeline-reduced', ctx);
    }

    // A video: scrub along the bar, then Play.
    {
      const vctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, recordVideo: { dir: join(OUT, 'video'), size: { width: 1280, height: 900 } } });
      const page = await vctx.newPage();
      await page.goto(`${ORIGIN}/?scene=tracks&basemap=world&theme=light&view=europe&at=${DAY0 + 100 * MIN}`);
      await page.waitForSelector('[data-geomap-part="timeline-track"]', { timeout: 30000 });
      await idle(page).catch(() => {});
      await choose(page, 'BAW12');
      const tb = await (await page.$('[data-geomap-part="timeline-track"]')).boundingBox();
      await page.mouse.move(tb.x + 4, tb.y + tb.height / 2);
      await page.mouse.down();
      for (let i = 0; i <= 40; i++) { await page.mouse.move(tb.x + 4 + (tb.width - 8) * (i / 40) * 0.6, tb.y + tb.height / 2); await page.waitForTimeout(60); }
      await page.mouse.up();
      await page.waitForTimeout(800);
      await page.click('[data-geomap-part="play"]');
      await page.waitForTimeout(4000);
      await page.click('[data-geomap-part="play"]');
      await page.waitForTimeout(600);
      const video = page.video();
      await vctx.close();
      results.push({ name: 'timeline video (reported)', ok: true, detail: video ? await video.path() : 'none' });
    }

    // Perf (reported, not gated): 5,000 tracks × 100 samples, playing.
    {
      const ctx = await open(`scene=tracks&basemap=world&theme=light&view=europe&n=5000&samples=100&at=${DAY0 + 200 * MIN}`);
      const { page } = ctx;
      const t0 = Date.now();
      await page.waitForSelector('[data-geomap-part="timeline-track"]', { timeout: 60000 });
      const readyMs = Date.now() - t0;
      await page.waitForTimeout(1500);
      await page.click('[data-geomap-part="play"]');
      const m = await page.evaluate(() => new Promise((ok) => {
        const root = document.querySelector('[data-geomap-part="canvas-root"]');
        const costs = []; const obs = new MutationObserver(() => costs.push(Number(root.getAttribute('data-geomap-timeline-ms'))));
        obs.observe(root, { attributes: true, attributeFilter: ['data-geomap-timeline-ms'] });
        const ds = []; let last = performance.now(); let long = 0; const end = last + 6000;
        try { new PerformanceObserver((l) => { long += l.getEntries().length; }).observe({ type: 'longtask', buffered: false }); } catch { /* not supported */ }
        const tick = (t) => { ds.push(t - last); last = t; if (t < end) requestAnimationFrame(tick); else { obs.disconnect(); ok({ ds, long, costs }); } };
        requestAnimationFrame(tick);
      }));
      await page.click('[data-geomap-part="play"]');
      const q = (a, f) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * f))].toFixed(2) : null; };
      perf['tracks-5000x100'] = { readyMs, frames: m.ds.length, fps: +(m.ds.length / 6).toFixed(1), frameP50: q(m.ds, 0.5), frameP95: q(m.ds, 0.95), timelineWrites: m.costs.length, timelineP50: q(m.costs, 0.5), timelineP95: q(m.costs, 0.95), longTasks: m.long, inView: await page.$eval('[data-geomap-summary]', (e) => e.textContent.slice(0, 60)).catch(() => '') };
      results.push({ name: 'perf tracks-5000x100 (reported, not gated)', ok: true, detail: JSON.stringify(perf['tracks-5000x100']) });
      await page.screenshot({ path: join(SHOTS, 'geomap-perf-tracks-5000x100.png') });
      await clean('perf-tracks', ctx);
    }
  }
  if (TIMELINE_ONLY) { writeFileSync(join(OUT, 'perf.json'), JSON.stringify(perf, null, 1)); break phase2; }

  // The map is self-contained: the regions inside the frame never collide (a 24rem map and a 9rem tile, card open
  // and closed, results open), the key folds and is a list, "/" goes to the search, and the names stay on their
  // points while the map is dragged (at most 2 px off mid-drag).
  {
    /** The leaf overlays (not the dock's column itself), the controls, Full screen and the credits, with their boxes. */
    const regions = (page) => page.evaluate(() => {
      const f = document.querySelector('[data-geomap-part="frame"]').getBoundingClientRect();
      const box = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
      const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const out = [];
      for (const e of document.querySelectorAll('[data-geomap-part="dock"] > *:not([data-geomap-part="dock-foot"]), [data-geomap-part="dock-foot"] > *')) {
        if (!shown(e)) continue;
        // The search's own box is its field (the list drops over the map and is checked on its own).
        const field = e.matches('[data-geomap-part="find"]') ? [...e.querySelectorAll('[data-geomap-part="find-field"], [data-geomap-part="find-open"]')].find(shown) : e;
        if (field) out.push({ part: e.getAttribute('data-geomap-part') ?? e.tagName, ...box(field) });
      }
      for (const sel of ['column', 'fullscreen', 'attribution']) {
        const e = document.querySelector(`[data-geomap-part="${sel}"]`);
        if (e && shown(e)) out.push({ part: sel, ...box(e) });
      }
      return { frame: { l: f.left, t: f.top, r: f.right, b: f.bottom }, out };
    });
    const collisions = ({ frame, out }) => {
      const bad = [];
      for (const a of out) if (a.l < frame.l - 0.5 || a.t < frame.t - 0.5 || a.r > frame.r + 0.5 || a.b > frame.b + 0.5) bad.push(`${a.part} outside`);
      out.forEach((a, i) => out.forEach((b, j) => { if (i < j && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5) bad.push(`${a.part}×${b.part}`); }));
      return bad;
    };
    const parts = (r) => r.out.map((o) => o.part).join(',');
    const ctx = await open('scene=live&basemap=world&theme=light&view=mid&n=300&alt=off&trail=off&color=1&h=24rem');
    const { page } = ctx;
    await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate]', { timeout: 30000 });
    await tiles(page);
    let r = await regions(page);
    check(`layout: a 24rem map, nothing collides (${parts(r)})`, collisions(r).length === 0, collisions(r).join(' '));
    // The key: folded at first on a map under 36rem tall; opened, a real list, a named region.
    const toggle = await page.$('[data-geomap-part="key-toggle"]');
    const keyState = () => page.evaluate(() => ({ expanded: document.querySelector('[data-geomap-part="key-toggle"]')?.getAttribute('aria-expanded'), body: !document.querySelector('[data-geomap-part="key-body"]')?.hidden, lists: document.querySelectorAll('[data-geomap-part="key"] [data-geomap-part="key-body"] ul, [data-geomap-part="key"] [data-geomap-part="key-body"] [role="list"]').length, name: document.querySelector('[data-geomap-part="key"]')?.getAttribute('aria-label') }));
    const k0 = await keyState();
    check('layout: a 24rem map starts with the key folded', !!toggle && k0.expanded === 'false' && !k0.body, JSON.stringify(k0));
    await page.screenshot({ path: join(SHOTS, 'geomap-layout-24rem.png') });
    if (toggle) await toggle.click();
    const k1 = await keyState();
    check('layout: one layer: opened, the key is a named region holding a list', k1.expanded === 'true' && k1.body && k1.lists > 0 && k1.name === 'Flights: key', JSON.stringify(k1));
    r = await regions(page);
    check('layout: open, nothing collides', collisions(r).length === 0, collisions(r).join(' '));
    await page.screenshot({ path: join(SHOTS, 'geomap-layout-24rem-key-open.png') });
    // "/" from the map goes to the search; typing opens the results, inside the frame.
    await page.focus('canvas[data-geomap-part="surface"]');
    await page.keyboard.press('/');
    await page.waitForFunction(() => document.activeElement?.getAttribute('role') === 'combobox', null, { timeout: 2000 }).catch(() => {});
    check('layout: "/" on the map focuses the search, the slash not typed', await page.evaluate(() => document.activeElement?.getAttribute('role') === 'combobox' && document.activeElement.value === ''));
    await page.keyboard.type('IL');
    await page.waitForSelector('[data-geomap-part="find-results"]:not([hidden]) [role="option"]', { timeout: 5000 }).catch(() => {});
    const res = await page.evaluate(() => { const f = document.querySelector('[data-geomap-part="frame"]').getBoundingClientRect(); const e = document.querySelector('[data-geomap-part="find-results"]'); const x = e.getBoundingClientRect(); return { n: e.querySelectorAll('[role="option"]').length, inside: x.top >= f.top && x.bottom <= f.bottom + 0.5 && x.left >= f.left && x.right <= f.right, h: Math.round(x.height) }; });
    check('layout: the results drop under the search, inside the frame', res.n > 0 && res.inside, JSON.stringify(res));
    await page.screenshot({ path: join(SHOTS, 'geomap-layout-results.png') });
    // A pick opens the card under the search; still nothing collides.
    await page.keyboard.press('Enter');
    await page.waitForSelector('[data-geomap-part="card"]', { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(900);
    r = await regions(page);
    check(`layout: with the card, nothing collides (${parts(r)})`, r.out.some((o) => o.part === 'card') && collisions(r).length === 0, collisions(r).join(' '));
    const k2 = await keyState();
    check('layout: the key folds while the card is open', k2.expanded === 'false' && !k2.body, JSON.stringify(k2));
    await page.screenshot({ path: join(SHOTS, 'geomap-layout-card.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    const k3 = await keyState();
    check('layout: the card closed, the key is back open', k3.expanded === 'true' && k3.body, JSON.stringify(k3));
    // Drift: mid-drag, every name has moved with the map (a flat drag moves each point by the pointer's step).
    const engine = await (await page.$('[data-geomap-part="engine"]')).boundingBox();
    const start = await page.evaluate(({ x, y, w, h }) => {
      for (let gy = 0.35; gy < 0.9; gy += 0.1) for (let gx = 0.55; gx < 0.85; gx += 0.05) {
        const px = x + w * gx; const py = y + h * gy;
        if (document.elementFromPoint(px, py)?.matches('canvas')) return { x: px, y: py };
      }
      return null;
    }, { x: engine.x, y: engine.y, w: engine.width, h: engine.height });
    const named = () => page.$$eval('[data-geomap-part="label"]', (els) => Object.fromEntries(els.map((e) => { const q = e.getBoundingClientRect(); return [e.textContent, [q.left, q.top]]; })));
    const frames = (n) => page.evaluate((k) => new Promise((done) => { let i = 0; const step = () => (++i >= k ? done() : requestAnimationFrame(step)); requestAnimationFrame(step); }), n);
    let drift = null;
    if (start) {
      const before = await named();
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      const dx = -90; const dy = -45;
      for (let i = 1; i <= 6; i++) await page.mouse.move(start.x + (dx * i) / 6, start.y + (dy * i) / 6);
      await frames(2);
      const mid = await named();
      const shared = Object.keys(before).filter((t) => mid[t]);
      const offs = shared.map((t) => Math.hypot(mid[t][0] - before[t][0] - dx, mid[t][1] - before[t][1] - dy));
      await page.screenshot({ path: join(SHOTS, 'geomap-drift-mid-drag.png') });
      await page.mouse.up();
      drift = { names: shared.length, max: offs.length ? +Math.max(...offs).toFixed(2) : null };
    }
    check('layout: mid-drag, the names stay on their points (at most 2 px off)', !!drift && drift.names > 0 && drift.max <= 2, JSON.stringify({ start, drift }));
    // The right-click menu: on empty map (the point as its heading, the map's rows), and on a feature (it first).
    const menuRows = () => page.$$eval('[data-context-menu] [role="menuitem"], [data-context-menu] [role="menuitemcheckbox"]', (els) => els.map((e) => e.textContent));
    const menuBox = () => page.evaluate(() => { const m = document.querySelector('[data-context-menu]')?.getBoundingClientRect(); const f = document.querySelector('[data-geomap-part="frame"]').getBoundingClientRect(); return m ? { inside: m.left >= f.left - 0.5 && m.right <= f.right + 0.5 && m.top >= f.top - 0.5 && m.bottom <= f.bottom + 0.5, heading: document.querySelector('[data-context-menu-heading]')?.textContent ?? '' } : null; });
    if (start) {
      await page.waitForTimeout(800);
      const empty = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.matches('canvas') ? { x, y } : null, start);
      if (empty) {
        await page.mouse.click(empty.x, empty.y, { button: 'right' });
        await page.waitForSelector('[data-context-menu]', { timeout: 3000 }).catch(() => {});
        const rows = await menuRows(); const box = await menuBox();
        check('menu: a right-click on the map opens it inside the frame, headed by the point', !!box && box.inside && /^(\d+ here · )?-?\d+\.\d{5}, -?\d+\.\d{5}$/.test(box.heading) && ['Centre here', 'Zoom in here', 'Zoom out', 'Copy coordinates', 'Reset view'].every((r) => rows.includes(r)), JSON.stringify({ box, rows }));
        await page.screenshot({ path: join(SHOTS, 'geomap-menu-empty.png') });
        await page.keyboard.press('Escape');
        // The menu may leave with an exit motion: wait for it to go rather than reading the next frame.
        await page.waitForSelector('[data-context-menu]', { state: 'detached', timeout: 2000 }).catch(() => {});
        check('menu: Escape closes it, focus on the map', (await page.$('[data-context-menu]')) === null && (await page.evaluate(() => document.activeElement?.getAttribute('data-geomap-part'))) === 'surface');
      }
      const btn = await page.$('[data-geomap-part="feature"][data-layer="flights"]');
      if (btn) {
        const name = await btn.getAttribute('aria-label');
        await btn.click({ button: 'right' });
        await page.waitForSelector('[data-context-menu]', { timeout: 3000 }).catch(() => {});
        const rows = await menuRows();
        check('menu: on a feature, it comes first, Follow beside it', rows[0] === name && rows.includes(`Follow ${name}`), JSON.stringify(rows));
        await page.screenshot({ path: join(SHOTS, 'geomap-menu-feature.png') });
        await page.keyboard.press('Escape');
      } else check('menu: a feature button to right-click', false);
      // From the keyboard: Shift+F10 on the surface opens it at the centre.
      await page.focus('canvas[data-geomap-part="surface"]');
      await page.keyboard.press('Shift+F10');
      const opened = await page.waitForSelector('[data-context-menu]', { timeout: 3000 }).then(() => true, () => false);
      const focused = opened && await page.waitForFunction(() => !!document.querySelector('[data-context-menu]')?.contains(document.activeElement), null, { timeout: 2000 }).then(() => true, () => false);
      check('menu: Shift+F10 on the map opens it, focus on its first row', opened && focused, JSON.stringify({ opened, focused, active: await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)) }));
      await page.keyboard.press('Escape');
    }
    await clean('layout-24rem', ctx);
    // Layers: three layers, each a checkbox; hiding one takes it off the map, out of Find and out of the summary.
    {
      const lc = await open('scene=air&basemap=world&theme=light&view=europe&n=300&alt=off&trail=off');
      const lp = lc.page;
      await lp.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate]', { timeout: 30000 });
      await tiles(lp);
      // A 30rem map starts folded: open the panel.
      await lp.click('[data-geomap-part="key-toggle"]');
      const boxes = await lp.$$eval('[data-geomap-part="layer-list"] input[type="checkbox"]', (els) => els.map((e) => [e.closest('label').querySelector('[data-geomap-part="layer-name"]').textContent, e.checked]));
      check('layers: a checkbox per layer, all shown', JSON.stringify(boxes) === JSON.stringify([['Airports', true], ['Routes', true], ['Flights', true]]), JSON.stringify(boxes));
      // The key is a strict grid: 12px padding at the sides and foot (the toggle is its head); each key's title and swatches start at its layer's
      // name; one step per line; every count ends on one right edge.
      await lp.waitForTimeout(600);
      const g = await lp.evaluate(() => {
        const r = (e) => e.getBoundingClientRect();
        const body = document.querySelector('[data-geomap-part="key-body"]'); const cs = getComputedStyle(body);
        const out = { pad: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft], bad: [] };
        out.rights = [...body.querySelectorAll('[data-geomap-part="count"]')].map((e) => Math.round(r(e).right));
        for (const li of body.querySelectorAll('[data-geomap-part="layer-list"] > li')) {
          const name = Math.round(r(li.querySelector('[data-geomap-part="layer-name"]')).left);
          const starts = [...li.querySelectorAll('[data-legend-title]')].map((e) => Math.round(r(e).left));
          const swatches = [...li.querySelectorAll('[data-geomap-part="legend"] li:not([data-legend-title]):not([data-legend-note]):not([data-legend-heat]) > svg:first-child')].map((e) => Math.round(r(e).left));
          const steps = [...li.querySelectorAll('[data-legend-class], [data-legend-category], [data-legend-state], [data-legend-point]')].map((e) => Math.round(r(e.querySelector('span')).top));
          if ([...starts, ...swatches].some((x) => Math.abs(x - name) > 1)) out.bad.push(`indent ${name}: ${[...starts, ...swatches]}`);
          if (steps.some((t, i) => i > 0 && t <= steps[i - 1])) out.bad.push(`steps share a line: ${steps}`);
        }
        out.labels = [...new Set([...body.querySelectorAll('[data-geomap-part="legend"] li:not([data-legend-heat]) > svg + span')].map((e) => Math.round(r(e).left)))];
        if (out.labels.length > 1) out.bad.push(`labels start at ${out.labels}`);
        const t = document.querySelector('[data-geomap-part="key-toggle"]'); const tr = document.createRange(); tr.selectNodeContents(t);
        out.toggleText = Math.round([...tr.getClientRects()].find((x) => x.width > 0)?.left - r(t).left);
        if (out.toggleText < 12) out.bad.push(`toggle text at ${out.toggleText}px`);
        return out;
      });
      check('layers: the key is one grid (12px sides and foot, one indent, one step per line, one count edge)', g.pad.slice(1).every((p) => p === '12px') && g.bad.length === 0 && g.rights.length > 0 && Math.max(...g.rights) - Math.min(...g.rights) <= 1, JSON.stringify(g));
      await lp.click('[data-geomap-layer="flights"] input[type="checkbox"]');
      await lp.waitForTimeout(1200);
      const after = await lp.evaluate(() => ({ buttons: document.querySelectorAll('[data-geomap-part="feature"][data-layer="flights"]').length, summary: document.querySelector('[data-geomap-summary]')?.textContent ?? '', hidden: !!document.querySelector('[data-geomap-layer="flights"][data-geomap-layer-hidden]') }));
      check('layers: Flights hidden: no buttons, not in the summary', after.hidden && after.buttons === 0 && !/Flights/.test(after.summary), JSON.stringify(after));
      await lp.screenshot({ path: join(SHOTS, 'geomap-layers-hidden.png') });
      await lp.click('[data-geomap-layer="flights"] input[type="checkbox"]');
      await lp.waitForFunction(() => /Flights/.test(document.querySelector('[data-geomap-summary]')?.textContent ?? ''), null, { timeout: 8000 }).catch(() => {});
      check('layers: shown again, back in the summary', /Flights/.test(await summaryText(lp)), await summaryText(lp));
      await clean('layers', lc);
    }
    // The tile (9rem): search is a button, the key is folded, Full screen only; nothing collides.
    for (const theme of ['light', 'dark']) {
      const t = await open(`scene=tile&basemap=world&theme=${theme}`);
      await t.page.waitForSelector('[data-geomap-part="feature"]', { timeout: 30000 }).catch(() => {});
      await t.page.waitForTimeout(800);
      const rt = await regions(t.page);
      const kt = await t.page.evaluate(() => ({ expanded: document.querySelector('[data-geomap-part="key-toggle"]')?.getAttribute('aria-expanded') ?? null, findButton: !!document.querySelector('[data-geomap-part="find-open"]')?.getBoundingClientRect().width }));
      check(`layout-tile-${theme}: nothing collides (${parts(rt)})`, collisions(rt).length === 0, collisions(rt).join(' '));
      check(`layout-tile-${theme}: the search is a button, the key (if any) folded`, kt.findButton && kt.expanded !== 'true', JSON.stringify(kt));
      await t.page.screenshot({ path: join(SHOTS, `geomap-layout-tile-${theme}.png`) });
      await clean(`layout-tile-${theme}`, t);
    }
  }
  if (LAYOUT_ONLY) break phase2;
  // Points by density: auto picks the drawing by the count in view; names beside markers;
  // the followed on top; no table and no ⋯ on screen, the summary says the view; fps at 10k, flat and raised.
  {
    const modeOf = (page) => page.$eval('[data-geomap-part="canvas-root"]', (e) => /flights:(\w+)/.exec(e.getAttribute('data-geomap-points') ?? '')?.[1] ?? null);
    const waitMode = (page, want) => page.waitForFunction((w) => new RegExp(`flights:${w}\\b`).test(document.querySelector('[data-geomap-part="canvas-root"]')?.getAttribute('data-geomap-points') ?? ''), want, { timeout: 15000 }).then(() => true, () => false);
    const labels = (page) => page.$$eval('[data-geomap-part="label"]', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent, l: r.left, r: r.right, top: r.top, b: r.bottom }; }));
    const overlap = (ls) => ls.some((a, i) => ls.some((b, j) => i < j && a.l < b.r && b.l < a.r && a.top < b.b && b.top < a.b));
    for (const theme of ['light', 'dark']) {
      const base = `scene=live&basemap=world&theme=${theme}&n=10000&alt=off&trail=off&color=1`;
      // World: 10k in view, density.
      let ctx = await open(`${base}&view=world`);
      let { page } = ctx;
      await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate]', { timeout: 60000 });
      check(`points-${theme}: the world view of 10k draws density`, await waitMode(page, 'density'), String(await modeOf(page)));
      await tiles(page);
      check(`points-${theme}: no names at density`, (await labels(page)).length === 0);
      const noteText = await page.waitForSelector('[data-geomap-part="note"]', { timeout: 5000 }).then((e) => e.textContent(), () => '');
      check(`points-${theme}: the note offers the search`, /zoom in, or search\./.test(noteText), `${noteText} | ${await page.evaluate(() => document.querySelector('[data-geomap-summary]')?.textContent ?? '')}`);
      // The key's text, folded or open (a 30rem map starts with it folded).
      const keyText = () => page.evaluate(() => document.querySelector('[data-geomap-part="key"]')?.textContent ?? '');
      check(`points-${theme}: density is lightness, so the key lists no altitude shades`, !/Altitude/.test(await keyText()));
      await page.screenshot({ path: join(SHOTS, `points-world-${theme}.png`), fullPage: true });
      await clean(`points-world-${theme}`, ctx);
      // Mid zoom: count bubbles.
      ctx = await open(`${base}&view=mid`); page = ctx.page;
      await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate]', { timeout: 60000 });
      const mid = await waitMode(page, '(cluster|dot)');
      await tiles(page);
      check(`points-${theme}: mid zoom draws bubbles or dots`, mid, String(await modeOf(page)));
      await page.screenshot({ path: join(SHOTS, `points-mid-${theme}.png`), fullPage: true });
      await clean(`points-mid-${theme}`, ctx);
      // High zoom: markers, named where the names fit.
      ctx = await open(`${base}&view=close`); page = ctx.page;
      await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate]', { timeout: 60000 });
      check(`points-${theme}: high zoom draws markers`, await waitMode(page, 'icon'), String(await modeOf(page)));
      await tiles(page);
      check(`points-${theme}: markers are shaded by altitude, with the steps in the key`, /Altitude/.test(await keyText()));
      const ls = await labels(page);
      check(`points-${theme}: markers are named beside them, no two names overlapping`, ls.length > 0 && !overlap(ls), `${ls.length} names`);
      check(`points-${theme}: the names are hidden from assistive technology`, await page.$$eval('[data-geomap-part="label"]', (els) => els.every((e) => e.getAttribute('aria-hidden') === 'true')));
      await page.screenshot({ path: join(SHOTS, `points-close-${theme}.png`), fullPage: true });
      // Following: chosen, Follow; the rest step back (a shot), the map stays at or under the cap.
      const plane = await page.$('[data-geomap-part="feature"][data-layer="flights"]');
      if (plane) {
        await plane.focus(); await page.keyboard.press('Enter');
        // Follow is in the chosen feature's card (the chip under the search only while no card is open).
        const followBtn = await page.waitForSelector('[data-geomap-part="card"] [data-geomap-card="actions"] button, [data-geomap-part="follow"]', { timeout: 5000 }).catch(() => null);
        if (followBtn) {
          await followBtn.click();
          await page.waitForFunction(() => !!window.__follow, null, { timeout: 5000 }).catch(() => {});
          await page.waitForTimeout(1500);
          check(`points-${theme}: following`, !!(await page.evaluate(() => window.__follow)));
          // The followed name starts past its ring; the others step back with their markers.
          const lab = await page.evaluate(() => ({ ring: document.querySelectorAll('[data-geomap-part="label"][data-geomap-label-ring]').length, dim: document.querySelectorAll('[data-geomap-part="label"][data-geomap-label-dim]').length, all: document.querySelectorAll('[data-geomap-part="label"]').length }));
          check(`points-${theme}: the followed name clears its ring, the others are dimmed (${JSON.stringify(lab)})`, lab.ring <= 1 && lab.dim === lab.all - lab.ring);
          await page.screenshot({ path: join(SHOTS, `points-following-${theme}.png`), fullPage: true });
        } else check(`points-${theme}: Follow offered`, false);
      } else check(`points-${theme}: a plane button at high zoom`, false);
      await clean(`points-close-${theme}`, ctx);
      // Nothing table-like on screen: the hidden summary says the view; the dense menu stays.
      ctx = await open(`${base}&view=close`); page = ctx.page;
      await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate]', { timeout: 60000 });
      await tiles(page);
      check(`points-${theme}: no table, switch or ⋯ on screen`, await noTableOnScreen(page));
      await page.waitForFunction(() => /Nearest the centre/.test(document.querySelector('[data-geomap-summary]')?.textContent ?? ''), null, { timeout: 5000 }).catch(() => {});
      const said = await summaryText(page);
      check(`points-${theme}: the hidden summary counts the view and names the five nearest`, /^In view: Flights [\d,]+\. Nearest the centre: [^,]+(, [^,]+){4}\.$/.test(said), said);
      check(`points-${theme}: the summary is visually hidden`, await page.$eval('[data-geomap-summary]', (e) => { const r = e.getBoundingClientRect(); return r.width <= 1 && r.height <= 1; }));
      await clean(`points-summary-${theme}`, ctx);
    }
    // fps at 10k (auto), flat and raised (reported, not gated).
    for (const [name, query] of [['points-10k-flat', 'scene=live&basemap=world&theme=light&view=us&n=10000&trail=off&alt=off'], ['points-10k-raised', 'scene=live&basemap=world&theme=light&view=us&n=10000&3d=1']]) {
      const ctx = await open(query);
      await ctx.page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate]', { timeout: 60000 }).catch(() => {});
      if (name.endsWith('raised')) await ctx.page.click('[data-geomap-pad="tilt"]').catch(() => {});
      await tiles(ctx.page);
      const m = await ctx.page.evaluate(() => new Promise((ok) => {
        const ds = []; let last = performance.now(); let long = 0; const end = last + 6000;
        try { new PerformanceObserver((l) => { long += l.getEntries().length; }).observe({ type: 'longtask', buffered: false }); } catch { /* not supported */ }
        const tick = (t) => { ds.push(t - last); last = t; if (t < end) requestAnimationFrame(tick); else ok({ ds, long }); };
        requestAnimationFrame(tick);
      }));
      const sorted = [...m.ds].sort((a, b) => a - b);
      perf[name] = { mode: await modeOf(ctx.page), frames: m.ds.length, fps: +(m.ds.length / 6).toFixed(1), p50: +sorted[Math.floor(sorted.length / 2)].toFixed(1), p95: +sorted[Math.floor(sorted.length * 0.95)].toFixed(1), longTasks: m.long, rate: await ctx.page.$eval('[data-geomap-part="canvas-root"]', (e) => e.getAttribute('data-geomap-motion-rate')).catch(() => null) };
      results.push({ name: `perf ${name} (reported, not gated)`, ok: true, detail: JSON.stringify(perf[name]) });
      await ctx.page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
      await clean(name, ctx);
    }
    writeFileSync(join(OUT, 'perf-points.json'), JSON.stringify(perf, null, 1));
  }
  if (POINTS_ONLY) break phase2;
  // Find: by a registration (not in the name), by keyboard; the map moves to it; focus goes into its card, Follow is in it.
  for (const theme of ['light', 'dark']) {
    const tag = `find-${theme}`;
    const ctx = await open(`scene=live&basemap=world&theme=${theme}&view=world&n=300&alt=off&trail=off`);
    const { page } = ctx;
    await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate]', { timeout: 30000 });
    await tiles(page);
    await page.click('[data-geomap-part="find"] input[role="combobox"]');
    await page.keyboard.type('N7012Q');
    await page.waitForSelector('[role="option"]', { timeout: 5000 });
    const options = await page.$$eval('[role="option"]', (els) => els.map((e) => e.textContent));
    check(`${tag}: a registration finds its flight`, options.length === 1 && options[0].startsWith('IL112'), options.join(' | '));
    await page.screenshot({ path: join(SHOTS, `geomap-find-open-${theme}.png`) });
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__selected?.key === 'f12', null, { timeout: 5000 }).catch(() => {});
    check(`${tag}: Enter chooses it`, (await page.evaluate(() => window.__selected?.key)) === 'f12', JSON.stringify(await page.evaluate(() => window.__selected)));
    await page.waitForTimeout(900);
    // The map moved to it: the chosen flight is now in view, with few enough around it to be a button.
    const chosen = await page.$('[data-geomap-part="feature"][data-layer="flights"][aria-pressed="true"]');
    check(`${tag}: the map moved to it (its button is in view, pressed)`, !!chosen && (await chosen.getAttribute('aria-label')) === 'IL112');
    check(`${tag}: said with its values`, /^IL112 chosen: Flights\. Heading \d+°, speed \d+ m\/s.*\.$/.test(await note(page)), await note(page));
    // A keyboard pick takes focus into the card under the search; Close, then Follow.
    await page.waitForFunction(() => document.activeElement?.getAttribute('data-geomap-part') === 'card', null, { timeout: 3000 }).catch(() => {});
    check(`${tag}: focus moves into the card`, (await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'IL112: details', await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120) ?? ''));
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    check(`${tag}: Follow is in the card, after Close`, (await page.evaluate(() => document.activeElement?.textContent)) === 'Follow', await page.evaluate(() => document.activeElement?.textContent ?? ''));
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__follow === 'f12', null, { timeout: 3000 }).catch(() => {});
    check(`${tag}: Follow starts from there`, (await page.evaluate(() => window.__follow)) === 'f12');
    await page.screenshot({ path: join(SHOTS, `geomap-find-chosen-${theme}.png`) });
    // Find again by keyboard, from the map: Escape closes it with nothing chosen; nothing table-like appears.
    await page.click('[data-geomap-part="find"] input[role="combobox"]');
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('IL1');
    await page.waitForTimeout(400);
    const query = await page.evaluate(() => document.activeElement?.value ?? null);
    // The live layer holds what was loaded for the view (zoomed in on IL112 now), so the matches are those.
    const opts = await page.waitForSelector('[role="option"]', { timeout: 5000 }).then(() => page.$$eval('[role="option"]', (els) => els.map((e) => e.textContent ?? '')), () => []);
    check(`${tag}: a part of a name lists the loaded matches`, query === 'IL1' && opts.length >= 1 && opts.every((t) => t.startsWith('IL1')), `${opts.length} for ${JSON.stringify(query)}`);
    await page.keyboard.press('Escape');
    check(`${tag}: Escape keeps the choice`, (await page.evaluate(() => window.__selected?.key)) === 'f12');
    check(`${tag}: no table, switch or ⋯ on screen`, await noTableOnScreen(page));
    await clean(tag, ctx);
  }

  // A dense live view: 2000 planes, no buttons; clicks over the map choose one or open the menu of the ones there.
  {
    const tag = 'dense';
    const ctx = await open('scene=live&basemap=world&view=us&n=2000&alt=off&trail=off');
    const { page } = ctx;
    await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate]', { timeout: 30000 });
    await tiles(page);
    check(`${tag}: too many for buttons`, (await flightButtons(page)) === 0 && !!(await page.$('[data-geomap-part="note"]')));
    const frame = await (await page.$('[data-geomap-part="engine"]')).boundingBox();
    let chose = 0; let menus = 0; let menuShot = false; let menuOk = true; const names = [];
    for (let gy = 0; gy < 6; gy++) {
      for (let gx = 0; gx < 8; gx++) {
        const x = frame.x + 60 + gx * ((frame.width - 220) / 7); const y = frame.y + 90 + gy * ((frame.height - 140) / 5);
        // Only on the map: the left column holds the search, the card and the Layers panel.
        if (!(await page.evaluate(({ x, y }) => !document.elementFromPoint(x, y)?.closest('[data-geomap-part="dock"] > *, [data-geomap-part="dock-foot"] > *'), { x, y }))) continue;
        const was = await page.evaluate(() => window.__selected?.key ?? null);
        await page.mouse.click(x, y);
        await page.waitForTimeout(120);
        const menu = await page.$('[data-context-menu] [role="menu"]');
        if (menu) {
          menus++;
          const label = await menu.getAttribute('aria-label');
          const items = await menu.$$eval('[role="menuitem"]', (els) => els.map((e) => e.textContent));
          const n = Number(/^(\d+) here: /.exec(label ?? '')?.[1]);
          menuOk = menuOk && n >= 2 && items.length === Math.min(n, 12) + (n > 12 ? 1 : 0) && (await page.evaluate(() => document.activeElement?.getAttribute('role'))) === 'menuitem';
          names.push(label);
          const heading = await page.$eval('[data-context-menu-heading]', (e) => e.textContent).catch(() => null);
          menuOk = menuOk && heading === `${n} here`;
          if (!menuShot) { await page.screenshot({ path: join(SHOTS, 'geomap-dense-chooser.png') }); menuShot = true; }
          if (menus === 1) {
            await page.keyboard.press('ArrowDown');
            await page.keyboard.press('Enter');
            await page.waitForTimeout(100);
            check(`${tag}: the menu's pick chooses that flight`, (await page.evaluate(() => window.__selected?.key ?? null)) !== null && !(await page.$('[data-context-menu]')));
            // A keyboard pick moves focus into the chosen feature's card (Escape there returns to the map).
            check(`${tag}: focus goes to the chosen feature's card`, await page.evaluate(() => !!document.activeElement?.closest('[data-geomap-part="card"]')), String(await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80))));
            await page.keyboard.press('Escape'); await page.waitForTimeout(60);
          } else {
            await page.keyboard.press('Escape');
            await page.waitForTimeout(60);
          }
        } else if ((await page.evaluate(() => window.__selected?.key ?? null)) !== was) chose++;
      }
    }
    check(`${tag}: a click on one plane chooses it`, chose > 0, `${chose} of 48 clicks`);
    check(`${tag}: a click on several opens the menu listing them, nearest first, focus on its first row`, menus > 0 && menuOk, `${menus} menus; ${names.slice(0, 3).join(' / ')}`);
    await clean(tag, ctx);
  }
  // The same chooser in dark (a shot).
  {
    const ctx = await open('scene=live&basemap=world&theme=dark&view=us&n=2000&alt=off&trail=off');
    const { page } = ctx;
    await page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate]', { timeout: 30000 });
    await tiles(page);
    const frame = await (await page.$('[data-geomap-part="engine"]')).boundingBox();
    let shot = false;
    for (let gy = 0; gy < 6 && !shot; gy++) for (let gx = 0; gx < 8 && !shot; gx++) {
      await page.mouse.click(frame.x + 60 + gx * ((frame.width - 220) / 7), frame.y + 90 + gy * ((frame.height - 140) / 5));
      await page.waitForTimeout(120);
      if (await page.$('[data-context-menu] [role="menu"]')) { await page.screenshot({ path: join(SHOTS, 'geomap-dense-chooser-dark.png') }); shot = true; }
    }
    check('dense-dark: the chooser opens', shot);
    await clean('dense-dark', ctx);
  }
  if (FIND_ONLY) break phase2;

  // The anchor: with no terrain, `symbol-height-anchor: 'absolute'` draws exactly as `ground` and as
  // leaving it out; the offset alone raises the symbol. So the style leaves the anchor out.
  {
    const shots = {};
    for (const [anchorV, offset] of [['none', 0], ['none', 40000], ['ground', 40000], ['absolute', 40000]]) {
      const ctx = await open(`scene=anchor&anchor=${anchorV}&offset=${offset}`);
      await ctx.page.waitForSelector('[data-proof][data-idle="1"]', { timeout: 30000 });
      shots[`${anchorV}-${offset}`] = await (await ctx.page.$('[data-proof]')).screenshot();
      if (anchorV === 'absolute') check('anchor: MapLibre 6.16 accepts symbol-height-anchor: absolute', (await ctx.page.evaluate(() => window.__anchor?.accepted)) === 'absolute');
      await clean(`anchor-${anchorV}-${offset}`, ctx);
    }
    check('anchor: the offset raises the symbol', !shots['none-0'].equals(shots['none-40000']));
    check('anchor: absolute draws as ground and as no anchor without terrain (a no-op; the offset is the fallback)', shots['absolute-40000'].equals(shots['ground-40000']) && shots['absolute-40000'].equals(shots['none-40000']));
  }

  // A live source: the fake bbox API loads for the view; planes move between fixes (updateData).
  for (const theme of ['light', 'dark']) {
    const tag = `live-${theme}`;
    const ctx = await open(`scene=air&basemap=world&theme=${theme}&view=us&3d=1&n=40`);
    const { page } = ctx;
    await page.waitForSelector('[data-geomap-part="feature"][data-layer="flights"]', { timeout: 30000 });
    await tiles(page);
    check(`${tag}: flights load for the view and are buttons`, (await flightButtons(page)) > 0, `${await flightButtons(page)}`);
    const rate = await page.$eval('[data-geomap-part="canvas-root"]', (e) => e.getAttribute('data-geomap-motion-rate'));
    check(`${tag}: the motion loop runs (rate attribute)`, ['30', '10', 'fix'].includes(rate ?? ''), String(rate));
    let before = await positions(page);
    check(`${tag}: planes move between fixes`, await movedFrom(page, before, 3000));
    await page.screenshot({ path: join(SHOTS, `geomap-${tag}.png`), fullPage: true });
    if (theme === 'light') {
      // A failure: the chip with Retry, the planes kept; Retry loads again.
      await page.evaluate(() => { window.__fail = true; });
      await page.click('[data-geomap-pad="west"]');
      const chip = await page.waitForSelector('[data-geomap-chip="error"]', { timeout: 10000 }).then(() => true, () => false);
      check('live: a failure says so with Retry', chip && (await page.$('button[aria-label="Retry Flights"]')) !== null);
      check('live: the last planes are kept on a failure', (await flightButtons(page)) > 0);
      await page.screenshot({ path: join(SHOTS, 'geomap-live-light-error.png'), fullPage: true });
      await page.evaluate(() => { window.__fail = false; });
      await page.click('button[aria-label="Retry Flights"]');
      check('live: Retry loads again and clears the chip', await page.waitForSelector('[data-geomap-chip="error"]', { state: 'detached', timeout: 10000 }).then(() => true, () => false));

      // 3D view from the controls: pressed, the compass is there from the start, the drawing changes (planes and arcs raised).
      check('3d: the compass is there before the map turns', (await page.$('[data-geomap-pad="compass"]')) !== null);
      check('3d: 3D view is a toggle, off while flat', (await page.$eval('[data-geomap-pad="tilt"]', (b) => `${b.getAttribute('aria-label')}|${b.getAttribute('aria-pressed')}`)) === '3D view|false');
      const flatShot = await (await page.$('[data-geomap-part="frame"]')).screenshot();
      await page.click('[data-geomap-pad="tilt"]');
      await page.waitForFunction(() => document.querySelector('[data-geomap-pad="tilt"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 5000 });
      await tiles(page);
      const tilted = await (await page.$('[data-geomap-part="frame"]')).screenshot();
      check('3d: 3D view is pressed and the drawing changes', !tilted.equals(flatShot));
      await page.screenshot({ path: join(SHOTS, 'geomap-live-light-tilted.png'), fullPage: true });
      // Rotate by keyboard: Shift+Right turns; the compass says how far; a click on it puts it back.
      await page.focus('canvas[data-geomap-part="surface"]');
      check('3d: the surface names Shift with the arrows', /Shift/.test(await page.$eval('canvas[data-geomap-part="surface"]', (c) => c.getAttribute('aria-label'))));
      await page.keyboard.press('Shift+ArrowRight');
      const turned = await page.waitForFunction(() => /turned \d+°/.test(document.querySelector('[data-geomap-pad="compass"]')?.getAttribute('aria-label') ?? ''), null, { timeout: 5000 }).then(() => true, () => false);
      check('3d: Shift+Right turns the map and the compass says how far', turned, await page.$eval('[data-geomap-pad="compass"]', (b) => b.getAttribute('aria-label')).catch(() => ''));
      await page.screenshot({ path: join(SHOTS, 'geomap-live-light-turned.png'), fullPage: true });
      await page.focus('[data-geomap-pad="compass"]');
      await page.keyboard.press('Enter');
      const flat = await page.waitForFunction(() => document.querySelector('[data-geomap-pad="tilt"]')?.getAttribute('aria-pressed') === 'false' && !/turned/.test(document.querySelector('[data-geomap-pad="compass"]')?.getAttribute('aria-label') ?? ''), null, { timeout: 5000 }).then(() => true, () => false);
      check('3d: the compass by keyboard resets north and tilt', flat);
      check('3d: the compass stays, with focus on it', (await page.evaluate(() => document.activeElement?.getAttribute('data-geomap-pad'))) === 'compass');
      // A drag on the compass turns (across) and tilts (up); a click puts it back.
      const cb = await (await page.$('[data-geomap-pad="compass"]')).boundingBox();
      await page.mouse.move(cb.x + cb.width / 2, cb.y + cb.height / 2);
      await page.mouse.down();
      for (let k = 1; k <= 6; k++) await page.mouse.move(cb.x + cb.width / 2 + k * 10, cb.y + cb.height / 2 - k * 8);
      await page.mouse.up();
      await page.waitForTimeout(400);
      const dragged = await page.evaluate(() => ({ compass: document.querySelector('[data-geomap-pad="compass"]')?.getAttribute('aria-label'), tilt: document.querySelector('[data-geomap-pad="tilt"]')?.getAttribute('aria-pressed') }));
      check('3d: a drag on the compass turns and tilts the map', /turned \d+°/.test(dragged.compass ?? '') && dragged.tilt === 'true', JSON.stringify(dragged));
      await page.screenshot({ path: join(SHOTS, 'geomap-live-light-compass-drag.png'), fullPage: true });
      await page.click('[data-geomap-pad="compass"]');
      const back = await page.waitForFunction(() => document.querySelector('[data-geomap-pad="tilt"]')?.getAttribute('aria-pressed') === 'false' && !/turned/.test(document.querySelector('[data-geomap-pad="compass"]')?.getAttribute('aria-label') ?? ''), null, { timeout: 5000 }).then(() => true, () => false);
      check('3d: a click on the compass resets north and tilt', back);
      // Full screen: the figure covers the window, the button says Exit; Escape on the map ends it.
      await page.click('[data-geomap-part="fullscreen"]');
      await page.waitForTimeout(400);
      const fs = await page.evaluate(() => { const f = document.querySelector('figure[data-geomap="root"]'); const r = f.getBoundingClientRect(); return { on: f.hasAttribute('data-geomap-full'), w: Math.round(r.width), h: Math.round(r.height), label: document.querySelector('[data-geomap-part="fullscreen"]').getAttribute('aria-label') }; });
      check('fullscreen: the map covers the window', fs.on && fs.w === 1280 && fs.h >= 890 && fs.label === 'Exit full screen', JSON.stringify(fs));
      await page.screenshot({ path: join(SHOTS, 'geomap-live-light-fullscreen.png') });
      await page.focus('canvas[data-geomap-part="surface"]');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      check('fullscreen: Escape on the map ends it', !(await page.evaluate(() => document.querySelector('figure[data-geomap="root"]').hasAttribute('data-geomap-full'))));

      // Follow: choose a plane, Follow in the head, said; a pan by key ends it, said.
      const plane = await page.$('[data-geomap-part="feature"][data-layer="flights"]');
      const call = await plane.getAttribute('aria-label');
      await plane.focus(); await page.keyboard.press('Enter');
      const followBtn = await page.waitForSelector('[data-geomap-part="card"] [data-geomap-card="actions"] button, [data-geomap-part="follow"]', { timeout: 5000 }).catch(() => null);
      check('follow: a Follow button in the card once a plane is chosen', !!followBtn);
      if (followBtn) {
        await followBtn.click();
        const said = await page.waitForFunction((c) => [...document.querySelectorAll('[role="status"]')].some((e) => e.textContent === `Following ${c}`), call, { timeout: 5000 }).then(() => true, () => false);
        check('follow: "Following X" is said', said, call);
        before = await positions(page);
        await page.waitForTimeout(1200);
        const btn = await page.evaluate((c) => { const b = [...document.querySelectorAll('[data-geomap-part="feature"]')].find((x) => x.getAttribute('aria-label') === c); if (!b) return null; const r = b.getBoundingClientRect(); const f = document.querySelector('[data-geomap-part="frame"]').getBoundingClientRect(); return { dx: Math.abs(r.left + r.width / 2 - (f.left + f.width / 2)), dy: Math.abs(r.top + r.height / 2 - (f.top + f.height / 2)) }; }, call);
        check('follow: the plane stays in the middle', !!btn && btn.dx < 40 && btn.dy < 40, JSON.stringify(btn));
        await page.screenshot({ path: join(SHOTS, 'geomap-live-light-following.png'), fullPage: true });
        await page.focus('canvas[data-geomap-part="surface"]');
        await page.keyboard.press('ArrowLeft');
        const stopped = await page.waitForFunction((c) => [...document.querySelectorAll('[role="status"]')].some((e) => e.textContent === `Stopped following ${c}`), call, { timeout: 5000 }).then(() => true, () => false);
        check('follow: an arrow key pans and ends following, said', stopped && (await page.evaluate(() => window.__follow)) === null);
      }
      // No list on screen; the links' ends are said from the summary and the choice.
      check('live: no table, switch or ⋯ on screen', await noTableOnScreen(page));
    }
    await clean(tag, ctx);
  }

  // No flash: on a plain surface (only planes and routes differ from it), while the next
  // answer is on its way after a pan, the frame still draws the planes.
  {
    const ctx = await open('scene=air&basemap=none&theme=light&view=us&latency=1500');
    const { page } = ctx;
    await page.waitForFunction(() => /Flights: \d+ tracked/.test(document.body.innerText), null, { timeout: 30000 });
    await tiles(page);
    const before = await share(page);
    await page.evaluate(() => {
      window.__loadsBefore = window.__loads;
      // Seen at any time during the load (the samples below take long enough that the bar may be gone by the end).
      window.__barSeen = false;
      new MutationObserver(() => { if (document.querySelector('[data-geomap-part="loading-bar"]')) window.__barSeen = true; }).observe(document.body, { subtree: true, childList: true });
    });
    await page.click('[data-geomap-pad="east"]');
    await page.waitForFunction(() => window.__loads > window.__loadsBefore, null, { timeout: 5000 }).catch(() => {});
    const samples = [];
    for (let i = 0; i < 4; i++) { samples.push(await share(page)); await page.waitForTimeout(250); }
    check('live: no flash while the next view loads', Math.min(...samples) > before * 0.5, JSON.stringify({ before: +before.toFixed(3), during: samples.map((x) => +x.toFixed(3)) }));
    check('live: the loading bar shows while a load takes more than 300 ms', await page.evaluate(() => window.__barSeen));
    await page.screenshot({ path: join(SHOTS, 'geomap-live-loading.png'), fullPage: true });
    await clean('no-flash', ctx);
  }

  // Arcs: raised links draw above the ground (compare arcs on and off, tilted).
  {
    const shots = {};
    for (const arcs of ['on', 'off']) {
      const ctx = await open(`scene=routes&basemap=none&theme=light&view=us&3d=1&arcs=${arcs}`, { reduced: true });
      await ctx.page.waitForSelector('[data-geomap-part="feature"][data-layer="hubs"]', { timeout: 30000 });
      await ctx.page.click('[data-geomap-pad="tilt"]');
      await ctx.page.waitForFunction(() => document.querySelector('[data-geomap-pad="tilt"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 5000 });
      await idle(ctx.page);
      shots[arcs] = await (await ctx.page.$('[data-geomap-part="frame"]')).screenshot();
      await ctx.page.screenshot({ path: join(SHOTS, `geomap-routes-arcs-${arcs}.png`), fullPage: true });
      await clean(`routes-arcs-${arcs}`, ctx);
    }
    check('arcs: raised links draw differently from flat ones', !shots.on.equals(shots.off));
  }

  // The globe, light and dark, with flights and arcs.
  for (const theme of ['light', 'dark']) {
    const ctx = await open(`scene=air&basemap=world&theme=${theme}&view=pacific&projection=globe&3d=1&n=40`);
    await ctx.page.waitForSelector('[data-geomap-part="feature"]', { timeout: 30000 });
    await tiles(ctx.page);
    const px = await pixels(ctx.page, await (await ctx.page.$('[data-geomap-part="frame"]')).screenshot());
    // The globe's sea is close to the page colour in light: many colours and a real share, not 5 %.
    check(`globe-${theme}: the globe draws`, px.colours > 100 && px.share > 0.01, JSON.stringify(px));
    check(`globe-${theme}: the projection is said on the root`, (await ctx.page.$eval('[data-geomap-part="canvas-root"]', (e) => e.getAttribute('data-geomap-projection'))) === 'globe');
    await ctx.page.screenshot({ path: join(SHOTS, `geomap-globe-${theme}.png`), fullPage: true });
    await clean(`globe-${theme}`, ctx);
  }

  // Out of the zoom range: the chip zooms in, then the layer loads.
  {
    const ctx = await open('scene=live&basemap=world&theme=light&view=world&minzoom=4&n=40');
    const btn = await ctx.page.waitForSelector('[data-geomap-chip="zoom"] button', { timeout: 30000 }).catch(() => null);
    check('zoom range: "Zoom in to see Flights" on the map', !!btn && (await btn.textContent()) === 'Zoom in to see Flights');
    check('zoom range: nothing loads out of range', (await ctx.page.evaluate(() => window.__loads)) === 0);
    await ctx.page.screenshot({ path: join(SHOTS, 'geomap-live-zoom-chip.png'), fullPage: true });
    if (btn) await btn.click();
    check('zoom range: the button zooms in and the flights load', await ctx.page.waitForSelector('[data-geomap-part="feature"][data-layer="flights"]', { timeout: 15000 }).then(() => true, () => false));
    await clean('zoom-range', ctx);
  }

  // Reduced motion: the rate attribute says so and planes hold between fixes.
  {
    const ctx = await open('scene=live&basemap=none&theme=light&view=us&refresh=60000&n=40', { reduced: true });
    await ctx.page.waitForSelector('[data-geomap-part="feature"][data-layer="flights"]', { timeout: 30000 });
    check('reduced motion: the loop says reduced', await ctx.page.waitForSelector('[data-geomap-part="canvas-root"][data-geomap-motion-rate="reduced"]', { timeout: 5000 }).then(() => true, () => false));
    // Still, the map goes idle (nothing redraws between fixes) once the view has loaded.
    await idle(ctx.page);
    await settle(ctx.page);
    const before = await positions(ctx.page);
    check('reduced motion: planes hold between fixes', !(await movedFrom(ctx.page, before, 1500)));
    await clean('reduced-motion', ctx);
  }

  // Perf (reported, not gated): 10k planes at 1 Hz, tilted, over 6 s.
  for (const [name, query] of [['10k-flat', 'scene=live&basemap=world&theme=light&view=us&n=10000&trail=off&alt=off'], ['10k-raised', 'scene=live&basemap=world&theme=light&view=us&n=10000&3d=1']]) {
    const ctx = await open(query);
    const t0 = Date.now();
    await ctx.page.waitForSelector('[data-geomap-part="feature"],[data-geomap-part="note"]', { timeout: 60000 }).catch(() => {});
    const firstMs = Date.now() - t0;
    if (name === '10k-raised') await ctx.page.click('[data-geomap-pad="tilt"]').catch(() => {});
    const m = await ctx.page.evaluate(() => new Promise((ok) => {
      const ds = []; let last = performance.now(); let long = 0; const end = last + 6000;
      try { new PerformanceObserver((l) => { long += l.getEntries().length; }).observe({ type: 'longtask', buffered: false }); } catch { /* not supported */ }
      const tick = (t) => { ds.push(t - last); last = t; if (t < end) requestAnimationFrame(tick); else ok({ ds, long }); };
      requestAnimationFrame(tick);
    }));
    const sorted = [...m.ds].sort((a, b) => a - b);
    const rate = await ctx.page.$eval('[data-geomap-part="canvas-root"]', (e) => e.getAttribute('data-geomap-motion-rate')).catch(() => null);
    perf[name] = { firstButtonsMs: firstMs, frames: m.ds.length, fps: +(m.ds.length / 6).toFixed(1), p50: +sorted[Math.floor(sorted.length / 2)].toFixed(1), p95: +sorted[Math.floor(sorted.length * 0.95)].toFixed(1), longTasks: m.long, rate, buttons: await flightButtons(ctx.page) };
    results.push({ name: `perf ${name} (reported, not gated)`, ok: true, detail: JSON.stringify(perf[name]) });
    await ctx.page.screenshot({ path: join(SHOTS, `geomap-perf-${name}.png`), fullPage: true });
    await clean(`perf-${name}`, ctx);
  }
  writeFileSync(join(OUT, 'perf.json'), JSON.stringify(perf, null, 1));
  }

  const differ = (a, b) => a.some((v, i) => Math.abs(v - b[i]) > 24);
  if (!PHASE2_ONLY) check('theme: dark draws a different background from light', differ(backgrounds['none-light'], backgrounds['none-dark']) && differ(backgrounds['pmtiles-light'], backgrounds['pmtiles-dark']), JSON.stringify(backgrounds));
} catch (e) {
  failures.push(`threw: ${e?.stack ?? e}`);
} finally {
  await browser.close();
  await new Promise((ok) => server.close(ok));
}

writeFileSync(join(OUT, 'result.json'), JSON.stringify({ results, failures }, null, 1));
for (const r of results) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${(r.ok && !r.name.startsWith('perf')) || !r.detail ? '' : ` (${r.detail})`}`);
console.log(failures.length ? `smoke: ${failures.length} failed\n${failures.join('\n')}` : `smoke: ${results.length} checks passed; shots in ${SHOTS}`);
process.exit(failures.length ? 1 : 0);
