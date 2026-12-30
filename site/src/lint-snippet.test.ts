/**
 * The "Check the work" snippet on the Agents page and Get started, and the
 * config block in the package's AGENTS.md and skill, run as written: saved as a project's eslint.config.js and linted with ESLint 8.57
 * (the flat-config version the snippet names) over a file that breaks T-01.
 */
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { afterAll, describe, expect, it } from 'vitest';
import { GS_ESLINT_ADDED, GS_ESLINT_CONFIG, LINT_CONFIG, MERGE_CONFIG, MERGE_INTRO, PRODUCT_NAMES_JSON, PRODUCT_WORDS_LINT, TYPE_CHECK, addRails } from './pages/snippets';

const require = createRequire(import.meta.url);
const ROOT_MODULES = resolve(__dirname, '../../node_modules');
const dir = mkdtempSync(join(tmpdir(), 'strata-lint-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const PKG = resolve(__dirname, '../../packages/strata');
/** The eslint.config.js block of a shipped markdown file, as an agent would copy it. */
const configIn = (file: string) => {
  const m = readFileSync(join(PKG, file), 'utf8').match(/```js\n((?:[ \t]*\/\/ eslint\.config\.js[^\n]*\n)[\s\S]*?)\n[ \t]*```/);
  return m ? m[1].replace(/^ {3}/gm, '') : '';
};

describe('the published lint snippet', () => {
  it('is the same text in AGENTS.md, the skill and on the site', () => {
    expect(configIn('AGENTS.md')).toBe(LINT_CONFIG);
    expect(configIn('skills/strata-ui/SKILL.md')).toBe(LINT_CONFIG);
  });
  it('carries the same type-check line in AGENTS.md and llms.txt', () => {
    expect(readFileSync(join(PKG, 'AGENTS.md'), 'utf8')).toContain(TYPE_CHECK);
    expect(readFileSync(join(PKG, 'llms.txt'), 'utf8')).toContain(TYPE_CHECK);
  });
  it('runs as written and the rails fire on a T-01 break', async () => {
    const eslintPkg = require(join(ROOT_MODULES, 'eslint/package.json')) as { version: string };
    expect(eslintPkg.version.startsWith('8.57')).toBe(true);
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'app', type: 'module' }));
    symlinkSync(ROOT_MODULES, join(dir, 'node_modules'), 'dir');
    writeFileSync(join(dir, 'eslint.config.js'), LINT_CONFIG);
    mkdirSync(join(dir, 'src'));
    // eslint-disable-next-line strata/colour-role -- the fixture breaks T-01 on purpose
    writeFileSync(join(dir, 'src', 'Bad.tsx'), 'export function Bad() {\n  return <p style={{ color: \'#ff0000\' }}>Saved</p>;\n}\n');
    const { FlatESLint } = require(join(ROOT_MODULES, 'eslint/lib/unsupported-api.js')) as {
      FlatESLint: new (o: { cwd: string }) => { lintFiles: (p: string[]) => Promise<{ messages: { ruleId: string | null; message: string; fatal?: boolean }[] }[]> };
    };
    const [result] = await new FlatESLint({ cwd: dir }).lintFiles(['src/Bad.tsx']);
    expect(result.messages.filter((m) => m.fatal)).toEqual([]);
    const t01 = result.messages.filter((m) => m.message.startsWith('T-01'));
    expect(t01.length, JSON.stringify(result.messages)).toBeGreaterThan(0);
    expect(t01[0].ruleId).toMatch(/^strata\//);
  });
  it('takes the product options as shown: your product name keeps its capitals, your codenames and words are flagged', async () => {
    const { FlatESLint } = require(join(ROOT_MODULES, 'eslint/lib/unsupported-api.js')) as {
      FlatESLint: new (o: { cwd: string }) => { lintFiles: (p: string[]) => Promise<{ messages: { ruleId: string | null; line: number; message: string; fatal?: boolean }[] }[]> };
    };
    // One element per line, so each message lands on the line of the thing it is about.
    const page = [
      "import { Button } from '@iluisa/strata/kit';",
      'export function Page() {',
      '  return (<>',
      '    <Button>Open Acme</Button>',
      '    <Button>Open Atlas</Button>',
      '    <p>Managed by Nimbus</p>',
      '    <p>Edit the whitelist</p>',
      '    <p>Gene ontology terms</p>',
      '  </>);',
      '}',
    ].join('\n');
    const lineOf = (text: string) => page.split('\n').findIndex((l) => l.includes(text)) + 1;
    const lint = async (name: string, config: string) => {
      const sub = join(dir, name);
      mkdirSync(join(sub, 'src'), { recursive: true });
      writeFileSync(join(sub, 'package.json'), JSON.stringify({ name: 'app', type: 'module' }));
      writeFileSync(join(sub, 'product-names.json'), PRODUCT_NAMES_JSON);
      symlinkSync(ROOT_MODULES, join(sub, 'node_modules'), 'dir');
      // The snippet's own lines before `tasteConfig({` (reading product-names.json) go above the export.
      const at = config.indexOf('tasteConfig(');
      writeFileSync(join(sub, 'eslint.config.js'), `import { tasteConfig } from '@iluisa/strata/rails/eslint';\n${config.slice(0, at)}\nexport default [${config.slice(at).replace(/,\s*$/, '')}];\n`);
      writeFileSync(join(sub, 'src', 'Page.tsx'), page);
      const [result] = await new FlatESLint({ cwd: sub }).lintFiles(['src/Page.tsx']);
      expect(result.messages.filter((m) => m.fatal)).toEqual([]);
      return result.messages.filter((m) => /^T-\d\d/.test(m.message));
    };
    const on = (msgs: { line: number; message: string }[], text: string) => msgs.filter((m) => m.line === lineOf(text)).map((m) => m.message.slice(0, 4));

    // Without the options, "Open Acme" reads as Title Case: the properNouns entry is what keeps it.
    const bare = await lint('bare', "tasteConfig({ files: ['src/**/*.{ts,tsx}'] })");
    expect(on(bare, 'Open Acme'), JSON.stringify(bare)).toContain('T-07');

    const msgs = await lint('opts', PRODUCT_WORDS_LINT);
    // The product name: no sentence-case report and no codename report on its line.
    expect(on(msgs, 'Open Acme'), JSON.stringify(msgs)).toEqual([]);
    // The codenames and the word are flagged on their own lines.
    // A codename gets T-08 ("remove it"), not T-07's "sentence-case it"; nothing else in "Open Atlas" is title case.
    expect(on(msgs, 'Open Atlas')).toEqual(['T-08']);
    expect(on(msgs, 'Managed by Nimbus')).toEqual(['T-08']);
    expect(on(msgs, 'Edit the whitelist')).toContain('T-09');
    // "ontology" is a word like any other until a product lists it.
    expect(on(msgs, 'Gene ontology terms')).toEqual([]);
  });
});

