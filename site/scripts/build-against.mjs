#!/usr/bin/env node
/**
 * Builds this site's current source against a chosen copy of the kit, without touching the workspace's
 * `node_modules` or `packages/strata/dist`.
 *
 *   node scripts/build-against.mjs --kit <kit> --out <dir> [--parity] [--typecheck] [--keep]
 *
 * `<kit>` is any of:
 *  - an `npm pack` tarball (`iluisa-strata-<version>.tgz`);
 *  - a package directory (its `package.json` and `dist/`, e.g. `packages/strata`);
 *  - a bare `dist/` directory (a saved build of the kit); `package.json` and the top-level docs then come from
 *    `packages/strata`, so only the built kit differs.
 *
 * It makes a mirror in a temp directory: a copy of `site/` and a `node_modules` whose entries link to the
 * workspace's, except `@iluisa/strata`, which is a real copy of `<kit>` (a real directory, so the kit's own
 * `react` import resolves to the same React the site uses). Vite then builds the mirror into `<out>`.
 *
 * This is how `verify:pixels --against <kit>` makes its two sides: the same site source, two kits, so every
 * difference is the kit's. `--parity` sets `VITE_STRATA_PARITY=1` (the `#/parity/<slug>` matrix routes);
 * `--typecheck` also runs the site's `tsc` in the mirror. `--keep` leaves the mirror and prints where.
 * `$STRATA_BUILD_TMP` picks the temp root.
 *
 * Exit: 0 built; 1 a build or typecheck failed; 2 a usage error.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = resolve(HERE, '..');
const REPO = resolve(SITE, '..');
const PKG = join(REPO, 'packages/strata');
/** Files beside `dist/` the site reads (`TASTE.md?raw`, `CHANGELOG.md?raw`) or a package root carries. */
const PKG_FILES = ['package.json', 'README.md', 'LICENSE', 'NOTICE', 'CHANGELOG.md', 'TASTE.md', 'AGENTS.md', 'llms.txt', 'llms-full.txt', 'llms', 'skills', 'assets'];
/** Site entries never copied into the mirror. */
const SITE_SKIP = new Set(['node_modules', 'dist', '.shots']);

/** Puts a copy of `kit` at `dest` as a package root (`package.json` + `dist/`). */
export function placeKit(kit, dest) {
  const k = resolve(kit);
  if (!existsSync(k)) throw new Error(`no kit at ${k}`);
  mkdirSync(dest, { recursive: true });
  if (statSync(k).isFile()) {
    if (!/\.t?gz$/.test(k)) throw new Error(`${k}: a kit file must be an npm pack tarball (.tgz)`);
    const r = spawnSync('tar', ['-xzf', k, '-C', dest, '--strip-components=1'], { stdio: 'inherit' });
    if (r.status !== 0) throw new Error(`tar could not unpack ${k}`);
  } else if (existsSync(join(k, 'package.json')) && existsSync(join(k, 'dist'))) {
    for (const f of [...PKG_FILES, 'dist']) if (existsSync(join(k, f))) cpSync(join(k, f), join(dest, f), { recursive: true });
  } else if (existsSync(join(k, 'kit')) && existsSync(join(k, 'css'))) {
    for (const f of PKG_FILES) if (existsSync(join(PKG, f))) cpSync(join(PKG, f), join(dest, f), { recursive: true });
    cpSync(k, join(dest, 'dist'), { recursive: true });
  } else throw new Error(`${k} is not a kit: expected a .tgz, a package directory (package.json + dist/) or a dist/ directory (kit/ + css/)`);
  if (!existsSync(join(dest, 'dist/kit/index.js'))) throw new Error(`${k}: the kit has no dist/kit/index.js (an unbuilt package?)`);
  return dest;
}

