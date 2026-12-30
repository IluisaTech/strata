/**
 * Get started, followed verbatim: a fresh Vite + React app (the files the
 * react-ts template gives), then the page's files written as shown. It must
 * build, its CSS must carry the kit's classes and tokens (the preset and the
 * `content` spread worked), and in a DOM the Button must open the Dialog
 * through the mounted DialogHost.
 */
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import ts from 'typescript';
import { APP_CSS, APP_FRAME, APP_MAIN, APP_TSX, CREATE, CREATE_VITE, CREATE_WHY, CSS_REPLACE, DARK_MODE, GS_ESLINT_ADDED, GS_ESLINT_CONFIG, INSTALL, LINT_CONFIG, STRATA_PKG, STRATA_SOURCE_NOTE, LINT_INSTALL, MAIN_TSX, POSTCSS_CONFIG, TAILWIND_CONFIG } from './pages/snippets';

const ROOT_MODULES = resolve(__dirname, '../../node_modules');
// jsdom ships no types here; the two classes this test uses, as it uses them.
interface VC { on(event: 'error', fn: (e: Error) => void): void }
interface DomLike { window: { close(): void } }
const { JSDOM, VirtualConsole } = createRequire(import.meta.url)('jsdom') as {
  JSDOM: new (html: string, opts: Record<string, unknown>) => DomLike;
  VirtualConsole: new () => VC;
};
export const appDir = mkdtempSync(join(realpathSync(tmpdir()), 'strata-get-started-'));
afterAll(() => { if (!process.env.KEEP_APP) rmSync(appDir, { recursive: true, force: true }); });

export function writeApp(dir: string) {
  // What the pinned create-vite react-ts template leaves that the page does not replace.
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'my-app', private: true, type: 'module' }));
  symlinkSync(ROOT_MODULES, join(dir, 'node_modules'), 'dir');
  writeFileSync(join(dir, 'index.html'), '<!doctype html>\n<html lang="en">\n  <head><meta charset="UTF-8" /><title>my-app</title></head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.tsx"></script>\n  </body>\n</html>\n');
  mkdirSync(join(dir, 'src'));
  // The page's files, as shown.
  writeFileSync(join(dir, 'tailwind.config.cjs'), TAILWIND_CONFIG);
  writeFileSync(join(dir, 'postcss.config.cjs'), POSTCSS_CONFIG);
  writeFileSync(join(dir, 'src', 'index.css'), APP_CSS);
  writeFileSync(join(dir, 'src', 'main.tsx'), MAIN_TSX);
  writeFileSync(join(dir, 'src', 'App.tsx'), APP_TSX);
}

/** jsdom cannot parse modern CSS (color-mix, nesting); the styling is checked on the built CSS above, not here. */
function quiet() {
  const vc = new VirtualConsole();
  vc.on('error', (e) => { throw e; });
  return vc;
}

