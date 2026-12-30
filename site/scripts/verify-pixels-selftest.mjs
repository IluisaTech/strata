#!/usr/bin/env node
/**
 * Proves verify:pixels catches what it claims to. Each plant copies the built
 * site, breaks one thing in the copy's stylesheet (an exact, single match, or
 * the plant itself fails), and runs the harness with the unbroken build as the
 * baseline and the copy as the candidate, scoped to one run and route and
 * stopping at the first difference. Every plant runs once per channel (`styles`
 * alone, then `pixels` alone), so each channel is proved on its own: the harness
 * must exit 1 and print a difference whose line matches the plant's `expect`.
 *
 *   pad    a 1 px padding change (`.px-3`'s left padding)               light-1280/button
 *   token  a colour token change (light `--border-control`)              light-1280/button
 *   ring   the focus ring removed (the global `:focus-visible` outline)  light-1280/button, focus-visible only
 *   hover  a hover state changed (`hover:bg-neutral-bg` to the info tint) light-1280/button, hover only
 *   dark   a dark-only change (dark `--border-control`)                  dark-1280/button
 *   narrow a phone-width-only change (`.px-3` again, under 640 px)       light-320/button
 *
 *   menu-item   a menu item's hover, inside the open menu (a layer)        light-1280/parity-menu, open + hover
 *   row         a table row's hover, styled only through `tr:hover > td`   light-1280/parity-data-table, hover
 *               (a rule-derived target, present in the candidate's sheet only: proves rule targets and the merge)
 *   danger      the danger tone's hover border (`hover:border-danger-border`) light-1280/parity-button, hover
 *   selected    a selected Surface (`aria-current="true"`)                light-1280/parity-surface
 *   ruled       a ruled Section's top padding                             light-1280/parity-section
 *   dense       a dense List row's padding                                light-1280/parity-list
 *   segment     the selected segment of a SegmentedControl                light-1280/parity-segmented-control
 *   within      a `:focus-within` rule on the segmented control's group   light-1280/parity-segmented-control, focus-within
 *
 * Controls (each must pass with exit 0, or the harness is crying wolf):
 *
 *   c-same   the unbroken copy against the build
 *   c-parity the unbroken copy on the parity menu and table routes, every state (open layers and their items included)
 *   c-dark   the dark-only plant, run in light: nothing to see
 *   c-narrow the phone-width-only plant, run at 1280: nothing to see
 *
 * Scope plants (each must exit non-zero and say why, not walk nothing and pass):
 * an `--only` that names no run, and one that names no route.
 *
 * The build under test is a parity build of this site (`build-against.mjs
 * --parity`): made here against `--kit` (`$STRATA_PIXELS_SELFTEST_KIT`, default
 * `packages/strata`), or `--dist <dir>` (`$STRATA_PIXELS_SELFTEST_DIST`) to use
 * one already made. A build without the parity routes is refused.
 *
 * Speed: one Chromium (`launchServer`) serves every harness run; plants run four
 * at a time; every run is scoped and fail-fast.
 *
 *   node scripts/verify-pixels-selftest.mjs [--kit <tgz|package-dir|dist-dir>] [--dist <parity-build>]
 */
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAgainst } from './build-against.mjs';
import { hasParity, pixelChromiumArgs, playwright } from './site-walk.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const HARNESS = join(HERE, 'verify-pixels.mjs');
const T0 = Date.now();
const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const root = mkdtempSync(join(process.env.STRATA_PIXELS_TMP ?? tmpdir(), 'strata-pixels-selftest-'));
let DIST = opt('--dist') ?? process.env.STRATA_PIXELS_SELFTEST_DIST;
if (!DIST) {
  const kit = opt('--kit') ?? process.env.STRATA_PIXELS_SELFTEST_KIT ?? resolve(HERE, '../../packages/strata');
  DIST = join(root, 'dist');
  let code;
  try { code = buildAgainst(kit, DIST, { parity: true, quiet: true }); } catch (e) { console.error(`pixels selftest: ${e.message}`); process.exit(2); }
  if (code !== 0) { console.error(`pixels selftest: building the site with the parity routes against ${kit} failed`); process.exit(1); }
  console.log(`pixels selftest: built the site with the parity routes against ${kit} (${((Date.now() - T0) / 1000).toFixed(1)} s)`);
}
if (!existsSync(join(DIST, 'index.html'))) { console.error(`${DIST} is not a built site.`); process.exit(2); }
if (!hasParity(DIST)) { console.error(`${DIST} has no parity routes: pass a build made with \`build-against.mjs --parity\`, or leave --dist out.`); process.exit(2); }

// `.px-3` is in the kit's layered sheet and, while the site keeps Tailwind for its own classes, in the site's
// unlayered output too; so the padding plants append one rule at the end of the stylesheet, which wins either way.
const PAD = { file: '.css', append: '.px-3{padding-left:calc(.75rem + 1px)}' };
const DARK = { file: '.css', find: '--border-control: #72737d', to: '--border-control: #5c5d66' };
const NARROW = { file: '.css', append: '@media (max-width: 639.98px){.s-button-sm{padding-left:calc(.75rem + 1px)}}' };

