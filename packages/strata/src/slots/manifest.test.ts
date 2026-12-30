/**
 * The slot manifest: read from source with file and line, every kind, and a
 * build that fails on a duplicate ID.
 */
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildManifest, scanSource } from './manifest';
import { iluisaSlots } from './vite';

const SOURCE = `import { Slot, SlotOption, SlotSection } from '@iluisa/strata/kit';
// <Slot id="in.comment">Not a slot</Slot>
export function Page({ plans }) {
  return (<>
    <Slot id="hero.title" as="h1" maxLength={60}>
      Ship it
      today
    </Slot>
    <Slot id="hero.lede">{'It’s live: https://example.dev'}</Slot>
    <Slot id="home-b.hero.title" kind="rich" default={"Build the app.\\\\\\nThe rest comes with it."}>Build the app.<br />The rest comes with it.</Slot>
    <Slot id="cta.main" kind="link" href="/start">Start</Slot>
    <Slot id="hero.img" kind="image" src="/a.webp" alt="A moon" />
    <Slot id="home.layout" kind="choice">
      <SlotOption name="a"><Slot id="nested.one">Inner</Slot></SlotOption>
      <SlotOption name="b" data-nosnippet="">B</SlotOption>
    </Slot>
    <Slot id="banner.show" kind="visible" default={false}>Banner</Slot>
    <Slot id="pricing.plans" kind="order" as="ul" sections={['personal', 'team']}>
      {plans.map((p) => <SlotSection key={p} name={p} as="li">{p}</SlotSection>)}
    </Slot>
    <h2 data-iluisa-slot="close.heading" className="x">What are you building?</h2>
  </>);
}
`;

describe('scanSource', () => {
  const { slots, problems } = scanSource(SOURCE, 'src/Page.tsx');
  const byId = Object.fromEntries(slots.map((s) => [s.id, s]));

  it('finds every declaration with its line, and none in comments', () => {
    expect(problems).toEqual([]);
    expect(Object.keys(byId).sort()).toEqual([
      'banner.show', 'close.heading', 'cta.main', 'hero.img', 'hero.lede', 'hero.title', 'home-b.hero.title', 'home.layout', 'nested.one', 'pricing.plans',
    ]);
    expect(byId['hero.title'].source).toEqual({ file: 'src/Page.tsx', line: 5 });
    expect(byId['close.heading'].source.line).toBe(21);
  });

  it('reads each kind’s default as the page renders it', () => {
    expect(byId['hero.title']).toMatchObject({ kind: 'text', default: 'Ship it today', maxLength: 60 });
    expect(byId['hero.lede'].default).toBe('It’s live: https://example.dev');
    expect(byId['home-b.hero.title']).toMatchObject({ kind: 'rich', default: 'Build the app.\\\nThe rest comes with it.' });
    expect(byId['cta.main'].default).toEqual({ label: 'Start', href: '/start' });
    expect(byId['hero.img'].default).toEqual({ src: '/a.webp', alt: 'A moon' });
    expect(byId['home.layout']).toMatchObject({ kind: 'choice', default: 'a', options: ['a', 'b'] });
    expect(byId['banner.show'].default).toBe(false);
    expect(byId['pricing.plans']).toMatchObject({ kind: 'order', sections: ['personal', 'team'], default: ['personal', 'team'] });
    expect(byId['close.heading']).toMatchObject({ kind: 'text', default: 'What are you building?' });
  });

  it('names what it cannot read', () => {
    const bad = scanSource([
      '<Slot id={name}>x</Slot>',
      '<Slot id="Bad_ID">x</Slot>',
      '<Slot id="t.x">Hello {name}</Slot>',
      '<Slot id="c.x" kind="choice"><SlotOption name={n}>x</SlotOption></Slot>',
      '<Slot id="r.x" kind="rich">x</Slot>',
      '<Slot id="i.x" kind="image" src="/a.png" />',
    ].join('\n'), 'f.tsx');
    expect(bad.slots).toEqual([]);
    expect(bad.problems.map((p) => p.line)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('buildManifest', () => {
  it('sorts by ID and refuses a duplicate', () => {
    const a = scanSource('<Slot id="b.x">B</Slot>\n<Slot id="a.x">A</Slot>', 'a.tsx').slots;
    const b = scanSource('\n\n<Slot id="a.x">Again</Slot>', 'b.tsx').slots;
    const { manifest, problems } = buildManifest([a, b]);
    expect(manifest.version).toBe(1);
    expect(manifest.slots.map((s) => s.id)).toEqual(['a.x', 'b.x']);
    expect(problems).toEqual([{ file: 'b.tsx', line: 3, message: 'Slot "a.x" is declared twice: here and at a.tsx:2. Slot IDs are unique per app.' }]);
  });
});

describe('the Vite plugin', () => {
  async function build(files: Record<string, string>) {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'slots-')));
    try {
      for (const [name, text] of Object.entries(files)) {
        mkdirSync(join(dir, name, '..'), { recursive: true });
        writeFileSync(join(dir, name), text);
      }
      const { build: viteBuild } = await import('vite');
      await viteBuild({ root: dir, logLevel: 'silent', configFile: false, plugins: [iluisaSlots() as never], build: { outDir: 'dist', minify: false }, esbuild: { jsx: 'transform', jsxFactory: 'h' } });
      return { manifest: JSON.parse(readFileSync(join(dir, 'dist/.iluisa/slots.json'), 'utf8')), html: readFileSync(join(dir, 'dist/index.html'), 'utf8') };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  const html = '<!doctype html><html><body><p data-iluisa-slot="static.note">Plain</p><script type="module" src="/main.jsx"></script></body></html>';
  const Slot = 'const h = () => null; const Slot = null;\n';

  it('writes /.iluisa/slots.json with file and line, and leaves the page as it was', async () => {
    const out = await build({ 'index.html': html, 'main.jsx': `${Slot}export const v = <Slot id="hero.title">Ship it</Slot>;\n` });
    expect(out.manifest).toEqual({
      version: 1,
      slots: [
        { id: 'hero.title', kind: 'text', default: 'Ship it', source: { file: 'main.jsx', line: 2 } },
        { id: 'static.note', kind: 'text', default: 'Plain', source: { file: 'index.html', line: 1 } },
      ],
    });
    expect(out.html).toContain('<p data-iluisa-slot="static.note">Plain</p>');
  }, 60_000);

  it('fails the build on a duplicate ID', async () => {
    await expect(build({
      'index.html': html,
      'main.jsx': `import './other.jsx';\n${Slot}export const v = <Slot id="hero.title">A</Slot>;\n`,
      'other.jsx': `${Slot}export const w = <Slot id="hero.title">B</Slot>;\n`,
    })).rejects.toThrow(/Slot "hero.title" is declared twice/);
  }, 60_000);
});
