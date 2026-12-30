/**
 * A blocked button swaps each `disabled:` class for its `aria-disabled:` twin
 * at runtime. Tailwind only generates a class it finds spelled whole in the
 * kit, so every `disabled:` class in Button.tsx has its twin written in the
 * `ARIA_DISABLED` table, and every menu width has its `min-w-*` in Popover.tsx.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const code = (f: string) => readFileSync(join(__dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('runtime class rewrites are spelled in code', () => {
  it('every disabled: class in Button.tsx has its aria-disabled: twin in the table', () => {
    const src = code('Button.tsx');
    const used = [...new Set(src.match(/(?<![\w-])disabled:[\w/[\].:-]+/g) ?? [])];
    expect(used.length).toBeGreaterThan(5);
    for (const c of used) expect(src, c).toContain(`'${c}': 'aria-${c}'`);
  });

  it('every w-* a menu takes by default has its min-w-* twin in Popover.tsx', () => {
    const src = code('Popover.tsx') + code('Menu.tsx');
    for (const n of new Set([...src.matchAll(/panelClassName = 'w-(\d+)'/g)].map((m) => m[1]))) expect(code('Popover.tsx'), n).toContain(`'min-w-${n}'`);
  });
});