const PLANTS = [
  { id: 'pad', what: '1 px padding', only: 'light-1280/button', ...PAD, expect: { styles: /\/rest\b.*padding-left/s, pixels: /\/rest\b.*pixels differ/ } },
  { id: 'token', what: 'colour token (light --border-control)', only: 'light-1280/button', file: '.css', find: '--border-control: #878891', to: '--border-control: #9c9da5', expect: { styles: /\/rest\b.*border-\w+-color/s, pixels: /\/rest\b.*pixels differ/ } },
  { id: 'ring', what: 'focus ring removed', only: 'light-1280/button', states: 'focus-visible', file: '.css', find: ':where(button,a,input,select,textarea,summary,[tabindex]):focus-visible{outline:2px solid var(--accent);outline-offset:2px}', to: '', expect: { styles: /\/focus-visible:.*outline/s, pixels: /\/focus-visible:.*pixels differ/ } },
  { id: 'hover', what: 'hover state changed', only: 'light-1280/button', states: 'hover', file: '.css', find: '.s-button-secondary:hover{--tw-bg-opacity: 1;background-color:color-mix(in srgb,var(--tone-neutral-bg)', to: '.s-button-secondary:hover{--tw-bg-opacity: 1;background-color:color-mix(in srgb,var(--tone-info-bg)', expect: { styles: /\/hover:.*background-color/s, pixels: /\/hover:.*pixels differ/ } },
  { id: 'dark', what: 'dark-only change (dark --border-control)', only: 'dark-1280/button', ...DARK, expect: { styles: /dark-1280\/.*\/rest\b.*border-\w+-color/s, pixels: /dark-1280\/.*\/rest\b.*pixels differ/ } },
  { id: 'narrow', what: 'phone-width-only change', only: 'light-320/button', ...NARROW, expect: { styles: /light-320\/.*padding-left/s, pixels: /light-320\/.*pixels differ/ } },
  { id: 'menu-item', what: 'menu item hover inside the open menu', only: 'light-1280/parity-menu', states: 'open,hover', file: '.css', append: '[role=menuitem]:hover{box-shadow:inset 0 0 0 1px rgb(1,2,3)}', expect: { styles: /\/open:\S*\/hover:.*box-shadow/s, pixels: /\/open:\S*\/hover:\S* .*pixels differ/ } },
  { id: 'row', what: 'table row hover, rule-derived target', only: 'light-1280/parity-data-table', states: 'hover', file: '.css', append: 'tbody tr:hover>td{background-color:rgb(250,1,2)}', expect: { styles: /\/hover:\S*tr\d+ .*background-color/s, pixels: /\/hover:\S*tr\d+ .*pixels differ/ } },
  { id: 'danger', what: 'danger tone hover border', only: 'light-1280/parity-button', states: 'hover', file: '.css', find: '.s-button-danger:hover{--tw-border-opacity: 1;border-color:color-mix(in srgb,var(--tone-danger-border)', to: '.s-button-danger:hover{--tw-border-opacity: 1;border-color:color-mix(in srgb,var(--tone-info-border)', expect: { styles: /\/hover:.*border-\w+-color/s, pixels: /\/hover:.*pixels differ/ } },
  { id: 'selected', what: 'selected Surface', only: 'light-1280/parity-surface', states: 'none', file: '.css', append: '[aria-current="true"]{border-top-color:rgb(1,2,3)!important}', expect: { styles: /\/rest\b.*border-top-color/s, pixels: /\/rest\b.*pixels differ/ } },
  { id: 'ruled', what: 'ruled Section padding', only: 'light-1280/parity-section', states: 'none', file: '.css', append: 'section[data-section].border-t{padding-top:calc(1.5rem + 1px)}', expect: { styles: /\/rest\b.*padding-top/s, pixels: /\/rest\b.*pixels differ/ } },
  { id: 'dense', what: 'dense List row padding', only: 'light-1280/parity-list', states: 'none', file: '.css', append: '[data-list] .py-1\\.5{padding-top:7px}', expect: { styles: /\/rest\b.*padding-top/s, pixels: /\/rest\b.*pixels differ/ } },
  { id: 'segment', what: 'selected segment', only: 'light-1280/parity-segmented-control', states: 'none', file: '.css', append: '[role=radio][aria-checked="true"]{color:rgb(1,2,3)!important}', expect: { styles: /\/rest\b.* color:/s, pixels: /\/rest\b.*pixels differ/ } },
  { id: 'within', what: 'focus-within rule on a group', only: 'light-1280/parity-segmented-control', states: 'focus-within', file: '.css', append: '[role=radiogroup]:focus-within{outline:1px solid rgb(1,2,3)}', expect: { styles: /\/focus-within:.*outline/s, pixels: /\/focus-within:.*pixels differ/ } },
  // Controls: the harness must pass.
  { id: 'c-parity', what: 'control: the unbroken copy, parity menu and table, every state', only: 'light-1280/parity-menu,light-1280/parity-data-table', states: 'hover,focus-visible,active,focus-within,disabled,open', pass: true },
  { id: 'c-same', what: 'control: the unbroken copy', only: 'light-1280/button,dark-320/overview', pass: true },
  { id: 'c-dark', what: 'control: the dark-only plant, seen in light', only: 'light-1280/button', ...DARK, pass: true },
  { id: 'c-narrow', what: 'control: the phone-width-only plant, seen at 1280', only: 'light-1280/button', ...NARROW, pass: true },
  // Scope: must stop with a non-zero exit and say so.
  { id: 'e-run', what: 'scope names no run', only: 'sepia-1280', scope: /names no run/ },
  { id: 'e-route', what: 'scope names no route', only: 'light-1280/no-such-component', scope: /names no route/ },
];

