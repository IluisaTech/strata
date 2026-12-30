#!/usr/bin/env node
/**
 * Get started, run as written against the real scaffold (network needed).
 * A manual or CI check, not part of the offline unit gate:
 *
 *   npm run verify:get-started -w @iluisa/strata-site [-- --tarball path.tgz] [--keep] [--no-tailwind]
 *
 * `--no-tailwind` (`npm run verify:get-started:no-tailwind`) runs the setup without Tailwind: step 2 installs no
 * Tailwind or PostCSS, no Tailwind or PostCSS config is written, and `src/index.css` is the one line that imports
 * `@iluisa/strata/styles.css` (`INSTALL_NO_TAILWIND`, `APP_CSS_NO_TAILWIND`). Every later check is the same, and the
 * built CSS must carry the kit's cascade layers and no Tailwind may be installed.
 *
 * In a fresh temp folder it runs the page's step 1 (`npm create vite@<pinned>`)
 * and step 2, writes the files of steps 3 to 7 exactly as the page shows them
 * (`src/pages/snippets.ts`), then runs the template's `npm run build`
 * (`tsc -b && vite build`), the page's lint command, and the Agents page's
 * standalone lint config under the template's ESLint. It checks the built
 * CSS carries the kit's tokens and classes, and that the type-check the
 * installed AGENTS.md and skill name fails on a planted type error. It
 * installs the test dependencies and runs the screen's accessibility test
 * (`A11Y_HOSTS_TEST`, as `src/App.test.tsx`) with `npx vitest run`: it must
 * pass, and must fail with its jsdom line removed.
 *
 * Step 2 installs the page's `STRATA_PKG`; this script swaps in the real
 * tarball's path (`--tarball`, or one packed from `packages/strata` into the
 * temp folder with `--ignore-scripts`, so build `dist/` first). It also applies
 * the installed agent docs' existing-config merge to the template's own
 * eslint.config.js and checks react-hooks and the rails both still fire.
 *
 * The built page is opened in headless Chrome at 1280 px (`$CHROME`, or the
 * system Chrome): the one `<main>` must span the viewport with the gutter
 * inside it. The same check is run once with the template's `index.css` kept
 * under the kit's, and must fail there: its body styles centre the page.
 */