/** Makes the mirror (site copy + linked node_modules + the kit) and returns its root. */
export function makeMirror(kit, root = mkdtempSync(join(process.env.STRATA_BUILD_TMP ?? tmpdir(), 'strata-site-against-'))) {
  const nm = join(root, 'node_modules');
  mkdirSync(nm, { recursive: true });
  const real = join(REPO, 'node_modules');
  for (const name of readdirSync(real)) {
    if (name === '@iluisa' || name === '.package-lock.json') continue;
    symlinkSync(join(real, name), join(nm, name));
  }
  placeKit(kit, join(nm, '@iluisa', 'strata'));
  cpSync(join(REPO, 'tsconfig.base.json'), join(root, 'tsconfig.base.json'));
  // The site reads the package's sources by relative path (its scripts, css/, llms.txt, AGENTS.md, skills/): the
  // workspace's, copied, never linked, so nothing run in the mirror (a selftest that plants a broken line in a copy
  // of the kit) can write through to the workspace. Only the built kit (`dist`, in node_modules above) is the chosen one.
  mkdirSync(join(root, 'packages/strata'), { recursive: true });
  for (const name of readdirSync(PKG)) if (name !== 'dist' && name !== 'node_modules' && !name.endsWith('.tgz')) cpSync(join(PKG, name), join(root, 'packages/strata', name), { recursive: true, dereference: true });
  if (existsSync(join(PKG, 'node_modules'))) symlinkSync(join(PKG, 'node_modules'), join(root, 'packages/strata', 'node_modules'));
  // Tests read `packages/strata/dist` by path too: there it is the chosen kit's.
  cpSync(join(nm, '@iluisa', 'strata', 'dist'), join(root, 'packages/strata', 'dist'), { recursive: true });
  const site = join(root, 'site');
  mkdirSync(site);
  for (const name of readdirSync(SITE)) if (!SITE_SKIP.has(name)) cpSync(join(SITE, name), join(site, name), { recursive: true });
  if (existsSync(join(SITE, 'node_modules'))) symlinkSync(join(SITE, 'node_modules'), join(site, 'node_modules'));
  return root;
}

/** Builds the mirror's site into `out`. Returns the exit status (and runs `tsc` first when asked). */
export function buildMirror(root, out, { parity = false, typecheck = false, quiet = false } = {}) {
  const site = join(root, 'site');
  const env = { ...process.env, ...(parity ? { VITE_STRATA_PARITY: '1' } : {}) };
  const stdio = quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit';
  if (typecheck) {
    const t = spawnSync(process.execPath, [join(REPO, 'node_modules/typescript/bin/tsc'), '-p', join(site, 'tsconfig.json'), '--noEmit'], { cwd: site, env, stdio, encoding: 'utf8' });
    if (t.status !== 0) { if (quiet) process.stderr.write(`${t.stdout ?? ''}${t.stderr ?? ''}`); return t.status ?? 1; }
  }
  const v = spawnSync(process.execPath, [join(REPO, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', resolve(out), '--emptyOutDir', '--logLevel', quiet ? 'error' : 'warn'], { cwd: site, env, stdio, encoding: 'utf8' });
  if (v.status !== 0 && quiet) process.stderr.write(`${v.stdout ?? ''}${v.stderr ?? ''}`);
  return v.status ?? 1;
}

/** One call: mirror, build, clean up. */
export function buildAgainst(kit, out, opts = {}) {
  const root = makeMirror(kit);
  try { return buildMirror(root, out, opts); } finally { if (!opts.keep) rmSync(root, { recursive: true, force: true }); else console.log(`build-against: mirror kept at ${root}`); }
}

if (process.argv[1] && basename(process.argv[1]) === 'build-against.mjs') {
  const a = process.argv.slice(2);
  const opt = (n) => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : undefined; };
  const kit = opt('--kit'); const out = opt('--out');
  if (!kit || !out) { console.error('usage: node scripts/build-against.mjs --kit <tgz|package-dir|dist-dir> --out <dir> [--parity] [--typecheck] [--keep]'); process.exit(2); }
  let code;
  try { code = buildAgainst(kit, out, { parity: a.includes('--parity'), typecheck: a.includes('--typecheck'), keep: a.includes('--keep') }); } catch (e) { console.error(`build-against: ${e.message}`); process.exit(2); }
  if (code === 0) console.log(`build-against: built ${resolve(out)} against ${resolve(kit)}${a.includes('--parity') ? ' (with the parity routes)' : ''}`);
  process.exit(code === 0 ? 0 : 1);
}