describe('Get started, followed verbatim in a fresh Vite app', () => {
  it('builds, is styled by the kit, and the Button opens the Dialog', async () => {
    writeApp(appDir);
    // The template's `tsc -b` (its tsconfig.app.json: strict, bundler resolution, react-jsx).
    const program = ts.createProgram([join(appDir, 'src', 'main.tsx')], {
      strict: true, noEmit: true, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020, lib: ['lib.es2020.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
      module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, skipLibCheck: true, allowImportingTsExtensions: true,
      noUnusedLocals: true, noUnusedParameters: true, types: [],
    });
    const diags = ts.getPreEmitDiagnostics(program).filter((d) => !/\.css'?\b/.test(ts.flattenDiagnosticMessageText(d.messageText, '\n')));
    expect(diags.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))).toEqual([]);
    // The build the template's `npm run build` runs (vite.config.ts: the React plugin).
    await build({ root: appDir, logLevel: 'silent', configFile: false, plugins: [react()], build: { outDir: 'dist' } });
    const read = (out: string, ext: string) => {
      const assets = join(appDir, out, 'assets');
      return readdirSync(assets).filter((f) => f.endsWith(ext)).map((f) => readFileSync(join(assets, f), 'utf8')).join('\n');
    };
    const css = read('dist', '.css');
    // The same app as one classic script, so a DOM without module support can run it.
    await build({
      root: appDir, logLevel: 'silent', configFile: false, plugins: [react()],
      build: { outDir: 'dist-dom', modulePreload: false, rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } } },
    });
    const js = read('dist-dom', '.js');
    // The tokens (from @import '@iluisa/strata/css') and the kit Button's classes (from the content spread).
    expect(css).toMatch(/--action:/);
    expect(css).toMatch(/\.s-button-primary\{/);
    expect(css).toMatch(/\.rounded-full\{/);
    expect(css).toMatch(/\.text-action-fg\{/);

    const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/', virtualConsole: quiet() });
    const w = dom.window as unknown as Window & typeof globalThis & { eval: (s: string) => void };
    w.matchMedia ??= ((q: string) => ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false })) as typeof w.matchMedia;
    (w as unknown as Record<string, unknown>).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
    w.HTMLDialogElement?.prototype && (w.HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) { this.open = true; });
    w.eval(js);
    await new Promise((r) => setTimeout(r, 50));
    const buttons = [...w.document.querySelectorAll('button')];
    const create = buttons.find((b) => b.textContent === 'Create a bucket');
    expect(create, w.document.body.innerHTML.slice(0, 400)).toBeTruthy();
    expect(create!.className).toMatch(/(^|\s)s-button-primary(\s|$)/);
    const button = buttons.find((b) => b.textContent === 'Delete media-prod…');
    expect(button, w.document.body.innerHTML.slice(0, 400)).toBeTruthy();
    expect(button!.className).not.toMatch(/(^|\s)s-button-primary(\s|$)/);
    button!.click();
    await new Promise((r) => setTimeout(r, 50));
    const dialog = w.document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]');
    expect(dialog, w.document.body.innerHTML.slice(0, 600)).toBeTruthy();
    expect(dialog!.textContent).toContain('Delete media-prod?');
    // An irreversible delete of a named thing asks for the name (T-35).
    expect(dialog!.querySelector('input'), 'the type-the-name field').toBeTruthy();
    dom.window.close();
  });

  it('pins the scaffold to one exact create-vite, and step 7 adds the rails to its eslint.config.js', () => {
    expect(CREATE_VITE).toMatch(/^\d+\.\d+\.\d+$/);
    expect(CREATE).toContain(`npm create vite@${CREATE_VITE} my-app -- --template react-ts`);
    expect(CREATE).not.toMatch(/@latest/);
    for (const line of GS_ESLINT_ADDED) expect(GS_ESLINT_CONFIG.split('\n')).toContain(line);
    expect(GS_ESLINT_CONFIG).toMatch(/^export default tseslint\.config\($/m);
    // The verify script runs these same snippets against that version.
    const verify = readFileSync(resolve(__dirname, '../scripts/verify-get-started.mjs'), 'utf8');
    expect(verify).toContain('src/pages/snippets.ts');
  });

  it('llms.txt opens with the same steps, text for text', () => {
    const llms = readFileSync(resolve(__dirname, '../../packages/strata/llms.txt'), 'utf8');
    const setup = llms.slice(llms.indexOf('## Get started'), llms.indexOf('## How to pick a component'));
    expect(llms.indexOf('## Get started')).toBeGreaterThan(0);
    expect(llms.indexOf('## Get started')).toBeLessThan(llms.indexOf('## How to pick a component'));
    for (const snippet of [CREATE, CREATE_WHY, INSTALL, TAILWIND_CONFIG, POSTCSS_CONFIG, APP_CSS, MAIN_TSX, APP_FRAME, LINT_INSTALL, LINT_CONFIG, DARK_MODE]) expect(setup).toContain(snippet);
    expect(setup.indexOf(CREATE), 'create the app before installing').toBeLessThan(setup.indexOf(INSTALL));
    if (STRATA_SOURCE_NOTE) expect(setup).toContain(STRATA_SOURCE_NOTE);
  });

  it('every agent file says how to get a React 18 app, pinned to the same create-vite', () => {
    const pinned = `npm create vite@${CREATE_VITE} my-app -- --template react-ts`;
    expect(CREATE_VITE).toMatch(/^\d+\.\d+\.\d+$/);
    for (const doc of ['llms.txt', 'llms-full.txt', 'AGENTS.md', 'skills/strata-ui/SKILL.md']) {
      const text = readFileSync(resolve(__dirname, '../../packages/strata', doc), 'utf8');
      expect(text, doc).toContain(pinned);
      expect(text, doc).toContain(CREATE_WHY);
      expect(text, doc).not.toMatch(/npm create vite(@latest)? /);
    }
  });

  it('the app frame is one <main> with the gutter, PageShell inside, and App is a default export everywhere', () => {
    // Get started's App and llms.txt's frame render the same <main>; main.tsx imports the default, as create-vite's App.tsx exports it.
    for (const app of [APP_TSX, APP_FRAME]) {
      expect(app).toContain(APP_MAIN);
      expect(app.indexOf(APP_MAIN)).toBeLessThan(app.indexOf('<PageShell'));
      expect(app).toMatch(/^export default function App\(\)/m);
    }
    expect(MAIN_TSX).toContain("import App from './App';");
    expect(APP_MAIN).toMatch(/<main id="main-content" className="p-\d+">/);
    // No doc tells a reader to render PageShell instead of <main>, or claims a rail bans <main.
    const pkg = resolve(__dirname, '../../packages/strata');
    for (const doc of ['llms.txt', 'llms-full.txt', 'llms/components/page-shell.md', 'dist/kit/Layout.d.ts', 'AGENTS.md']) {
      const text = readFileSync(resolve(pkg, doc), 'utf8');
      expect(text, doc).not.toMatch(/instead of `?<main>|ESLint bans|Two audits|the shell owns/i);
    }
  });

  it('step 4 replaces the template\'s index.css and deletes App.css, on the page and in every agent file', () => {
    // create-vite's index.css centres the body: kept, it squeezes every page into a column.
    expect(CSS_REPLACE).toMatch(/^Replace the template's `src\/index\.css` with this file \(its body styles centre the page\), and delete `src\/App\.css`\.$/);
    const llms = readFileSync(resolve(__dirname, '../../packages/strata/llms.txt'), 'utf8');
    const step4 = llms.slice(llms.indexOf('\n4. '), llms.indexOf('\n5. '));
    expect(step4).toContain(CSS_REPLACE);
    expect(step4.indexOf(CSS_REPLACE)).toBeLessThan(step4.indexOf(APP_CSS));
    for (const doc of ['AGENTS.md', 'skills/strata-ui/SKILL.md']) {
      const text = readFileSync(resolve(__dirname, '../../packages/strata', doc), 'utf8');
      expect(text, doc).toMatch(/the kit's `src\/index\.css` in place of the template's/);
    }
    const page = readFileSync(resolve(__dirname, 'pages/GetStartedPage.tsx'), 'utf8');
    expect(page).toContain('{inline(CSS_REPLACE)}');
    // The verify script measures the built page: <main> spans the viewport, and the kept template CSS fails it.
    const verify = readFileSync(resolve(__dirname, '../scripts/verify-get-started.mjs'), 'utf8');
    expect(verify).toContain('measureMain');
  });

  it('installs from where the package is: the tarball of this version while it is not on the registry', () => {
    const pkg = JSON.parse(readFileSync(resolve(__dirname, '../../packages/strata/package.json'), 'utf8')) as { version: string; private?: boolean };
    expect(INSTALL.split('\n')[0]).toBe(`npm install ${STRATA_PKG} lucide-react`);
    if (pkg.private) {
      expect(STRATA_PKG).toBe(`./iluisa-strata-${pkg.version}.tgz`);
      expect(STRATA_SOURCE_NOTE).toContain(`iluisa-strata-${pkg.version}.tgz`);
      expect(STRATA_SOURCE_NOTE).toContain('npm run pack:strata');
    } else {
      expect(STRATA_PKG).toBe('@iluisa/strata');
    }
    // An agent that reads only AGENTS.md or the skill still learns where the package comes from.
    for (const doc of ['AGENTS.md', 'skills/strata-ui/SKILL.md']) {
      const text = readFileSync(resolve(__dirname, '../../packages/strata', doc), 'utf8');
      expect(text, doc).toContain(INSTALL.split('\n')[0]);
      if (STRATA_SOURCE_NOTE) expect(text, doc).toContain(STRATA_SOURCE_NOTE);
    }
  });
});