/** Copies the build and makes the plant's one change (exactly one match, or one stylesheet to append to, or throws). */
function plantCopy(root, p) {
  const dir = mkdtempSync(join(root, `${p.id}-`));
  cpSync(DIST, dir, { recursive: true });
  if (!p.find && !p.append) return dir;
  const files = readdirSync(join(dir, 'assets')).filter((f) => f.endsWith(p.file)).map((f) => join(dir, 'assets', f));
  if (p.append) {
    if (files.length !== 1) throw new Error(`plant ${p.id}: ${files.length} ${p.file} files in the build (needs exactly 1); the build changed, update the plant`);
    writeFileSync(files[0], `${readFileSync(files[0], 'utf8')}\n${p.append}\n`);
    return dir;
  }
  let hits = 0;
  for (const f of files) {
    const s = readFileSync(f, 'utf8');
    const n = s.split(p.find).length - 1;
    if (n) { hits += n; writeFileSync(f, s.replace(p.find, p.to)); }
  }
  if (hits !== 1) throw new Error(`plant ${p.id}: "${p.find.slice(0, 60)}" matches ${hits} times in the build (needs exactly 1); the build changed, update the plant`);
  return dir;
}

function runHarness(candidate, p, channels, ws) {
  return new Promise((done) => {
    const argv = [HARNESS, DIST, candidate, '--only', p.only, '--fail-fast', '--states', p.states ?? 'hover,focus-visible,active,focus-within,disabled,open'];
    if (channels) argv.push('--channels', channels);
    const child = spawn(process.execPath, argv, { env: { ...process.env, STRATA_PIXELS_WS: ws, STRATA_PIXELS_OUT: join(candidate, '.pixels-out') }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
    child.on('close', (code) => done({ code, out }));
  });
}

const server = await playwright().chromium.launchServer({ args: pixelChromiumArgs() });
const results = [];
try {
  const jobs = [];
  for (const p of PLANTS) {
    const channelsList = p.expect ? ['styles', 'pixels'] : [null];
    for (const ch of channelsList) jobs.push({ p, ch });
  }
  let next = 0;
  const copies = new Map();
  const copyFor = (p) => { if (!copies.has(p.id)) copies.set(p.id, plantCopy(root, p)); return copies.get(p.id); };
  const worker = async () => {
    while (next < jobs.length) {
      const { p, ch } = jobs[next++];
      const label = ch ? `${p.id} [${ch}]` : p.id;
      let ok; let why;
      try {
        const { code, out } = await runHarness(copyFor(p), p, ch, server.wsEndpoint());
        const diffs = out.split('\n').filter((l) => /^\s+DIFF /.test(l) || /^\s{6}/.test(l));
        if (p.pass) { ok = code === 0; why = ok ? 'passed (no difference)' : `failed:\n${out.trim().split('\n').slice(-8).join('\n')}`; }
        else if (p.scope) { ok = code !== 0 && p.scope.test(out); why = ok ? out.trim().split('\n').find((l) => p.scope.test(l)) : `exit ${code}, ${out.trim().split('\n').slice(-3).join(' | ')}`; }
        else {
          const text = diffs.join('\n');
          ok = code === 1 && p.expect[ch].test(text);
          why = ok ? (diffs.find((l) => /DIFF/.test(l)) ?? '').trim().slice(0, 220) : `exit ${code}; ${text ? `printed:\n${text.slice(0, 600)}` : out.trim().split('\n').slice(-4).join(' | ')}`;
        }
      } catch (e) { ok = false; why = e.message; }
      results.push({ label, what: p.what, ok, why });
      console.log(`${ok ? 'caught' : 'MISSED'} ${label.padEnd(16)} ${p.what}: ${why}`);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
} finally {
  await server.close();
  rmSync(root, { recursive: true, force: true });
}
const missed = results.filter((r) => !r.ok);
console.log(`pixels selftest: ${results.length - missed.length}/${results.length} plants caught and controls held${missed.length ? `; MISSED: ${missed.map((r) => r.label).join(', ')}` : ''}; ${((Date.now() - T0) / 1000).toFixed(1)} s`);
process.exit(missed.length ? 1 : 0);
