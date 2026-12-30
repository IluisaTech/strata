/**
 * The generated LLM docs are current: `llms.txt`, `llms-full.txt`, every
 * card, `AGENTS.md`, the skill, and the site's static copy. Regenerate with
 * `node scripts/build-llms.mjs --write`.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..');

/** The generated agent files and the changelog: read by consumers, so they name no internal history or service. */
const SHIPPED = ['AGENTS.md', 'skills/strata-ui/SKILL.md', 'llms.txt', 'llms-full.txt', 'CHANGELOG.md', ...readdirSync(join(ROOT, 'llms/components')).map((n) => `llms/components/${n}`)];

describe('llms docs', () => {
  it('ship no internal words (provenance, the console\'s services, our domains, the eval)', async () => {
    const { INTERNAL, findLeak } = await import('../scripts/public-comments.mjs');
    const hits: string[] = [];
    for (const f of SHIPPED) {
      readFileSync(join(ROOT, f), 'utf8').split('\n').forEach((line, i) => {
        if (INTERNAL.test(line) || findLeak(line) !== null) hits.push(`${f}:${i + 1}: ${line.slice(0, 120)}`);
      });
    }
    expect(hits).toEqual([]);
  });
  it('AGENTS.md and the skill point at llms.txt and TASTE.md and use the ESM flat config', () => {
    for (const f of ['AGENTS.md', 'skills/strata-ui/SKILL.md']) {
      const text = readFileSync(join(ROOT, f), 'utf8');
      expect(text).toContain('llms.txt');
      expect(text).toContain('TASTE.md');
      expect(text).toContain("import { tasteConfig } from '@iluisa/strata/rails/eslint'");
      expect(text).not.toMatch(/require\(|eslint@\^?8|parser@\^?6/);
    }
    expect(readFileSync(join(ROOT, 'skills/strata-ui/SKILL.md'), 'utf8')).toMatch(/^---\nname: strata-ui\ndescription: .+\n---\n/);
  });
  it('are current (build-llms.mjs --check)', () => {
    const r = spawnSync(process.execPath, ['scripts/build-llms.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect(r.stderr + r.stdout).toContain('llms docs: current');
    expect(r.status).toBe(0);
  }, 30_000);
  it('the index links the taste rules and every core card that exists', () => {
    const idx = readFileSync(join(ROOT, 'llms.txt'), 'utf8');
    expect(idx).toMatch(/^# Strata\n\n> /);
    expect(idx).toContain('[Taste rules](TASTE.md)');
    for (const n of ['Button', 'DataTable', 'Dialog', 'Surface', 'StateMessage', 'SectionBand']) expect(idx).toMatch(new RegExp(`\\[${n}\\]\\(llms/components/`));
  });
  it('every card has an example from the site, or says it has none', () => {
    const full = readFileSync(join(ROOT, 'llms-full.txt'), 'utf8');
    const cards = full.split('\n---\n').filter((c) => c.includes('\nImport: `'));
    expect(cards.length).toBeGreaterThan(50);
    for (const c of cards) expect(c).toMatch(/## Example\n\n(The code the site runs on its .+ page \(`#\/[a-z0-9-]+`\)|No example on the site yet\.)/);
    // No card points at a file outside the package, and none leads with a demo's timing override.
    expect(full).not.toMatch(/site\/src\/examples\//);
    for (const c of cards) expect(c.split('## Example')[1] ?? '').not.toMatch(/\btiming:/);
  });
  it('teach the settings page, the product words and KitProvider in llms.txt, AGENTS.md and the skill', () => {
    const llms = readFileSync(join(ROOT, 'llms.txt'), 'utf8');
    for (const f of ['llms.txt', 'AGENTS.md', 'skills/strata-ui/SKILL.md']) {
      const text = readFileSync(join(ROOT, f), 'utf8');
      // A settings page: read width, sections a gap apart, field groups as FormSection.
      expect(text, f).toContain('<PageShell className="page-content-read space-y-section">');
      expect(text, f).toMatch(/A group of fields saved together is a `FormSection`/);
      // Product words: one names list for both places, codenames, banned words, both setups.
      expect(text, f).toContain("## Your product's words");
      expect(text, f).toMatch(/One list feeds both places: `KitConfig\.properNouns`.+`tasteConfig\(\{ properNouns \}\)`/);
      for (const w of ["'strata/no-codename'", "'strata/banned-words'", 'properNouns: PRODUCT_NAMES']) expect(text, f).toContain(w);
      // The disabled-reason names, as they stand.
      expect(text, f).toMatch(/`Button` and a `Toolbar` action take `disabledReason`; a `Menu` item takes `reason`/);
    }
    // KitProvider has its own paragraph in Get started that names its props itself, and sends no
    // one to another component's card for them (it once pointed at AsyncRegion's).
    const setup = llms.slice(llms.indexOf('## Get started'), llms.indexOf('## How to pick a component'));
    expect(setup).toMatch(/`KitProvider` is the one seam to your product\..+`value` and `children`.+`useKit\(\)`/s);
    expect(setup).not.toMatch(/KitProvider[^#]*\(llms\/components\/async-region\.md\)/);
  });
});