describe('the existing-config case in the shipped agent docs (B1)', () => {
  const docs = ['llms.txt', 'llms-full.txt', 'AGENTS.md', 'skills/strata-ui/SKILL.md'];
  /** The merged-config block of a shipped markdown file, as an agent would copy it. */
  const mergeIn = (file: string) => {
    const m = readFileSync(join(PKG, file), 'utf8').match(/```js\n([ \t]*\/\/ Your eslint\.config\.js[^\n]*\n[\s\S]*?)\n[ \t]*```/);
    return m ? m[1].replace(/^ {3}/gm, '') : '';
  };
  const TEMPLATE = readFileSync(resolve(__dirname, '../fixtures/create-vite-6.1.1-react-ts.eslint.config.js'), 'utf8');

  it.each(docs)('%s shows the merge before the standalone file, which is only for a project with no config', (file) => {
    const text = readFileSync(join(PKG, file), 'utf8').replace(/^ {3}/gm, '');
    expect(mergeIn(file)).toBe(MERGE_CONFIG);
    expect(text).toContain(MERGE_INTRO);
    const merge = text.indexOf(MERGE_CONFIG);
    const standalone = text.indexOf(LINT_CONFIG);
    expect(standalone).toBeGreaterThan(merge);
    expect(text.slice(merge, standalone)).toContain('Only if the project has no `eslint.config.js`');
    // Nothing tells every project to export the standalone array.
    expect(text).not.toMatch(/Run the rails[^\n]*: `export default \[tasteConfig\(\)\];` in an/);
  });

  it.each(docs)('%s, applied to a fresh create-vite react-ts eslint.config.js, keeps every template line and adds the rails last', (file) => {
    const added = mergeIn(file).split('\n').filter((l) => /^import |^\s*tasteConfig\(/.test(l));
    expect(added).toEqual([...GS_ESLINT_ADDED]);
    const merged = addRails(TEMPLATE, added);
    // The template's own lines survive in order, react-hooks included.
    const kept = merged.split('\n').filter((l) => !added.includes(l));
    expect(kept.join('\n')).toBe(TEMPLATE.replace(/\n+$/, '') + '\n');
    expect(merged).toContain('...reactHooks.configs.recommended.rules,');
    // It is Get started step 7's file, less step 7's one comment line.
    expect(merged).toBe(GS_ESLINT_CONFIG.split('\n').filter((l) => !/^\s*\/\/ The rails/.test(l)).join('\n') + '\n');
  });

});
