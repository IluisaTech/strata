#!/usr/bin/env node
/**
 * Pixel and computed-style parity between two built sites, preview by preview: the gate for any change that must
 * not move what the kit draws (the compiled stylesheet, the move off Tailwind, a React swap).
 *
 *   node scripts/verify-pixels.mjs <baseline-dist> [candidate-dist]
 *   STRATA_PIXELS_BASELINE=<dir> npm run verify:pixels -w @iluisa/strata-site
 *
 * The candidate defaults to `site/dist` (`npm run build` first). The baseline is any saved build of the site (the
 * last release's `dist`, kept outside git); re-baselining is pointing this at a newer saved build.
 *
 * It walks the same routes as `verify-previews` (`site-walk.mjs`): every Overview tile and every component page's
 * `[data-preview]`, at 1280 and 320 px, light and dark. Each build is served on its own port and drawn in its own
 * page; the four theme × width runs go side by side in one Chromium. For each preview it compares:
 *
 *  - **styles** (authoritative): `getComputedStyle` of every element in the preview (and its `::before` /
 *    `::after` when drawn), over a fixed property list, matched by DOM path (previews pair by heading, so an
 *    example added mid-page is one `<run>/<route>/<preview>/added` difference, not a shift of every later one);
 *  - **pixels:** a screenshot of the preview, compared byte for byte and then with pixelmatch (Playwright's
 *    `toHaveScreenshot` comparator) at threshold `$STRATA_PIXELS_THRESHOLD` (default 0: zero differing pixels,
 *    pixelmatch's antialiasing detection on). Drawn on a deterministic raster (`pixelChromiumArgs` in
 *    `site-walk.mjs`); on the default GPU raster, edge pixels of rounded corners flake by up to 8/255.
 *    The style channel sees any change;
 *  - **states**, for every interactive element in the preview: `hover`, `focus-visible` (with `:focus`) and `active`
 *    forced over the Chrome DevTools Protocol (`CSS.forcePseudoState`), `disabled` (the property set on an enabled
 *    form control) and `open` (a `<details>`, or a trigger with `aria-haspopup` / `aria-expanded="false"`
 *    clicked, then closed with Escape or a second click). A state is compared as what it changes against the
 *    preview at rest (so a difference at rest is reported once), and its screenshot (the element and 8 px round
 *    it; for `open`, the preview and each layer the open added, shot separately and clipped to the window) is taken when the state changes anything.
 *
 * Targets. A state is forced on every interactive element (buttons, links, fields, ARIA widgets, tab stops) and on
 * every element some stylesheet rule styles under that pseudo-class (a `tr` under `:hover`, a `.group` whose
 * `:hover` styles a child, a box under `:focus-within`), read from the page's own rules. Both builds' targets are
 * merged by DOM path, so a rule that only one build has is still forced on the other build's element. An `open`
 * state also forces `hover`, `focus-visible`, `active` and `focus-within` on the targets inside what it opened
 * (a menu's items, a popover's controls), each read against the open state.
 *
 * Every difference fails the run unless `scripts/pixels-intended.json` lists it (see that file: an `id`, a
 * `match` glob over the difference's key that names a route, optional `channel` and `props` (a property, or
 * `<tag>:<property>` for that property on one element type), optional `requires: "styles"` on a pixels entry (the
 * shot's own style difference, if any, must be listed too, and a pixels-only run cannot use it), a `reason` and the
 * `round`). Listed differences are printed as such, and each one's before and after images are written to the
 * review folder (`$STRATA_PIXELS_REVIEW`, default `<out>/review`, with an `index.html`) for a person to look at;
 * listed entries that matched nothing are printed as stale. A route only one build has is a difference keyed
 * `<run>/<route>/added` (or `/gone`); a listed addition writes the new route's previews to the review folder.
 *
 * Kits. `--against <kit>` builds both sides first (`build-against.mjs`): this site's current source against
 * `<kit>` (a tarball, a package directory or a saved `dist/`) as the baseline, and against `--candidate-kit`
 * (default `packages/strata`) as the candidate, both with the `#/parity/<slug>` matrix routes. Every difference is
 * then the kit's, not the site's.
 *
 * Each difference prints its key (`<theme>-<width>/<route>/<preview>/<state>`) and what moved; pixel differences
 * write `<key>.{baseline,candidate,diff}.png` to `$STRATA_PIXELS_OUT` (default: a new temp directory, printed).
 *
 * Determinism: both builds run with the same fixed clock and seeded `Math.random`, transitions off, reduced
 * motion, and every running animation finished (or cancelled if infinite) before a capture.
 *
 * Options (flags or environment):
 *   --only <list>      `$STRATA_PIXELS_ONLY`: comma-separated scopes, each `<theme>-<width>[/<route>]`, `*` for
 *                      any part (`dark-320`, `*-1280/button`, `light-1280/overview`). A scope naming no run or
 *                      route is an error, not an empty pass.
 *   --channels <list>  `$STRATA_PIXELS_CHANNELS`: `styles,pixels` (default both). With `pixels` alone every state
 *                      is screenshot, not only the states that change a style.
 *   --states <list>    `$STRATA_PIXELS_STATES`: any of `hover,focus-visible,active,focus-within,disabled,open`
 *                      (default all),
 *                      or `none`.
 *   --fail-fast        `$STRATA_PIXELS_FAILFAST=1`: stop at the first unlisted difference.
 *   --intended <file>  `$STRATA_PIXELS_INTENDED`: the intended-changes list (default scripts/pixels-intended.json).
 *   --out <dir>        `$STRATA_PIXELS_OUT`: where diff images go (and `--against`'s two builds, under `builds/`).
 *   --review <dir>     `$STRATA_PIXELS_REVIEW`: where listed (intended) changes' before/after images go.
 *   --against <kit>    `$STRATA_PIXELS_AGAINST`: build both sides from this site's source, the baseline against
 *                      `<kit>`; `--candidate-kit <kit>` (`$STRATA_PIXELS_CANDIDATE_KIT`) for the candidate.
 *   `$STRATA_PIXELS_WS`: a Playwright browser server's endpoint to connect to instead of launching Chromium.
 *   `$STRATA_PLAYWRIGHT`: a `playwright` package path (as for verify-previews).
 *
 * Exit: 0 no unlisted difference; 1 differences (or a run error); 2 a usage error.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertBuilt, gotoRoute, hasParity, listParity, mergeTargets, openOverview, pixelChromiumArgs, playwright, previewKeys, serveDist, settle } from './site-walk.mjs';
import { buildAgainst } from './build-against.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const T0 = Date.now();

// ---------------------------------------------------------------------------------------------------- options
function parseArgs(argv) {
  const o = { pos: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--fail-fast') o.failFast = true;
    else if (['--only', '--channels', '--states', '--intended', '--out', '--baseline', '--candidate', '--against', '--candidate-kit', '--review'].includes(a)) o[a.slice(2)] = argv[++i];
    else if (a.startsWith('--')) { console.error(`unknown option ${a}`); process.exit(2); }
    else o.pos.push(a);
  }
  return o;
}
const args = parseArgs(process.argv.slice(2));
const env = process.env;
const OUT = args.out ?? env.STRATA_PIXELS_OUT ?? mkdtempSync(join(tmpdir(), 'strata-pixels-'));
mkdirSync(OUT, { recursive: true });
const AGAINST = args.against ?? env.STRATA_PIXELS_AGAINST;
let BASELINE = args.baseline ?? args.pos[0] ?? env.STRATA_PIXELS_BASELINE;
let CANDIDATE = args.candidate ?? args.pos[1] ?? env.STRATA_PIXELS_CANDIDATE ?? resolve(HERE, '../dist');
if (AGAINST) {
  // Same site source, two kits: build both sides (with the parity routes) before anything is served.
  const kitB = args['candidate-kit'] ?? env.STRATA_PIXELS_CANDIDATE_KIT ?? resolve(HERE, '../../packages/strata');
  BASELINE = join(OUT, 'builds/baseline'); CANDIDATE = join(OUT, 'builds/candidate');
  for (const [kit, out, what] of [[AGAINST, BASELINE, 'baseline'], [kitB, CANDIDATE, 'candidate']]) {
    let code;
    try { code = buildAgainst(kit, out, { parity: true, quiet: true }); } catch (e) { console.error(`verify-pixels: the ${what} kit: ${e.message}`); process.exit(2); }
    if (code !== 0) { console.error(`verify-pixels: building the site against the ${what} kit (${kit}) failed`); process.exit(1); }
  }
  console.log(`verify-pixels: built the site against ${AGAINST} (baseline) and ${kitB} (candidate), with the parity routes`);
}
if (!BASELINE) { console.error('verify-pixels: no baseline. Pass a saved site build: `node scripts/verify-pixels.mjs <baseline-dist> [candidate-dist]`, set STRATA_PIXELS_BASELINE, or pass `--against <kit>`.'); process.exit(2); }
try { assertBuilt(BASELINE, 'the baseline'); assertBuilt(CANDIDATE, 'the candidate'); } catch (e) { console.error(`verify-pixels: ${e.message}`); process.exit(2); }

const CHANNELS = new Set((args.channels ?? env.STRATA_PIXELS_CHANNELS ?? 'styles,pixels').split(',').map((s) => s.trim()).filter(Boolean));
for (const c of CHANNELS) if (!['styles', 'pixels'].includes(c)) { console.error(`verify-pixels: unknown channel "${c}" (styles, pixels)`); process.exit(2); }
if (!CHANNELS.size) { console.error('verify-pixels: no channel to compare'); process.exit(2); }
const ALL_STATES = ['hover', 'focus-visible', 'active', 'focus-within', 'disabled', 'open'];
const statesArg = args.states ?? env.STRATA_PIXELS_STATES ?? ALL_STATES.join(',');
const STATES = statesArg === 'none' ? [] : statesArg.split(',').map((s) => s.trim()).filter(Boolean);
for (const s of STATES) if (!ALL_STATES.includes(s)) { console.error(`verify-pixels: unknown state "${s}" (${ALL_STATES.join(', ')}, or none)`); process.exit(2); }
const FAIL_FAST = !!args.failFast || env.STRATA_PIXELS_FAILFAST === '1';
const THRESHOLD = Number(env.STRATA_PIXELS_THRESHOLD ?? 0);
const INTENDED_FILE = args.intended ?? env.STRATA_PIXELS_INTENDED ?? join(HERE, 'pixels-intended.json');
const REVIEW = args.review ?? env.STRATA_PIXELS_REVIEW ?? join(OUT, 'review');

const CHROMIUM_ARGS = pixelChromiumArgs();

const THEMES = ['light', 'dark'];
const WIDTHS = [1280, 320];
const RUNS = THEMES.flatMap((theme) => WIDTHS.map((width) => ({ theme, width, id: `${theme}-${width}` })));

// A glob over keys: `*` is any run of characters but `/`, `**` any run at all.
const globRe = (g) => new RegExp(`^${g.split('**').map((p) => p.split('*').map((q) => q.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*')}$`);

const ONLY = (args.only ?? env.STRATA_PIXELS_ONLY ?? '').split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
  const [run, route] = s.split('/');
  return { text: s, run: globRe(run), route: route ? globRe(route) : null, hitRun: false, hitRoute: false };
});
// Every scope that matches is marked (not only the first), so a scope that names nothing can be told apart.
const runInScope = (run) => !ONLY.length || ONLY.filter((o) => o.run.test(run.id)).map((o) => (o.hitRun = true)).length > 0;
const routeInScope = (run, route) => !ONLY.length || ONLY.filter((o) => o.run.test(run.id) && (!o.route || o.route.test(route))).map((o) => (o.hitRoute = true)).length > 0;
const SCOPED_RUNS = RUNS.filter(runInScope);
const badScope = ONLY.filter((o) => !o.hitRun);
if (badScope.length) { console.error(`verify-pixels: --only names no run: ${badScope.map((o) => o.text).join(', ')} (runs: ${RUNS.map((r) => r.id).join(', ')})`); process.exit(2); }

let INTENDED = [];
if (existsSync(INTENDED_FILE)) {
  try {
    const j = JSON.parse(readFileSync(INTENDED_FILE, 'utf8'));
    INTENDED = (j.changes ?? []).map((c, i) => {
      if (!c.id || !c.match || !c.reason || !c.round) throw new Error(`entry ${i} needs id, match, reason and round`);
      if (c.channel && !['styles', 'pixels'].includes(c.channel)) throw new Error(`entry ${c.id}: channel is styles or pixels`);
      if (c.requires !== undefined && (c.requires !== 'styles' || c.channel !== 'pixels')) throw new Error(`entry ${c.id}: requires is "styles", on a pixels entry`);
      if (c.props && c.props.some((p) => p !== '<element>' && p !== '<route>' && !/^(?:[a-z][a-z0-9-]*:)?[a-z-]+$/.test(p))) throw new Error(`entry ${c.id}: props are property names, or <tag>:<property> (a property on one element type)`);
      // An entry names the route it accepts: a glob that could accept any route is a silent re-baseline.
      const route = c.match.split('/')[1] ?? '';
      if (!/[A-Za-z0-9]/.test(route)) throw new Error(`entry ${c.id}: match "${c.match}" must name a route (\`<run>/<route>/…\`), not a wildcard`);
      return { ...c, re: globRe(c.match), hits: 0 };
    });
  } catch (e) { console.error(`verify-pixels: ${INTENDED_FILE}: ${e.message}`); process.exit(2); }
}
/**
 * Whether an entry's `props` accept every element and property a style difference moved. A plain name accepts that
 * property on any element; `<tag>:<property>` only on that element type (`td:background-image`), so an entry for one
 * change on an element does not also accept a different change to a neighbour (a row's own background).
 */
