// @vitest-environment jsdom
/**
 * LabelChip, ShortcutList, ActionRow and SettingRow. Behaviour through real user
 * events, axe on each, and the plain-CSS contract (every class has a rule, no
 * dead CSS, only kit tokens, no Tailwind class added to a consumer's build).
 * Each contract has a planted half that must fail.
 */
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { useState } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LabelChip, LabelChips, labelColor, LABEL_COLORS } from './LabelChip';
import { ShortcutList, filterShortcuts, type ShortcutGroup } from './ShortcutList';
import { ActionRow } from './ActionRow';
import { SettingRow, SettingRows } from './SettingRow';
import { KitProvider, KIT_DEFAULTS, type KitLinkProps } from './KitProvider';
import { HeadingLevel } from './Surfaces';
import { axeCheck } from './testing';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('LabelChip', () => {
  it('draws the name with a hidden dot, in one of nine colours', () => {
    render(<LabelChip name="Bug" color="red" />);
    const chip = screen.getByText('Bug').closest('.strata-label-chip') as HTMLElement;
    expect(chip.getAttribute('data-color')).toBe('red');
    expect(chip.querySelector('.strata-label-chip__dot')?.getAttribute('aria-hidden')).toBe('true');
    expect(LABEL_COLORS).toHaveLength(9);
  });
  it('reads a stored colour: grey is gray, unknown is gray', () => {
    expect(labelColor('grey')).toBe('gray');
    expect(labelColor('Blue')).toBe('blue');
    expect(labelColor('#ff0000')).toBe('gray');
    expect(labelColor(undefined)).toBe('gray');
  });
  it('every colour has a rule (planted: a tenth colour would not)', () => {
    const css = readFileSync(join(__dirname, 'LabelChip.css'), 'utf8');
    for (const c of LABEL_COLORS.filter((x) => x !== 'gray')) expect(css).toContain(`[data-color="${c}"]`);
    expect(css).not.toContain('[data-color="brown"]');
  });
  it('folds past max into "+N" that names the rest', async () => {
    const { container } = render(<LabelChips max={2} labels={[{ name: 'Bug', color: 'red' }, { name: 'Docs', color: 'blue' }, { name: 'Infra', color: 'teal' }, { name: 'Q4' }]} />);
    expect(container.querySelectorAll('.strata-label-chip')).toHaveLength(2);
    expect(screen.getByText('2 more: Infra, Q4')).toBeTruthy();
    expect(await axeCheck(container)).toEqual([]);
  });
  it('draws nothing for no labels', () => {
    const { container } = render(<LabelChips labels={[]} />);
    expect(container.innerHTML).toBe('');
  });
});

const GROUPS: ShortcutGroup[] = [
  { title: 'Board', shortcuts: [{ keys: 'c', label: 'New card' }, { keys: 'mod+k', label: 'Search' }] },
  { title: 'Card', shortcuts: [{ keys: 'e', label: 'Edit title' }, { keys: 'g a', label: 'Assign to me' }] },
];