import { execFile, execSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = resolve(HERE, '..');
const PKG = resolve(SITE, '../packages/strata');
const args = process.argv.slice(2);
const keep = args.includes('--keep');
const tarArg = args.includes('--tarball') ? resolve(args[args.indexOf('--tarball') + 1]) : null;
const noTailwind = args.includes('--no-tailwind');

/** The snippets the page shows, loaded from src/pages/snippets.ts. */
async function snippets() {
  const ts = createRequire(join(SITE, 'package.json'))('typescript');
  const src = readFileSync(join(SITE, 'src/pages/snippets.ts'), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  const file = join(work, 'snippets.mjs');
  // The shared setup text is the package's; point the copy at it from the temp dir.
  const shared = pathToFileURL(join(PKG, 'scripts/setup-snippets.mjs')).href;
  const pkgJson = pathToFileURL(join(PKG, 'package.json')).href;
  writeFileSync(file, js.replaceAll('../../../packages/strata/scripts/setup-snippets.mjs', shared).replaceAll('../../../packages/strata/package.json', pkgJson));
  return import(pathToFileURL(file).href);
}

const work = mkdtempSync(join(realpathSync(tmpdir()), 'strata-verify-'));
const log = [];
const step = (title) => { console.log(`\n== ${title}`); log.push(title); };
function run(cmd, cwd) {
  console.log(`$ ${cmd}`);
  return execSync(cmd, { cwd, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, npm_config_yes: 'true', npm_config_fund: 'false', npm_config_audit: 'false', CI: '1' } }).toString();
}
/** A block of shell lines as the reader types them; `cd` moves the cwd. */
function shell(block, cwd, rewrite = (l) => l) {
  let at = cwd;
  for (const line of block.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const cd = line.match(/^cd (\S+)$/);
    if (cd) { at = resolve(at, cd[1]); console.log(`$ ${line}`); continue; }
    const out = run(rewrite(line), at);
    if (out.trim()) console.log(out.trim().split('\n').slice(-6).join('\n'));
  }
  return at;
}

/** A headless Chrome or Chromium: `$CHROME`, or the usual install paths. */
function chrome() {
  const found = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
    .find((p) => p && existsSync(p));
  if (!found) throw new Error('no Chrome found for the layout check: set CHROME to a Chrome or Chromium binary');
  return found;
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

/**
 * The built page's `<main>` at 1280 px: how many there are, its width, its
 * left padding, whether a PageShell is inside it, and the viewport width.
 */
async function measureMain(dir) {
  const probe = "<script>addEventListener('load',()=>setTimeout(()=>{const m=document.querySelectorAll('main'),r=m[0]&&m[0].getBoundingClientRect();"
    + "document.documentElement.dataset.measure=[m.length,r?Math.round(r.width):0,m[0]?getComputedStyle(m[0]).paddingLeft:'',m[0]&&m[0].querySelector('[data-page-shell]')?1:0,document.documentElement.clientWidth].join('|')},300))</script>";
  writeFileSync(join(dir, 'index.html'), readFileSync(join(dir, 'index.html'), 'utf8').replace('</body>', `${probe}</body>`));
  const server = createServer((req, res) => {
    const p = join(dir, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const f = existsSync(p) && statSync(p).isFile() ? p : join(dir, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' });
    res.end(readFileSync(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const { stdout } = await promisify(execFile)(chrome(), ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${join(work, 'chrome')}`,
      '--window-size=1280,800', '--virtual-time-budget=5000', '--dump-dom', `http://127.0.0.1:${server.address().port}/`], { maxBuffer: 1 << 26 });
    const m = stdout.match(/data-measure="([^"]*)"/);
    if (!m) throw new Error('the page never rendered a measurement (did the app mount?)');
    const [mains, width, pad, shell, vw] = m[1].split('|');
    return { mains: Number(mains), width: Number(width), pad, shell: shell === '1', vw: Number(vw) };
  } finally { server.close(); }
}

let failed = false;
try {
  const S = await snippets();

  let tarball = tarArg;
  if (!tarball) {
    if (!existsSync(join(PKG, 'dist/kit/index.js'))) throw new Error('packages/strata/dist is missing: run the package build first, or pass --tarball.');
    mkdirSync(join(work, 'pkg'));
    run(`npm pack --ignore-scripts --pack-destination ${JSON.stringify(join(work, 'pkg'))}`, PKG);
    tarball = join(work, 'pkg', readdirSync(join(work, 'pkg')).find((f) => f.endsWith('.tgz')));
  }

  step(`1. Create an app (create-vite ${S.CREATE_VITE})`);
  const app = shell(S.CREATE, work);

  step(noTailwind ? '2. Install (no Tailwind)' : '2. Install');
  shell(noTailwind ? S.INSTALL_NO_TAILWIND : S.INSTALL, app, (l) => l.replace(S.STRATA_PKG, JSON.stringify(tarball)));
  // The agent docs' "no eslint.config.js" install must also resolve in the pinned scaffold (no ERESOLVE).
  step(`2b. The standalone lint install resolves: ${S.LINT_INSTALL.split('\n')[0]}`);
  shell(S.LINT_INSTALL.split('\n')[0], app);
  // The template's own eslint.config.js, before step 7 replaces it: what the agent docs' merge is applied to.
  const templateEslint = readFileSync(join(app, 'eslint.config.js'), 'utf8');
  // And its index.css, which step 4 replaces: kept, it is the layout check's counter-case.
  const templateCss = readFileSync(join(app, 'src/index.css'), 'utf8');

  step('3-6. Write the files as shown');
  const appCss = noTailwind ? S.APP_CSS_NO_TAILWIND : S.APP_CSS;
  const files = {
    ...(noTailwind ? {} : { 'tailwind.config.cjs': S.TAILWIND_CONFIG, 'postcss.config.cjs': S.POSTCSS_CONFIG }),
    'src/index.css': appCss,
    'src/main.tsx': S.MAIN_TSX,
    'src/App.tsx': S.APP_TSX,
    'eslint.config.js': S.GS_ESLINT_CONFIG,
    // Step 8's dark-mode lines, type-checked by the build (the template's tsc covers src/).
    'src/theme.ts': `${S.DARK_MODE}\nexport {};`,
  };
  for (const [f, text] of Object.entries(files)) { writeFileSync(join(app, f), text + '\n'); console.log(`wrote ${f}`); }
  // Step 4: delete the template's App.css.
  rmSync(join(app, 'src/App.css'));
  console.log('deleted src/App.css');

  const pj = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8'));
  const version = (name) => { try { return JSON.parse(readFileSync(join(app, 'node_modules', name, 'package.json'), 'utf8')).version; } catch { return 'missing'; } };
  const versions = ['react', 'react-dom', '@types/react', 'typescript', 'vite', 'eslint', 'typescript-eslint', '@typescript-eslint/parser', 'tailwindcss', '@iluisa/strata'].map((n) => `${n} ${version(n)}`);
  console.log(`installed: ${versions.join(', ')}`);

  step('Build: the template\'s npm run build (tsc -b && vite build)');
  console.log(`(${pj.scripts.build})`);
  console.log(run('npm run build', app).trim().split('\n').slice(-5).join('\n'));
  const assets = join(app, 'dist', 'assets');
  const css = readdirSync(assets).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(assets, f), 'utf8')).join('\n');
  const cssChecks = [['token --action', /--action:/], ['class .bg-action', /\.bg-action\{/], ['class .rounded-full', /\.rounded-full\{/]];
  if (noTailwind) cssChecks.push(['cascade layers (@layer strata.*)', /@layer strata\.reset/], ['recipe .page-content-read', /\.page-content-read\{/]);
  if (noTailwind && version('tailwindcss') !== 'missing') throw new Error(`tailwindcss ${version('tailwindcss')} is installed: the no-Tailwind setup must not need it`);
  for (const [what, re] of cssChecks) {
    if (!re.test(css)) throw new Error(`built CSS lacks the ${what}: ${noTailwind ? 'styles.css was not imported or is missing it' : 'the preset or the content spread did not apply'}`);
    console.log(`built CSS has the ${what}`);
  }

  step('The built page at 1280: one <main> across the viewport, the gutter inside it, PageShell within');
  const page = await measureMain(join(app, 'dist'));
  console.log(`main ×${page.mains}, ${page.width} px wide of ${page.vw}, padding-left ${page.pad}, PageShell inside: ${page.shell}`);
  if (page.mains !== 1 || page.width !== page.vw || page.pad !== '32px' || !page.shell) throw new Error(`the page is not framed as step 6 says: ${JSON.stringify(page)}`);
  console.log(`content width ${page.width - 2 * parseFloat(page.pad)} px (the viewport less the gutter)`);

  step("The counter-case: the template's index.css kept under the kit's squeezes <main>");
  writeFileSync(join(app, 'src/index.css'), `${appCss}\n\n${templateCss}`);
  run('npx vite build --outDir dist-kept', app);
  const kept = await measureMain(join(app, 'dist-kept'));
  console.log(`main ${kept.width} px wide of ${kept.vw}`);
  if (kept.width >= kept.vw) throw new Error('the layout check passed with the template CSS kept: it does not test what step 4 is for');
  writeFileSync(join(app, 'src/index.css'), `${appCss}\n`);
  rmSync(join(app, 'dist-kept'), { recursive: true, force: true });

  step(`7. Lint: ${S.GS_LINT}`);
  console.log(run(`${S.GS_LINT} --max-warnings 0`, app).trim() || 'no problems');

  // The same config as the Agents page shows it, and as the installed package's AGENTS.md and skill ship it.
  const shipped = (file) => {
    const m = readFileSync(join(app, 'node_modules/@iluisa/strata', file), 'utf8').match(/```js\n((?:[ \t]*\/\/ eslint\.config\.js[^\n]*\n)[\s\S]*?)\n[ \t]*```/);
    if (!m) throw new Error(`no eslint.config.js block in the installed ${file}`);
    return m[1].replace(/^ {3}/gm, '');
  };
  const configs = [
    ['the Agents page', S.LINT_CONFIG],
    ['AGENTS.md (installed)', shipped('AGENTS.md')],
    ['skills/strata-ui/SKILL.md (installed)', shipped('skills/strata-ui/SKILL.md')],
  ];
  for (const [i, [where, text]] of configs.entries()) {
    step(`The lint config from ${where}, alone, under the template's ESLint`);
    const cfg = `eslint.agents${i}.config.js`;
    writeFileSync(join(app, cfg), text + '\n');
    console.log(run(`npx eslint -c ${cfg} src --max-warnings 0`, app).trim() || 'no problems');
    writeFileSync(join(app, 'src', 'Bad.tsx'), "export function Bad() {\n  return <p style={{ color: '#ff0000' }}>Saved</p>;\n}\n");
    let fired = '';
    try { run(`npx eslint -c ${cfg} src/Bad.tsx`, app); } catch (e) { fired = String(e.stdout); }
    rmSync(join(app, 'src', 'Bad.tsx'));
    if (!/T-01/.test(fired)) throw new Error(`the rails did not fire on a T-01 break:\n${fired}`);
    console.log('the rails fire on a T-01 break: ' + fired.split('\n').find((l) => /T-01/.test(l)).trim());
  }

  // The existing-config case as the installed agent docs teach it, applied to the template's own file.
  const BAD_HOOKS = [
    "import { useState } from 'react';",
    'export function Bad({ on }: { on: boolean }) {',
    '  if (on) { const [n] = useState(0); return <p>{n}</p>; }',
    "  return <p style={{ color: '#ff0000' }}>Saved</p>;",
    '}',
  ].join('\n');
  for (const [i, file] of ['llms.txt', 'AGENTS.md', 'skills/strata-ui/SKILL.md'].entries()) {
    step(`The merge from ${file} (installed), applied to the template's eslint.config.js`);
    const doc = readFileSync(join(app, 'node_modules/@iluisa/strata', file), 'utf8');
    const m = doc.match(/```js\n([ \t]*\/\/ Your eslint\.config\.js[^\n]*\n[\s\S]*?)\n[ \t]*```/);
    if (!m) throw new Error(`no existing-config block in the installed ${file}`);
    const added = m[1].replace(/^ {3}/gm, '').split('\n').filter((l) => /^import |^\s*tasteConfig\(/.test(l));
    const cfg = `eslint.merged${i}.config.js`;
    writeFileSync(join(app, cfg), S.addRails(templateEslint, added));
    console.log(run(`npx eslint -c ${cfg} src --max-warnings 0`, app).trim() || 'no problems');
    writeFileSync(join(app, 'src', 'Bad.tsx'), BAD_HOOKS + '\n');
    let fired = '';
    try { run(`npx eslint -c ${cfg} src/Bad.tsx`, app); } catch (e) { fired = String(e.stdout); }
    rmSync(join(app, 'src', 'Bad.tsx'));
    if (!/react-hooks\/rules-of-hooks/.test(fired)) throw new Error(`the template's react-hooks rules are gone after the merge:\n${fired}`);
    if (!/T-01/.test(fired)) throw new Error(`the rails did not fire after the merge:\n${fired}`);
    console.log('the template\'s react-hooks and the rails both fire: ' + ['rules-of-hooks', 'T-01'].map((k) => fired.split('\n').find((l) => l.includes(k)).trim()).join(' | '));
  }

  // The accessibility test the agent docs give for this screen, installed and run exactly as shown.
  step(`The screen's accessibility test, as written: ${S.A11Y_TEST_INSTALL}; src/App.test.tsx; npx vitest run`);
  shell(S.A11Y_TEST_INSTALL, app);
  writeFileSync(join(app, 'src/App.test.tsx'), `${S.A11Y_HOSTS_TEST}\n`);
  const vitest = run('npx vitest run', app);
  console.log(vitest.trim().split('\n').filter((l) => /Test Files|Tests|✓|passed|failed/.test(l)).join('\n'));
  if (!/Tests\s+1 passed/.test(vitest)) throw new Error(`the documented test did not pass as written:\n${vitest}`);
  // The counter-case: without its first line (the jsdom environment) the same test must fail, or the check proves nothing.
  writeFileSync(join(app, 'src/App.test.tsx'), `${S.A11Y_HOSTS_TEST.split('\n').slice(1).join('\n')}\n`);
  let bare = '';
  try { run('npx vitest run', app); } catch (e) { bare = `${e.stdout ?? ''}${e.stderr ?? ''}`; }
  if (!/document is not defined/.test(bare)) throw new Error(`the test also passed without its jsdom line, so the check does not test it:\n${bare}`);
  console.log('without its first line it fails: ReferenceError: document is not defined');
  writeFileSync(join(app, 'src/App.test.tsx'), `${S.A11Y_HOSTS_TEST}\n`);
  // The project's own build still passes with the test file beside the screen.
  run('npm run build', app);
  console.log('npm run build still passes with src/App.test.tsx in place');

  // The type-check the installed AGENTS.md and skill tell an agent to run must fail on a type error.
  step('The agents\' type-check catches a planted type error');
  const skillMd = readFileSync(join(app, 'node_modules/@iluisa/strata/skills/strata-ui/SKILL.md'), 'utf8');
  const agentsMd = readFileSync(join(app, 'node_modules/@iluisa/strata/AGENTS.md'), 'utf8');
  const tscLine = (skillMd.match(/```sh\n[\s\S]*?\n[ \t]*(npx tsc[^\n]*)\n/) ?? [])[1]?.trim();
  if (!tscLine || /--noEmit/.test(tscLine)) throw new Error(`the skill's type-check is ${tscLine ?? 'missing'}: it must check a Vite app's sources`);
  if (!/type-check passes: `npm run build`/.test(agentsMd)) throw new Error('AGENTS.md does not name `npm run build` as the type-check');
  writeFileSync(join(app, 'src', 'Typo.ts'), "export const port: number = 'eighty';\n");
  for (const cmd of [tscLine, 'npm run build']) {
    let caught = '';
    try { run(cmd, app); } catch (e) { caught = `${e.stdout ?? ''}${e.stderr ?? ''}`; }
    if (!/TS2322/.test(caught)) throw new Error(`${cmd} passed with a type error in src/Typo.ts`);
    console.log(`${cmd} fails on it: ${caught.split('\n').find((l) => /TS2322/.test(l)).trim()}`);
  }
  let quiet = true;
  try { run('npx tsc --noEmit', app); } catch { quiet = false; }
  console.log(quiet ? 'npx tsc --noEmit passes with it (why the docs do not use it)' : 'npx tsc --noEmit also fails on it');
  rmSync(join(app, 'src', 'Typo.ts'));

  console.log(`\nPASS: Get started${noTailwind ? ' without Tailwind (styles.css)' : ', as written,'} with create-vite ${S.CREATE_VITE}.\n${versions.join('\n')}`);
} catch (e) {
  failed = true;
  console.error(`\nFAIL at "${log[log.length - 1] ?? 'setup'}":\n${e.stdout ? String(e.stdout) : ''}${e.stderr ? String(e.stderr) : ''}${e.message}`);
} finally {
  if (keep) console.log(`\nkept: ${work}`);
  else rmSync(work, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