const propsAccept = (c, diff) => diff.channel === 'styles' && (diff.pairs ?? diff.props.map((p) => ({ p, last: '' })))
  .every(({ p, last }) => c.props.some((q) => q === p || (q.endsWith(`:${p}`) && new RegExp(`^${q.slice(0, -p.length - 1)}\\d+$`).test(last))));
/** The styles verdict per key (true: listed), so a pixels entry that `requires` styles can ask what explained the shot. */
const STYLE_VERDICT = new Map();
/**
 * The listed change that accepts a difference, if any. A `props` list limits a style entry to those properties. A
 * pixels entry with `requires: "styles"` accepts a shot only when the styles channel ran and the same key (an open's
 * layer `#n` folded in) has no style difference or a listed one: a shot that changed for a reason nobody listed is
 * not hidden by a listed change in the same picture, and a pixels-only run cannot use the entry.
 */
function intendedFor(diff) {
  return INTENDED.find((c) => c.re.test(diff.key) && (!c.channel || c.channel === diff.channel) && (!c.props || propsAccept(c, diff))
    && (c.requires !== 'styles' || (CHANNELS.has('styles') && STYLE_VERDICT.get(diff.key.replace(/#\d+$/, '')) !== false)));
}

// ---------------------------------------------------------------------------------------------- in the page
/** The computed properties compared. Transitions and the caret are left out (the harness turns transitions off). */
const PROPS = [
  'display', 'position', 'top', 'right', 'bottom', 'left', 'z-index', 'float', 'box-sizing',
  'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
  'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
  'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
  'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
  'outline-style', 'outline-width', 'outline-color', 'outline-offset', 'box-shadow',
  'color', 'background-color', 'background-image', 'opacity', 'visibility', 'filter', 'backdrop-filter', 'mix-blend-mode',
  'fill', 'stroke', 'stroke-width',
  'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-transform',
  'text-align', 'text-decoration-line', 'text-decoration-color', 'text-decoration-thickness', 'text-underline-offset',
  'white-space', 'word-break', 'overflow-wrap', 'text-overflow', 'vertical-align', 'list-style-type',
  'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis', 'order', 'justify-content', 'align-items',
  'align-self', 'align-content', 'row-gap', 'column-gap', 'grid-template-columns', 'grid-template-rows',
  'grid-column-start', 'grid-column-end', 'grid-row-start', 'grid-row-end',
  'overflow-x', 'overflow-y', 'transform', 'clip-path', 'object-fit', 'cursor', 'pointer-events', 'user-select',
  'content', 'inset',
];

/** Init script: one clock, one random sequence, no transitions; the same in both builds. */
function determinism() {
  // A fixed wall clock (Date only: Playwright's clock also fakes timers and frames, and the frames are what settle
  // and the screenshots wait on).
  const FIXED = Date.UTC(2026, 5, 15, 10, 30);
  const RealDate = Date;
  // eslint-disable-next-line no-global-assign
  Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(FIXED); } static now() { return FIXED; } };
  let s = 0x2f6b9a1d;
  Math.random = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e9) / 1e9; };
  const css = '*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important;caret-color:transparent!important}';
  const add = () => { const st = document.createElement('style'); st.setAttribute('data-pixels-harness', ''); st.textContent = css; (document.head || document.documentElement).appendChild(st); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
}

/**
 * Runs in the page: marks the route's previews and returns, per preview, the elements to force states on and which
 * states (`__pxTargets`). Each preview's computed styles at rest are kept in the page (`__px.rest`) so a state can be
 * read as a delta; every element present at rest is remembered, so an `open` state can tell what it added.
 */
function prepareRoute({ slug, props, states }) {
  const PX = (window.__px = { previews: [], els: [], rest: [], props, known: new Set() });
  const ps = slug ? [...document.querySelectorAll('[data-content-column] [data-preview]')] : [...document.querySelectorAll('[data-tile-picture]')];
  const rules = window.__pxRuleSelectors();
  const out = [];
  ps.forEach((p, i) => {
    const head = slug ? (p.closest('section')?.querySelector('[data-section-header] :is(h2, h3, h4)')?.textContent?.trim() ?? 'preview') : p.closest('[data-overview-tile]')?.dataset.overviewTile ?? 'tile';
    PX.previews.push(p);
    for (const e of p.querySelectorAll('*')) PX.known.add(e);
    out.push({ i, head, frames: p.querySelectorAll('iframe').length, targets: window.__pxTargets(p, states, rules, '').map(({ path, states: st }) => ({ path, states: st })) });
  });
  return out;
}

/** Init script: the helpers the in-page captures share (installed once per document). */
function helpers() {
  /** The elements a state is forced on by role: buttons, links, fields, ARIA widgets, tab stops. */
  window.__pxSEL = 'button, a[href], input, select, textarea, summary, [role=button], [role=tab], [role=switch], [role=checkbox], [role=radio], [role=menuitem], [role=menuitemcheckbox], [role=menuitemradio], [role=option], [role=slider], [role=combobox], [tabindex]:not([tabindex="-1"])';
  /**
   * Per pseudo-class state, one selector list for the elements the page's own stylesheets style under it: each rule
   * whose selector has the pseudo-class contributes the compound that carries it and everything before it, with the
   * state pseudo-classes and pseudo-elements stripped (`.group:hover .x` gives `.group`, `tbody tr:hover > td` gives
   * `tbody tr`). Escapes are honoured (`.hover\:bg-x:hover`). Selectors that do not parse once stripped are dropped.
   */
  window.__pxRuleSelectors = () => {
    const PATS = { hover: /(?<!\\):hover(?![\w-])/, 'focus-visible': /(?<!\\):focus(?:-visible)?(?![\w-])/, active: /(?<!\\):active(?![\w-])/, 'focus-within': /(?<!\\):focus-within(?![\w-])/ };
    const STRIP = /(?<!\\):(?:hover|focus-visible|focus-within|focus|active)(?![\w-])|(?<!\\)::?(?:before|after|placeholder|marker|selection|backdrop|file-selector-button|-webkit-[\w-]+|-moz-[\w-]+)(?![\w-])/g;
    const split = (sel) => { const out = []; let d = 0; let cur = ''; for (let i = 0; i < sel.length; i++) { const c = sel[i]; if (c === '\\') { cur += c + (sel[++i] ?? ''); continue; } if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; if (c === ',' && d === 0) { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };
    const compoundEnd = (sel, at) => { let d = 0; for (let i = at; i < sel.length; i++) { const c = sel[i]; if (c === '\\') { i++; continue; } if (c === '(' || c === '[') d++; else if (c === ')' || c === ']') d--; else if (d === 0 && /[\s>+~]/.test(c)) return i; } return sel.length; };
    const found = { hover: new Set(), 'focus-visible': new Set(), active: new Set(), 'focus-within': new Set() };
    const probe = document.createDocumentFragment();
    const walk = (rules) => {
      for (const r of rules) {
        if (r.selectorText) {
          for (const raw of split(r.selectorText)) {
            const one = raw.trim();
            for (const [st, re] of Object.entries(PATS)) {
              const m = re.exec(one); if (!m) continue;
              const t = one.slice(0, compoundEnd(one, m.index)).replace(STRIP, '').trim();
              if (!t || /[>+~]$/.test(t)) continue;
              try { probe.querySelector(t); found[st].add(t); } catch { /* not a selector once stripped */ }
            }
          }
        }
        if (r.cssRules) walk(r.cssRules);
      }
    };
    for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch { /* cross-origin sheet */ } }
    return Object.fromEntries(Object.entries(found).map(([st, set]) => [st, set.size ? [...set].join(',') : null]));
  };
  /**
   * The targets under `root`, in document order: `{ path, states, e }`, the path prefixed with `prefix`. Role
   * elements take `hover`, `focus-visible` and `active`, `disabled` when an enabled form control, `open` when a
   * trigger; rule targets (`__pxRuleSelectors`) take the states their rules name, `focus-within` among them.
   */
  window.__pxTargets = (root, states, rules, prefix) => {
    const m = new Map();
    const add = (e, s) => { if (e.closest('[data-pixels-skip]')) return; if (!m.has(e)) m.set(e, new Set()); m.get(e).add(s); };
    for (const e of root.querySelectorAll(window.__pxSEL)) {
      for (const s of states) {
        if (s === 'focus-within') continue;
        if (s === 'disabled') { if (e.matches('button, input, select, textarea') && !e.disabled) add(e, s); }
        else if (s === 'open') { if (window.__pxOpenable(e)) add(e, s); }
        else add(e, s);
      }
    }
    for (const s of states) if (rules[s]) for (const e of root.querySelectorAll(rules[s])) add(e, s);
    return [...root.querySelectorAll('*')].filter((e) => m.has(e)).map((e) => ({ path: prefix + window.__pxPath(e, root), states: states.filter((s) => m.get(e).has(s)), e }));
  };
  /** A trigger the `open` state can open: a closed `<details>`'s summary, or an enabled popup or expander trigger. */
  window.__pxOpenable = (e) => (e.matches('summary') && !!e.parentElement?.matches('details:not([open])')) || (e.matches('[aria-haspopup]:not([aria-haspopup="false"]), [aria-expanded="false"]') && !e.disabled && e.getAttribute('aria-disabled') !== 'true');
  /** The element at a `__pxPath` under `root`, or null (a tag can end in a digit: `h20` is `h2` at 0 or `h` at 20). */
  window.__pxFind = (path, root) => {
    if (path === '.') return root;
    let n = root;
    for (const part of path.split('>')) {
      let next = null;
      for (let k = 1; k < part.length && !next; k++) { const c = n.children[Number(part.slice(-k))]; if (/^\d+$/.test(part.slice(-k)) && c && c.tagName.toLowerCase() === part.slice(0, -k)) next = c; }
      if (!next) return null;
      n = next;
    }
    return n;
  };
  /** The layers an `open` added to <body> since `__pxBody` was taken. */
  window.__pxLayers = () => [...document.body.children].filter((n) => !window.__pxBody.has(n) && n.tagName !== 'SCRIPT');
  /** A preview's styles with every added layer's, keyed `<body+k>…` as the `open` delta keys them. */
  window.__pxOpenStyles = (pi) => { const out = window.__pxStyles(window.__px.previews[pi]); window.__pxLayers().forEach((n, k) => { const s = window.__pxStyles(n); for (const key of Object.keys(s)) out[`<body+${k}>${key}`] = s[key]; }); return out; };
  /** A stable DOM path from `root`: tag and child index per level (`div1>button0`). */
  window.__pxPath = (e, root) => { const parts = []; for (let n = e; n && n !== root; n = n.parentElement) { parts.push(`${n.tagName.toLowerCase()}${[...n.parentElement.children].indexOf(n)}`); } return parts.reverse().join('>') || '.'; };
  /** Finishes finite animations and cancels infinite ones (a spinner), as Playwright's `animations: 'disabled'`. */
  window.__pxFreeze = () => { for (const a of document.getAnimations()) { try { if (a.effect?.getComputedTiming().iterations === Infinity) a.cancel(); else a.finish(); } catch { /* no end */ } } };
  /** Every element under `root` (into same-origin frames) with its computed values; pseudo-elements when drawn. */
  window.__pxStyles = (root) => {
    const props = window.__px.props; const out = {};
    // A reference to a React `useId` id (`url`, the kit's `${useId()}-<part>`) is read without its
    // number: the number moves when any component above it starts calling useId, which draws nothing; what the
    // reference draws is in the pixels.
    const reactId = /url\("#(?:\\?[:«])?r[0-9a-z]+(?:\\?[:»])?(?=-)/g;
    const read = (cs) => props.map((p) => cs.getPropertyValue(p).replace(reactId, 'url("#<react-id>')).join('\u0001');
    const walk = (node, prefix) => {
      const all = [node, ...node.querySelectorAll('*')];
      for (const e of all) {
        if (e.closest('[data-pixels-skip]')) continue;
        const key = prefix + window.__pxPath(e, node);
        out[key] = read(getComputedStyle(e));
        for (const pe of ['::before', '::after']) { const cs = getComputedStyle(e, pe); if (cs.content && cs.content !== 'none' && cs.content !== 'normal') out[key + pe] = read(cs); }
        if (e.tagName === 'IFRAME') { try { const d = e.contentDocument; if (d?.body) walk(d.body, `${key}|`); } catch { /* cross-origin */ } }
      }
    };
    walk(root, '');
    return out;
  };
  /** The entries of `now` that differ from `then` (both from `__pxStyles`), with the props that moved. */
  window.__pxDelta = (then, now) => { const d = {}; for (const k of new Set([...Object.keys(then), ...Object.keys(now)])) if (then[k] !== now[k]) d[k] = now[k] ?? '<absent>'; return d; };
}

// ----------------------------------------------------------------------------------------------- capture
const frame2 = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

/** One build in one run: a page, its CDP session and the build's server URL. */
async function openSide(browser, base, run, parity) {
  const context = await browser.newContext({ viewport: { width: run.width, height: 900 }, colorScheme: run.theme, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  await context.addInitScript(determinism);
  await context.addInitScript(helpers);
  const page = await context.newPage();
  const slugs = await openOverview(page, base, run.theme);
  // Each route by the name its keys use: `overview`, a component slug, or `parity-<slug>` for a matrix page.
  const routes = [{ slug: '', name: 'overview' }, ...slugs.map((x) => ({ slug: x, name: x })), ...(parity ? (await listParity(page)).map((x) => ({ slug: `parity/${x}`, name: `parity-${x}` })) : [])];
  const cdp = await context.newCDPSession(page);
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  return { context, page, cdp, slugs, routes };
}

/**
 * A PNG of a rectangle of the window (viewport coordinates; the site scrolls inside its content column). One shot is
 * enough on the deterministic raster (`pixelChromiumArgs`): a same-build self-compare over every preview and state
 * gives zero differing pixels at threshold 0.
 */
async function shot(side, r) {
  const x = Math.max(0, Math.floor(r.x)); const y = Math.max(0, Math.floor(r.y));
  const w = Math.max(1, Math.ceil(r.x + r.w) - x); const h = Math.max(1, Math.ceil(r.y + r.h) - y);
  const { data } = await side.cdp.send('Page.captureScreenshot', { format: 'png', clip: { x, y, width: w, height: h, scale: 1 }, fromSurface: true });
  return Buffer.from(data, 'base64');
}

/** Scrolls a preview (or one band of a tall one) into the window and returns the band's rectangles to capture. */
async function previewBands(side, i) {
  return side.page.evaluate((i) => {
    const p = window.__px.previews[i];
    p.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
    const r = p.getBoundingClientRect();
    return { top: r.top, h: r.height, x: r.left, w: Math.min(r.width, innerWidth - Math.max(0, r.left)), vh: innerHeight };
  }, i);
}

async function shootPreview(side, i) {
  const b = await previewBands(side, i);
  if (b.h <= b.vh - b.top) { await side.page.evaluate(frame2); return [await shot(side, { x: b.x, y: b.top, w: b.w, h: b.h })]; }
  // Taller than the window: band by band, each scrolled to the top of the window.
  const out = [];
  for (let off = 0; off < b.h; off += b.vh) {
    const top = await side.page.evaluate(({ i, off }) => {
      const p = window.__px.previews[i];
      p.scrollIntoView({ block: 'start', behavior: 'instant' });
      let s = p.parentElement; while (s && !(s.scrollHeight > s.clientHeight && /(auto|scroll)/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
      (s ?? document.scrollingElement).scrollTop += off;
      return p.getBoundingClientRect().top;
    }, { i, off });
    await side.page.evaluate(frame2);
    const y = Math.max(0, top + off); const h = Math.min(b.vh - y, b.h - off);
    if (h > 0) out.push(await shot(side, { x: b.x, y, w: b.w, h }));
  }
  return out;
}

async function nodeIdOf(side, idx) {
  const { result } = await side.cdp.send('Runtime.evaluate', { expression: `window.__px.els[${idx}]` });
  const { nodeId } = await side.cdp.send('DOM.requestNode', { objectId: result.objectId });
  return nodeId;
}

/** The element's rectangle in the window, scrolled into view, with room for a focus ring. */
async function elementRect(side, idx) {
  return side.page.evaluate((idx) => {
    const e = window.__px.els[idx];
    e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const r = e.getBoundingClientRect(); const m = 8;
    const x = Math.max(0, r.left - m); const y = Math.max(0, r.top - m);
    return { x, y, w: Math.min(innerWidth, r.right + m) - x, h: Math.min(innerHeight, r.bottom + m) - y, visible: r.width > 0 && r.height > 0 };
  }, idx);
}

const PSEUDO = { hover: ['hover'], 'focus-visible': ['focus', 'focus-visible'], active: ['hover', 'active'], 'focus-within': ['focus-within'] };
/** The states forced inside what an `open` opened. */
const SUB_STATES = STATES.filter((s) => PSEUDO[s]);

/** Forces a pseudo-class state on `idx`, reads the delta against `restExpr`'s map, and shoots the element when wanted. */
async function forcedDelta(side, idx, state, wantShot, read) {
  const { page, cdp } = side;
  const nodeId = await nodeIdOf(side, idx);
  await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: PSEUDO[state] });
  let delta; let png = null;
  try {
    delta = await page.evaluate(read.fn, read.arg);
    if (wantShot(delta)) { const r = await elementRect(side, idx); if (r.visible) { await page.evaluate(frame2); png = await shot(side, r); } }
  } finally { await cdp.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] }); }
  return { delta, png };
}

/**
 * Captures one state of one element: its style delta against the preview at rest, and a screenshot when wanted.
 * `{ missing }` when the element is not in this build (it came from the other build's targets), `{ na }` when the
 * state does not apply to it here (a `disabled` on a control that is already disabled, an `open` on a non-trigger).
 */
async function captureState(side, pi, el, state, wantShot) {
  const { page } = side;
  if (el.idx < 0) return { missing: true };
  const applies = await page.evaluate(({ idx, state }) => {
    const e = window.__px.els[idx];
    if (state === 'disabled') return e.matches('button, input, select, textarea') && !e.disabled;
    if (state === 'open') return window.__pxOpenable(e);
    return true;
  }, { idx: el.idx, state });
  if (!applies) return { na: true };
  let delta; let png = null; let subs = null; let openRest = null;
  if (PSEUDO[state]) {
    ({ delta, png } = await forcedDelta(side, el.idx, state, wantShot, { fn: (pi) => { window.__pxFreeze(); return window.__pxDelta(window.__px.rest[pi], window.__pxStyles(window.__px.previews[pi])); }, arg: pi }));
  } else if (state === 'disabled') {
    await page.evaluate((idx) => { window.__px.els[idx].disabled = true; }, el.idx);
    try {
      delta = await page.evaluate((pi) => { window.__pxFreeze(); return window.__pxDelta(window.__px.rest[pi], window.__pxStyles(window.__px.previews[pi])); }, pi);
      if (wantShot(delta)) { const r = await elementRect(side, el.idx); if (r.visible) { await page.evaluate(frame2); png = await shot(side, r); } }
    } finally { await page.evaluate((idx) => { window.__px.els[idx].disabled = false; }, el.idx); }
  } else if (state === 'open') {
    // Open it as a person would, read the preview and anything it added to <body> (a popover layer, a dialog),
    // then close it again: Escape, then a second click if it is still open.
    const before = await page.evaluate((idx) => {
      const e = window.__px.els[idx]; e.scrollIntoView({ block: 'center', behavior: 'instant' });
      window.__pxBody = new Set(document.body.children);
      if (e.matches('summary') && e.parentElement.matches('details')) { e.parentElement.open = true; return 'details'; }
      e.click(); return 'click';
    }, el.idx);
    await page.evaluate(settle);
    delta = await page.evaluate((pi) => {
      window.__pxFreeze();
      const d = window.__pxDelta(window.__px.rest[pi], window.__pxStyles(window.__px.previews[pi]));
      window.__pxLayers().forEach((n, k) => { const s = window.__pxStyles(n); for (const key of Object.keys(s)) d[`<body+${k}>${key}`] = s[key]; });
      return d;
    }, pi);
    // One shot per layer, each clipped to the window: the preview with everything drawn inside it (an unportalled
    // popover can overflow it), then each layer the open added to <body>. A layer is shot on its own box, never a
    // union with the preview, so the site's chrome (header, version label) stays out even when a popup sits near it.
    if (wantShot(delta)) {
      // Hide the site's own chrome (header, version label, nav, prose, other previews) in both builds: every
      // sibling along the preview's ancestor chain, except the layers the open added. Visibility keeps layout.
      await page.evaluate((pi) => {
        const keep = new Set([...document.body.children].filter((n) => !window.__pxBody.has(n)));
        window.__pxHidden = [];
        for (let n = window.__px.previews[pi]; n && n !== document.body; n = n.parentElement) {
          for (const sib of n.parentElement?.children ?? []) {
            if (sib === n || keep.has(sib) || sib.tagName === 'SCRIPT' || sib.tagName === 'STYLE') continue;
            window.__pxHidden.push([sib, sib.style.getPropertyValue('visibility'), sib.style.getPropertyPriority('visibility')]);
            sib.style.setProperty('visibility', 'hidden', 'important');
          }
        }
      }, pi);
      await page.evaluate(frame2);
      const rects = await page.evaluate((pi) => {
        const box = (root) => {
          let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity;
          for (const n of [root, ...root.querySelectorAll('*')]) {
            const b = n.getBoundingClientRect(); if (b.width <= 0 || b.height <= 0) continue;
            x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom);
          }
          x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(innerWidth, Math.ceil(x1)); y1 = Math.min(innerHeight, Math.ceil(y1));
          return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
        };
        const added = [...document.body.children].filter((n) => !window.__pxBody.has(n) && n.tagName !== 'SCRIPT');
        return [box(window.__px.previews[pi]), ...added.map(box)].filter(Boolean);
      }, pi);
      png = [];
      try { for (const r of rects) png.push(await shot(side, r)); } finally {
        await page.evaluate(() => { for (const [n, v, pr] of window.__pxHidden) { if (v) n.style.setProperty('visibility', v, pr); else n.style.removeProperty('visibility'); } window.__pxHidden = []; });
      }
      if (!png.length) png = null;
    }
    // Inside what it opened: each target the open added (a menu's items, a popover's controls, in a layer or drawn
    // in place) in each pseudo-class state, read against the open state.
    if (SUB_STATES.length) {
      const list = await page.evaluate(({ pi, states }) => {
        const PX = window.__px; const p = PX.previews[pi]; const rules = window.__pxRuleSelectors();
        const fresh = window.__pxTargets(p, states, rules, '').filter((t) => !PX.known.has(t.e));
        const layered = window.__pxLayers().flatMap((n, k) => window.__pxTargets(n, states, rules, `<body+${k}>`));
        window.__pxFreeze();
        PX.openRest = window.__pxOpenStyles(pi);
        return [...fresh, ...layered].map((t) => ({ path: t.path, states: t.states, idx: PX.els.push(t.e) - 1 }));
      }, { pi, states: SUB_STATES });
      if (list.length) {
        subs = {};
        if (CHANNELS.has('styles')) openRest = await page.evaluate(() => window.__px.openRest);
        const read = { fn: (pi) => { window.__pxFreeze(); return window.__pxDelta(window.__px.openRest, window.__pxOpenStyles(pi)); }, arg: pi };
        for (const t of list) for (const st of t.states) subs[`${st}:${t.path}`] = await forcedDelta(side, t.idx, st, wantShot, read);
      }
    }
    await page.evaluate(async ({ idx, how }) => {
      const e = window.__px.els[idx];
      if (how === 'details') { e.parentElement.open = false; return; }
      const t = document.activeElement ?? document.body;
      t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (e.getAttribute('aria-expanded') === 'true' && e.isConnected) e.click();
    }, { idx: el.idx, how: before });
    await page.evaluate(settle);
  }
  return { delta, png, subs, openRest };
}

/** Goes to a route on one side, lets it settle and outlines its previews and their targets. */
async function loadRoute(side, slug) {
  const { page } = side;
  await gotoRoute(page, slug);
  const still = await page.evaluate(settle);
  await page.evaluate(() => window.__pxFreeze());
  const outline = await page.evaluate(prepareRoute, { slug, props: PROPS, states: STATES });
  await side.cdp.send('DOM.getDocument', { depth: 0 });
  return { still, outline };
}

/** Captures a loaded route on one side: rest styles and shots per preview, then each merged target's states. */
async function captureRoute(side, loaded, merged, { states = true } = {}) {
  const { page } = side;
  const previews = [];
  for (const p of loaded.outline) {
    // Rest is always read: it is what each state is measured against. It crosses back only when styles are compared.
    const rest = await page.evaluate(({ i, keep }) => { window.__pxFreeze(); const s = window.__pxStyles(window.__px.previews[i]); window.__px.rest[i] = s; return keep ? s : null; }, { i: p.i, keep: CHANNELS.has('styles') });
    const shots = CHANNELS.has('pixels') ? await shootPreview(side, p.i) : [];
    previews.push({ ...p, rest, shots, states: {} });
  }
  if (!states) return { still: loaded.still, previews };
  // States last: an open popup or a click can leave the page changed, and rest has already been read.
  const wantShot = (delta) => CHANNELS.has('pixels') && (!CHANNELS.has('styles') || Object.keys(delta).length > 0);
  for (const p of previews) {
    const targets = merged[p.i] ?? p.targets;
    const idxs = await page.evaluate(({ pi, paths }) => paths.map((path) => { const e = window.__pxFind(path, window.__px.previews[pi]); return e ? window.__px.els.push(e) - 1 : -1; }), { pi: p.i, paths: targets.map((t) => t.path) });
    for (const [j, t] of targets.entries()) {
      for (const st of t.states) {
        const r = await captureState(side, p.i, { idx: idxs[j], path: t.path }, st, wantShot);
        p.states[`${st}:${t.path}`] = { ...r, delta: CHANNELS.has('styles') ? r.delta : null };
      }
    }
  }
  return { still: loaded.still, previews };
}

// ----------------------------------------------------------------------------------------------- compare
const require = createRequire(import.meta.url);
function comparator() {
  // Playwright's own image comparator (pixelmatch inside), through the package Playwright resolves to.
  const pwDir = dirname(require.resolve(env.STRATA_PLAYWRIGHT ? join(env.STRATA_PLAYWRIGHT, 'package.json') : 'playwright/package.json'));
  const coreReq = createRequire(join(pwDir, 'package.json'));
  const { utils } = coreReq('playwright-core/lib/coreBundle');
  return utils.getComparator('image/png');
}
const compareImages = comparator();

/** Number of differing pixels (0 when equal), and the diff image. */
function comparePng(a, b) {
  if (a.equals(b)) return { n: 0 };
  const r = compareImages(b, a, { threshold: THRESHOLD });
  if (!r) return { n: 0 };
  const m = /([\d,]+) pixels/.exec(r.errorMessage ?? '');
  const size = /Expected an image/.test(r.errorMessage ?? '') ? ` (${/Expected an image ([^.]+)\./.exec(r.errorMessage)?.[1]})` : '';
  return { n: m ? Number(m[1].replace(/,/g, '')) : 1, size, diff: r.diff };
}

/** What changed between two style maps, grouped by property; capped for the report. */
function styleDiff(a, b) {
  const lines = []; const props = new Set(); const pairs = new Map();
  const pair = (k, p) => { props.add(p); const last = k.split('>').pop(); pairs.set(`${last} ${p}`, { p, last }); };
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (a[k] === b[k]) continue;
    if (a[k] === undefined || b[k] === undefined || a[k] === '<absent>' || b[k] === '<absent>') { lines.push(`${k}: ${a[k] === undefined || a[k] === '<absent>' ? 'only in the candidate' : 'only in the baseline'}`); pair(k, '<element>'); continue; }
    const va = a[k].split('\u0001'); const vb = b[k].split('\u0001');
    PROPS.forEach((p, j) => { if (va[j] !== vb[j]) { pair(k, p); lines.push(`${k} ${p}: ${va[j]} -> ${vb[j]}`); } });
  }
  return { lines, props: [...props], pairs: [...pairs.values()] };
}

/**
 * What a state changes, compared across builds: per element and property, the state's value where it differs
 * from that build's rest, else "unchanged". A difference at rest is not repeated here.
 */
function stateDiff(restA, deltaA, restB, deltaB) {
  const lines = []; const props = new Set(); const pairs = new Map();
  const pair = (k, p) => { props.add(p); const last = k.split('>').pop(); pairs.set(`${last} ${p}`, { p, last }); };
  const vals = (m, k) => (m[k] === undefined || m[k] === '<absent>' ? null : m[k].split('\u0001'));
  for (const k of new Set([...Object.keys(deltaA), ...Object.keys(deltaB)])) {
    const ra = vals(restA, k); const rb = vals(restB, k);
    const sa = k in deltaA ? vals(deltaA, k) : ra; const sb = k in deltaB ? vals(deltaB, k) : rb;
    if (!sa || !sb || !ra || !rb) {
      const ea = !!sa !== !!ra; const eb = !!sb !== !!rb;
      if (ea !== eb) { pair(k, '<element>'); lines.push(`${k}: ${ea ? 'appears or goes in the baseline only' : 'appears or goes in the candidate only'}`); }
      continue;
    }
    PROPS.forEach((p, j) => {
      const ca = sa[j] !== ra[j] ? sa[j] : 'unchanged'; const cb = sb[j] !== rb[j] ? sb[j] : 'unchanged';
      if (ca !== cb) { pair(k, p); lines.push(`${k} ${p}: ${ca} -> ${cb}`); }
    });
  }
  return { lines, props: [...props], pairs: [...pairs.values()] };
}

const safe = (k) => k.replace(/[^\w.-]+/g, '_').slice(0, 180);
let imageCount = 0;
function writeImages(key, a, b, diff) {
  if (imageCount++ > 400) return null;
  const f = join(OUT, safe(key));
  writeFileSync(`${f}.baseline.png`, a); writeFileSync(`${f}.candidate.png`, b);
  if (diff) writeFileSync(`${f}.diff.png`, diff);
  return `${f}.diff.png`;
}

/** Listed changes for review: each one's before and after images, under `<review>/<id>/`. */
const review = [];
function writeReview(c, d) {
  const dir = join(REVIEW, safe(c.id));
  mkdirSync(dir, { recursive: true });
  const files = [];
  for (const im of d.imgs ?? []) {
    const f = safe(im.name);
    for (const [part, buf] of [['before', im.a], ['after', im.b], ['diff', im.diff]]) if (buf) { writeFileSync(join(dir, `${f}.${part}.png`), buf); files.push({ part, file: `${safe(c.id)}/${f}.${part}.png` }); }
  }
  review.push({ id: c.id, round: c.round, reason: c.reason, key: d.key, channel: d.channel, text: d.text, files });
}
const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
/** `<review>/index.json` and `index.html`: every listed change with its reason and images, for a person to look at. */
function writeReviewIndex() {
  mkdirSync(REVIEW, { recursive: true });
  writeFileSync(join(REVIEW, 'index.json'), `${JSON.stringify({ baseline: BASELINE, candidate: CANDIDATE, changes: review }, null, 2)}\n`);
  const rows = review.map((r) => `<section><h2>${esc(r.id)} <small>${esc(r.round)} · ${esc(r.channel)}</small></h2><p>${esc(r.reason)}</p><p><code>${esc(r.key)}</code></p>${r.text ? `<pre>${esc(r.text)}</pre>` : ''}<div class="imgs">${r.files.map((f) => `<figure><img src="${esc(f.file)}" alt="${esc(`${r.key} ${f.part}`)}"><figcaption>${f.part}</figcaption></figure>`).join('')}</div></section>`).join('\n');
  writeFileSync(join(REVIEW, 'index.html'), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Intended visual changes</title><style>body{font:14px/1.5 system-ui,sans-serif;margin:24px;color:#1d1d1f;background:#fff}h2{font-size:15px;margin:24px 0 4px}small{color:#6b6b70;font-weight:400}pre{white-space:pre-wrap;background:#f5f5f6;padding:8px;font-size:12px}.imgs{display:flex;flex-wrap:wrap;gap:12px}figure{margin:0}img{max-width:100%;border:1px solid #d8d8dc;display:block}figcaption{font-size:12px;color:#6b6b70}</style></head><body><h1>Intended visual changes</h1><p>Baseline <code>${esc(BASELINE)}</code>, candidate <code>${esc(CANDIDATE)}</code>. ${review.length} listed differences; each is accepted only by an entry in the intended-changes list.</p>${rows}</body></html>\n`);
}

/** Compares one route's captures; returns the differences (each with key, channel, props, text). */
function compareRoute(run, route, A, B) {
  const diffs = [];
  const add = (key, channel, props, text, imgs, pairs) => diffs.push({ key, channel, props, pairs, text, imgs });
  const base = `${run.id}/${route}`;
  // Previews pair by their heading (an example's title, an overview tile's slug), not by position: an example
  // added in the middle of a page, or a tile that moves on the overview, is one difference, not a cascade.
  const keyed = (list) => { const keys = previewKeys(list.map((p) => p.head)); return new Map(list.map((p, i) => [keys[i], p])); };
  const KA = keyed(A.previews); const KB = keyed(B.previews);
  for (const [k, p] of KA) if (!KB.has(k)) add(`${base}/${k}/gone`, 'styles', ['<element>'], 'the preview is in the baseline only', p.shots.map((png, j) => ({ name: `${base}/${k}/gone/${j}`, a: png })));
  for (const [k, p] of KB) if (!KA.has(k)) add(`${base}/${k}/added`, 'styles', ['<element>'], 'the preview is in the candidate only', p.shots.map((png, j) => ({ name: `${base}/${k}/added/${j}`, b: png })));
  for (const [k, a] of KA) {
    const b = KB.get(k);
    if (!b) continue;
    const pk = `${base}/${k}`;
    if (CHANNELS.has('styles')) {
      const d = styleDiff(a.rest, b.rest);
      if (d.lines.length) add(`${pk}/rest`, 'styles', d.props, d.lines.slice(0, 6).join('\n      ') + (d.lines.length > 6 ? `\n      … ${d.lines.length - 6} more` : ''), [], d.pairs);
    }
    if (CHANNELS.has('pixels')) {
      if (a.shots.length !== b.shots.length) add(`${pk}/rest`, 'pixels', [], `${a.shots.length} bands in the baseline, ${b.shots.length} in the candidate (the preview's height changed)`);
      for (let s = 0; s < Math.min(a.shots.length, b.shots.length); s++) {
        const c = comparePng(a.shots[s], b.shots[s]);
        if (c.n) add(`${pk}/rest`, 'pixels', [], `${c.n} pixels differ${c.size ?? ''}${a.shots.length > 1 ? ` in band ${s + 1}` : ''}`, [{ name: `${pk}/rest/${s}`, a: a.shots[s], b: b.shots[s], diff: c.diff }]);
      }
    }
    const ka = Object.keys(a.states); const kb = new Set(Object.keys(b.states));
    const missing = ka.filter((k) => !kb.has(k)); const extra = [...kb].filter((k) => !a.states[k]);
    if (missing.length || extra.length) add(`${pk}/states`, 'styles', ['<element>'], `interactive states differ: ${missing.length ? `baseline only ${missing.slice(0, 4).join(', ')}` : ''}${extra.length ? ` candidate only ${extra.slice(0, 4).join(', ')}` : ''}`);
    const pair = (sk, label, restA, restB, sa, sb) => {
      if (!!sa.missing !== !!sb.missing) { add(sk, 'styles', ['<element>'], `the element is in the ${sa.missing ? 'candidate' : 'baseline'} only`); return; }
      if (!!sa.na !== !!sb.na) { add(sk, 'styles', ['<element>'], `the ${label} state applies in the ${sa.na ? 'candidate' : 'baseline'} only`); return; }
      if (sa.missing || sa.na) return;
      if (CHANNELS.has('styles')) {
        const d = stateDiff(restA, sa.delta, restB, sb.delta);
        if (d.lines.length) add(sk, 'styles', d.props, `what the ${label} state changes differs:\n      ${d.lines.slice(0, 6).join('\n      ')}${d.lines.length > 6 ? `\n      … ${d.lines.length - 6} more` : ''}`, [], d.pairs);
      }
      if (CHANNELS.has('pixels') && sa.png && sb.png) {
        // An open state is a list of layer shots; the other states are one shot.
        const la = [].concat(sa.png); const lb = [].concat(sb.png);
        if (la.length !== lb.length) add(sk, 'pixels', [], `the open state draws ${la.length} layer(s) in the baseline, ${lb.length} in the candidate`);
        else la.forEach((pa, j) => {
          const c = comparePng(pa, lb[j]); const lk = la.length > 1 ? `${sk}#${j}` : sk;
          if (c.n) add(lk, 'pixels', [], `${c.n} pixels differ${c.size ?? ''}`, [{ name: lk, a: pa, b: lb[j], diff: c.diff }]);
        });
      } else if (CHANNELS.has('pixels') && !CHANNELS.has('styles') && !!sa.png !== !!sb.png) add(sk, 'pixels', [], `the state draws in one build only`);
    };
    for (const k of ka) {
      if (!kb.has(k)) continue;
      const sa = a.states[k]; const sb = b.states[k];
      const sk = `${pk}/${k}`;
      pair(sk, k.split(':')[0], a.rest, b.rest, sa, sb);
      // Inside an open: each target's states, against that build's open state. A target one build's open lacks is a difference.
      if (sa.subs || sb.subs) {
        const xa = sa.subs ?? {}; const xb = sb.subs ?? {};
        for (const sub of new Set([...Object.keys(xa), ...Object.keys(xb)])) {
          if (!xa[sub] || !xb[sub]) { add(`${sk}/${sub}`, 'styles', ['<element>'], `inside the open, this target is in the ${xa[sub] ? 'baseline' : 'candidate'} only`); continue; }
          pair(`${sk}/${sub}`, sub.split(':')[0], sa.openRest ?? {}, sb.openRest ?? {}, xa[sub], xb[sub]);
        }
      }
    }
  }
  return diffs;
}

// -------------------------------------------------------------------------------------------------- main
const counts = { previews: 0, tiles: 0, states: 0, shots: 0, routes: 0 };
const unlisted = []; const listed = [];
let stop = false;
const servers = [];
let browser;
let ownBrowser = false;
let failed = true;
let closing = false;
try {
  const [sa, sb] = [await serveDist(BASELINE), await serveDist(CANDIDATE)];
  servers.push(sa, sb);
  const pw = playwright();
  if (env.STRATA_PIXELS_WS) browser = await pw.chromium.connect(env.STRATA_PIXELS_WS);
  else { browser = await pw.chromium.launch({ args: CHROMIUM_ARGS }); ownBrowser = true; }
  // A browser that exits mid-run (a crash, or killed from outside) fails the run; say so plainly.
  browser.on('disconnected', () => { if (!closing) console.error('verify-pixels: the browser exited during the run (crashed or killed from outside); the run fails, re-run it'); });

  const record = (d) => {
    const c = intendedFor(d);
    if (d.channel === 'styles') STYLE_VERDICT.set(d.key, (STYLE_VERDICT.get(d.key) ?? true) && !!c);
    if (c) { c.hits++; listed.push({ ...d, id: c.id }); writeReview(c, d); return; }
    const paths = (d.imgs ?? []).map((im) => writeImages(im.name, im.a ?? im.b, im.b ?? im.a, im.diff)).filter(Boolean);
    unlisted.push(d);
    console.log(`  DIFF ${d.key} [${d.channel}] ${d.text}${paths.length ? ` (diff: ${paths.join(', ')})` : ''}`);
    if (FAIL_FAST) stop = true;
  };
  const parityA = hasParity(BASELINE); const parityB = hasParity(CANDIDATE);
  await Promise.all(SCOPED_RUNS.map(async (run) => {
    const A = await openSide(browser, sa.url, run, parityA); A.tag = `A ${run.id}`;
    const B = await openSide(browser, sb.url, run, parityB); B.tag = `B ${run.id}`;
    try {
      const names = [...new Set([...A.routes, ...B.routes].map((r) => r.name))];
      for (const name of names) {
        if (stop) break;
        if (!routeInScope(run, name)) continue;
        const ra = A.routes.find((r) => r.name === name); const rb = B.routes.find((r) => r.name === name);
        if (!ra || !rb) {
          // A route in one build only. Listed, its previews go to the review folder (an addition's after, a removal's before).
          const kind = ra ? 'gone' : 'added'; const side = ra ? A : B; const r = ra ?? rb;
          const d = { key: `${run.id}/${name}/${kind}`, channel: 'styles', props: ['<route>'], text: `the route is in the ${ra ? 'baseline' : 'candidate'} only`, imgs: [] };
          if (intendedFor(d) && CHANNELS.has('pixels')) {
            const cap = await captureRoute(side, await loadRoute(side, r.slug), [], { states: false });
            for (const p of cap.previews) p.shots.forEach((png, k) => d.imgs.push({ name: `${d.key}/${p.i}-${p.head.replace(/[/\s]+/g, '-').toLowerCase()}/${k}`, ...(ra ? { a: png } : { b: png }) }));
          }
          record(d);
          continue;
        }
        const [la, lb] = await Promise.all([loadRoute(A, ra.slug), loadRoute(B, rb.slug)]);
        const [ma, mb] = mergeTargets(la.outline, lb.outline, STATES);
        const [ca, cb] = await Promise.all([captureRoute(A, la, ma), captureRoute(B, lb, mb)]);
        counts.routes++;
        const nStates = (st) => Object.values(st).reduce((n, x) => n + (x.missing || x.na ? 0 : 1) + Object.keys(x.subs ?? {}).length, 0);
        const nShots = (st) => Object.values(st).reduce((n, x) => n + (x.png ? [].concat(x.png).length : 0) + Object.values(x.subs ?? {}).filter((y) => y.png).length, 0);
        for (const p of cb.previews) { if (ra.slug) counts.previews++; else counts.tiles++; counts.states += nStates(p.states); counts.shots += p.shots.length + nShots(p.states); }
        for (const d of compareRoute(run, name, ca, cb)) record(d);
        if (!ca.still || !cb.still) console.log(`  note: ${run.id}/${name} never held still in the ${ca.still ? 'candidate' : 'baseline'}`);
      }
    } finally {
      // A close that fails (the browser already gone) must not hide the error that ended the run.
      for (const side of [A, B]) await side.context.close().catch((e) => console.error(`verify-pixels: ${side.tag}: closing the context failed: ${e.message.split('\n')[0]}`));
    }
  }));

  const badRoute = ONLY.filter((o) => o.route && !o.hitRoute);
  if (badRoute.length) { console.error(`verify-pixels: --only names no route: ${badRoute.map((o) => o.text).join(', ')}`); throw new Error('scope'); }
  for (const d of listed) console.log(`  listed (${d.id}): ${d.key} [${d.channel}]`);
  if (review.length) { writeReviewIndex(); console.log(`  review: ${review.length} listed differences with their before/after images in ${join(REVIEW, 'index.html')}`); }
  if (!ONLY.length && !FAIL_FAST) for (const c of INTENDED.filter((x) => !x.hits)) console.log(`  stale: intended change ${c.id} (${c.match}) matched nothing`);
  const secs = ((Date.now() - T0) / 1000).toFixed(1);
  console.log(`pixels: ${counts.tiles} overview tiles and ${counts.previews} component-page and parity previews across ${counts.routes} routes in ${SCOPED_RUNS.map((r) => r.id).join(', ')}; ${counts.states} forced states, ${counts.shots} screenshots; channels ${[...CHANNELS].join('+')}; ${unlisted.length} unlisted differences, ${listed.length} listed${FAIL_FAST && stop ? ' (stopped at the first)' : ''}; ${secs} s${unlisted.length ? `; diff images in ${OUT}` : ''}`);
  failed = unlisted.length > 0;
} catch (e) {
  if (e.message !== 'scope') console.error(`verify-pixels: ${e.stack ?? e.message}`);
} finally {
  closing = true;
  if (ownBrowser) await browser?.close(); else await browser?.close().catch(() => {});
  for (const s of servers) await s.close();
}
process.exit(failed ? 1 : 0);
