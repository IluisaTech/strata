import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, onTestFinished } from 'vitest';
import { manifestSha, type BlocksManifest } from './contract';
import { assetFromGlobKey, iluisaBlocks, scanDefinitions } from './vite';
import { registry } from '../kit/testutil/blocks-site';

describe('scanDefinitions', () => {
  it('finds literal types, routes and keys with their lines', () => {
    const code = [
      "// defineBlock({ type: 'commented.out' })",
      "export const Hero = defineBlock({",
      "  label: 'Hero', props: { title: text({ type: 'nope' }) },",
      "  type: 'home.hero',",
      "});",
      "export const home = definePage({ route: '/', template: 'home', regions: {}, seed: {} });",
      "export const header = definePart({ key: 'header', regions: {}, seed: {} });",
    ].join('\n');
    const s = scanDefinitions(code, 'src/blocks.tsx');
    expect(s.blocks).toEqual({ 'home.hero': { file: 'src/blocks.tsx', line: 2 } });
    expect(s.pages['/']).toEqual({ file: 'src/blocks.tsx', line: 6 });
    expect(s.parts.header.line).toBe(7);
    expect(s.problems).toEqual([]);
  });
  it('fails a type that is not a literal', () => {
    const s = scanDefinitions('defineBlock({ type: TYPE, label: "x" })', 'a.tsx');
    expect(s.problems[0]).toMatch(/a\.tsx:1: defineBlock needs `type` as a string literal/);
  });
});

describe('iluisaBlocks', () => {
  it('emits blocks.json with sources and assets; the sha matches the run-time registry', async () => {
    const root = '/site';
    let emitted: { fileName: string; source: string } | null = null;
    let loadedFrom = '';
    const assets = [{ path: '/img/a.png' }];
    const plugin = iluisaBlocks({ registry: 'src/registry.tsx', load: async (at) => { loadedFrom = at; return { registry, assets }; } });
    plugin.configResolved({ root, publicDir: `${root}/public` });
    plugin.buildStart();
    plugin.transform("export const Hero = defineBlock({ type: 'home.hero', label: 'Hero' })", `${root}/src/hero.tsx`);
    plugin.transform("const x = 1", `${root}/src/other.tsx`);
    await plugin.generateBundle.call({
      emitFile: (f) => { emitted = f; return ''; },
      error: (msg) => { throw new Error(msg); },
    });
    expect(emitted!.fileName).toBe('.iluisa/blocks.json');
    const m = JSON.parse(emitted!.source) as BlocksManifest;
    expect(m.blocks.find((b) => b.type === 'home.hero')?.source).toEqual({ file: 'src/hero.tsx', line: 1 });
    expect(loadedFrom).toBe('/site/src/registry.tsx');
    expect(m.assets).toEqual(assets);
    expect(m.sha).toBe(registry.manifest.sha);
    expect(manifestSha(m)).toBe(m.sha);
  });
  it('fails the build on a duplicate type', async () => {
    const plugin = iluisaBlocks({ registry: 'r.tsx', load: async () => registry });
    plugin.configResolved({ root: '/r', publicDir: false });
    plugin.buildStart();
    plugin.transform("defineBlock({ type: 'a.b' })", '/r/a.tsx');
    plugin.transform("defineBlock({ type: 'a.b' })", '/r/b.tsx');
    await expect(plugin.generateBundle.call({ emitFile: () => '', error: (msg) => { throw new Error(msg); } })).rejects.toThrow(/also defined/);
  });
  it('a registry loaded on its own keeps its own assets', async () => {
    let m: BlocksManifest | null = null;
    const plugin = iluisaBlocks({ registry: 'r.tsx', load: async () => registry, onManifest: (x) => { m = x; } });
    plugin.configResolved({ root: '/r', publicDir: false });
    plugin.buildStart();
    await plugin.generateBundle.call({ emitFile: () => '', error: (msg) => { throw new Error(msg); } });
    expect(m!.assets).toEqual(registry.manifest.assets);
  });
  it('lists only pictures under public/, never dot paths', () => {
    expect(assetFromGlobKey('/public/img/a.png', '/public')).toEqual({ path: '/img/a.png' });
    expect(assetFromGlobKey('/public/robots.txt', '/public')).toBeNull();
    expect(assetFromGlobKey('/public/.well-known/x.png', '/public')).toBeNull();
    expect(assetFromGlobKey('/src/a.png', '/public')).toBeNull();
  });
  it('loads a real registry through Vite and lists public pictures', async () => {
    // Under the repo so the module resolves React the way a site does.
    const cache = join(__dirname, '../../../../node_modules/.cache');
    mkdirSync(cache, { recursive: true });
    const root = mkdtempSync(join(cache, 'blocks-'));
    onTestFinished(() => rmSync(root, { recursive: true, force: true }));
    for (const d of ['public/img', 'public/.well-known', 'src']) mkdirSync(join(root, d), { recursive: true });
    for (const f of ['public/img/a.png', 'public/robots.txt', 'public/.well-known/k.png']) writeFileSync(join(root, f), 'x');
    writeFileSync(join(root, 'src/registry.tsx'), [
      `import { createRegistry, defineBlock, text } from ${JSON.stringify(join(__dirname, 'index'))};`,
      "const Hero = defineBlock({ type: 'home.hero', label: 'Hero', props: { title: text({ default: 'Hi' }) }, render: (p) => <h1>{p.title}</h1> });",
      'export const registry = createRegistry({ blocks: [Hero] });',
    ].join('\n'));
    let m: BlocksManifest | null = null;
    const plugin = iluisaBlocks({ registry: 'src/registry.tsx', onManifest: (x) => { m = x; } });
    plugin.configResolved({ root, publicDir: join(root, 'public') });
    plugin.buildStart();
    await plugin.generateBundle.call({ emitFile: () => '', error: (msg) => { throw new Error(msg); } });
    expect(m!.blocks.map((b) => b.type)).toEqual(['home.hero']);
    expect(m!.assets).toEqual([{ path: '/img/a.png' }]);
  }, 20_000);
});