describe('ShortcutList', () => {
  it('groups are named sections of description lists, with keys as words', async () => {
    const { container } = render(<ShortcutList groups={GROUPS} platform="mac" />);
    const board = screen.getByRole('region', { name: 'Board' });
    expect(within(board).getByRole('heading', { level: 3, name: 'Board' })).toBeTruthy();
    expect(board.querySelectorAll('dt')).toHaveLength(2);
    expect(board.querySelector('dd')?.textContent).toContain('C');
    expect(container.textContent).toContain('Command K');
    expect(await axeCheck(container)).toEqual([]);
  });
  it('filters as a person types in a search field, and says when nothing matches', async () => {
    function Sheet() {
      const [q, setQ] = useState('');
      return (<><label>Search shortcuts <input value={q} onChange={(e) => setQ(e.target.value)} /></label><ShortcutList groups={GROUPS} query={q} platform="other" /></>);
    }
    render(<Sheet />);
    await userEvent.type(screen.getByLabelText('Search shortcuts'), 'edit');
    expect(screen.queryByText('New card')).toBeNull();
    expect(screen.getByText('Edit title')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Board' })).toBeNull();
    await userEvent.clear(screen.getByLabelText('Search shortcuts'));
    await userEvent.type(screen.getByLabelText('Search shortcuts'), 'zzz');
    expect(screen.getByRole('status').textContent).toBe('No shortcut matches "zzz".');
  });
  it('matches the keys as read too ("control k")', () => {
    expect(filterShortcuts(GROUPS, 'control k', 'other').flatMap((g) => g.shortcuts.map((s) => s.label))).toEqual(['Search']);
  });
  it('sits one level below a numeric frame', () => {
    render(<HeadingLevel value={3}><ShortcutList groups={GROUPS} /></HeadingLevel>);
    expect(screen.getByRole('heading', { name: 'Board' }).tagName).toBe('H4');
  });
});

function RouterLink({ to, children, ...rest }: KitLinkProps) {
  return <a href={`#router${to}`} {...rest}>{children}</a>;
}

describe('ActionRow', () => {
  it('the target and the action are separate; an action never opens the row', async () => {
    const open = vi.fn();
    const unpin = vi.fn();
    const { container } = render(
      <ActionRow onOpen={open} openLabel="Open message from Lee Wong" actions={[{ label: 'Unpin', icon: <svg aria-hidden />, onAction: unpin }]}>
        <strong>Lee Wong</strong> The release is out.
      </ActionRow>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Unpin' }));
    expect(unpin).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText('The release is out.', { exact: false }));
    expect(open).toHaveBeenCalledTimes(1);
    // Planted half: the action is not inside the target.
    const target = screen.getByRole('button', { name: 'Open message from Lee Wong' });
    expect(target.contains(screen.getByRole('button', { name: 'Unpin' }))).toBe(false);
    expect(await axeCheck(container)).toEqual([]);
  });
  it('Tab walks the target, then each action', async () => {
    render(
      <ActionRow onOpen={() => {}} actions={[{ label: 'Open in new tab', onAction: () => {} }, { label: 'Remove from saved', tone: 'danger', onAction: () => {} }]}>
        Design review notes
      </ActionRow>,
    );
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe('Design review notes');
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open in new tab' }));
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove from saved' }));
  });
  it('href goes through the kit router link, and selected sets aria-current', async () => {
    const { container } = render(
      <KitProvider value={{ ...KIT_DEFAULTS, Link: RouterLink }}>
        <ActionRow href="/app/docs/42" selected actions={[{ label: 'Remove', onAction: () => {} }]}>Roadmap</ActionRow>
      </KitProvider>,
    );
    const link = screen.getByRole('link', { name: 'Roadmap' });
    expect(link.getAttribute('href')).toBe('#router/app/docs/42');
    expect(link.getAttribute('aria-current')).toBe('true');
    expect(await axeCheck(container)).toEqual([]);
  });
});

describe('SettingRow', () => {
  it('names the control by the label and describes it by help and Now', async () => {
    function Row() {
      const [v, setV] = useState('inherit');
      return (
        <SettingRows variant="boxed">
          <SettingRow label="Release-age wait" help="Hold updates this long after release." now="72 hours" source="from the organization">
            {(a11y) => (
              <select {...a11y} value={v} onChange={(e) => setV(e.target.value)}>
                <option value="inherit">Inherit</option>
                <option value="set">Set</option>
              </select>
            )}
          </SettingRow>
          <SettingRow label="Group updates" now="Off">
            <button type="button">On</button><button type="button">Off</button>
          </SettingRow>
        </SettingRows>
      );
    }
    const { container } = render(<Row />);
    const select = screen.getByRole('combobox', { name: 'Release-age wait' });
    const described = (select.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent).join(' | ');
    expect(described).toBe('Hold updates this long after release. | Now: 72 hours · from the organization');
    await userEvent.selectOptions(select, 'set');
    expect((select as HTMLSelectElement).value).toBe('set');
    // Clicking the label focuses the control.
    await userEvent.click(screen.getByText('Release-age wait'));
    expect(document.activeElement).toBe(select);
    expect(screen.getByRole('group', { name: 'Group updates' })).toBeTruthy();
    expect(container.querySelectorAll('[data-variant="boxed"].strata-setting-row')).toHaveLength(2);
    expect(await axeCheck(container)).toEqual([]);
  });
  it('a row outside SettingRows is flush unless told', () => {
    const { container } = render(<SettingRow label="Mode">{() => <input aria-label="x" />}</SettingRow>);
    expect(container.querySelector('.strata-setting-row')?.getAttribute('data-variant')).toBe('flush');
  });
});

// ---------------------------------------------------------------------------
// The plain-CSS contract (as Kbd.plainCss.test.ts holds its batch to it).

const ROOT = join(__dirname, '..', '..');
const KIT = join(ROOT, 'src', 'kit');
const require = createRequire(import.meta.url);
const NAMES = ['LabelChip', 'ShortcutList', 'ActionRow', 'SettingRow'];
const read = (f: string) => readFileSync(join(KIT, f), 'utf8');
const classesIn = (text: string) => new Set(text.match(/strata-[a-z0-9]+(?:-[a-z0-9]+)*(?:__[a-z0-9-]+)?/g) ?? []);

describe('the four are plain CSS', () => {
  it('every strata-* class in the markup has a rule, and every rule has markup', () => {
    for (const n of NAMES) {
      const css = classesIn(read(`${n}.css`));
      const tsx = new Set([...classesIn(read(`${n}.tsx`))].filter((c) => !c.startsWith('strata-preview')));
      expect([...tsx].filter((c) => !css.has(c)).map((c) => `${n}.tsx: ${c}`)).toEqual([]);
      expect([...css].filter((c) => !tsx.has(c) && !c.startsWith('strata-label-hue')).map((c) => `${n}.css: ${c}`)).toEqual([]);
    }
  });
  it('the CSS reads only kit tokens and no Tailwind directives', () => {
    const kitCss = readFileSync(join(ROOT, 'css', 'strata.css'), 'utf8');
    const defined = new Set([...kitCss.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    const bad: string[] = [];
    for (const n of NAMES) {
      const css = read(`${n}.css`);
      for (const [, v] of css.matchAll(/var\((--[a-z0-9-]+)/g)) if (!v.startsWith('--strata-') && !defined.has(v)) bad.push(`${n}.css: ${v}`);
      if (/@apply|@tailwind|@layer/.test(css)) bad.push(`${n}.css: a Tailwind directive`);
    }
    expect(bad).toEqual([]);
  });

  async function selectors(content: { raw: string; extension: string }[]): Promise<Set<string>> {
    const postcss = require('postcss');
    const tailwind = require('tailwindcss');
    const preset = require(join(ROOT, 'tailwind', 'preset.cjs'));
    const out = await postcss([tailwind({ presets: [preset], content, corePlugins: { preflight: false } })])
      .process('@tailwind components; @tailwind utilities;', { from: undefined });
    const found = new Set<string>();
    out.root.walkRules((r: { selector: string }) => { found.add(r.selector); });
    return found;
  }
  const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
  const restOfKit = () => walk(KIT)
    .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|\.d\.ts$/.test(f) && !NAMES.some((n) => f.endsWith(`/${n}.tsx`) || f.endsWith(`/${n}.docs.ts`)))
    .map((f) => ({ raw: readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), extension: 'tsx' }));
  async function added(extra: string[] = []): Promise<string[]> {
    const base = await selectors(restOfKit());
    const ours = await selectors([...NAMES.flatMap((n) => [`${n}.tsx`, `${n}.docs.ts`]).map((f) => ({ raw: read(f), extension: 'tsx' })), ...extra.map((raw) => ({ raw, extension: 'tsx' }))]);
    return [...ours].filter((s) => !base.has(s));
  }
  it('the sources (comments included) add no Tailwind class to a consumer\'s build; planted: a utility in a comment is caught', async () => {
    expect(await added()).toEqual([]);
    const planted = ['row', 'span', 'full'].join('-');
    expect((await added([`/** Draw it with \`${planted}\`. */`])).length).toBeGreaterThan(0);
  }, 120_000);
});
