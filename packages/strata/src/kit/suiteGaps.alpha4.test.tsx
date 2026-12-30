// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { Menu, type MenuEntry } from './Menu';
import { Button } from './Button';
import { formatDateRange, formatHour, formatLongDay, formatMonthYear, formatWeekday, NO_DATE } from './dates';
import { Section } from './Section';
import { Radio, RadioGroup } from './Field';
import { IdLink } from './Meta';

afterEach(cleanup);

const css = readFileSync(resolve(__dirname, '..', '..', 'css', 'strata.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function Labels({ keepOpen }: { keepOpen: boolean }) {
  const [on, setOn] = useState<string[]>([]);
  const flip = (l: string) => setOn((v) => (v.includes(l) ? v.filter((x) => x !== l) : [...v, l]));
  const items: MenuEntry[] = ['Bug', 'Design', 'Infra'].map((l) => ({ label: l, checked: on.includes(l), box: true, keepOpen, onSelect: () => flip(l) }));
  return <><Menu label="Labels" items={items} /><output data-testid="on">{on.join(',')}</output></>;
}

describe('Menu keepOpen (L3-1)', () => {
  it('toggles several checked rows in one visit and keeps focus on the row', async () => {
    const user = userEvent.setup();
    render(<Labels keepOpen />);
    await user.click(screen.getByRole('button', { name: 'Labels' }));
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Bug' }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'Infra' }));
    expect(screen.getByRole('menu')).toBeTruthy();
    expect(screen.getByTestId('on').textContent).toBe('Bug,Infra');
    expect(screen.getByRole('menuitemcheckbox', { name: 'Bug' }).getAttribute('aria-checked')).toBe('true');
    // The keyboard too: Space on the focused row toggles it and the menu stays.
    screen.getByRole('menuitemcheckbox', { name: 'Bug' }).focus();
    await user.keyboard(' ');
    expect(screen.getByTestId('on').textContent).toBe('Infra');
    expect(screen.getByRole('menu')).toBeTruthy();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
  });
  it('without it, a pick closes the menu as before', async () => {
    const user = userEvent.setup();
    render(<Labels keepOpen={false} />);
    await user.click(screen.getByRole('button', { name: 'Labels' }));
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Design' }));
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    expect(screen.getByTestId('on').textContent).toBe('Design');
  });
});

describe('Button reasonAs="tooltip" (L3-5)', () => {
  it('draws no sentence beside the button and says the reason on focus', async () => {
    const user = userEvent.setup();
    const { container } = render(<Button variant="primary" disabled disabledReason="Pick at least one task" reasonAs="tooltip">Move</Button>);
    expect(container.querySelector('[data-button-reason]')).toBeNull();
    await user.tab();
    const button = screen.getByRole('button', { name: 'Move' });
    expect(document.activeElement).toBe(button);
    const tip = await screen.findByRole('tooltip');
    expect(tip.textContent).toBe('Pick at least one task');
    expect(button.getAttribute('aria-describedby')?.split(' ')).toContain(tip.id);
    await user.click(button);
    expect(button.getAttribute('aria-disabled')).toBe('true');
  });
  it('the default still draws the reason as text', () => {
    const { container } = render(<Button variant="primary" disabled disabledReason="Pick at least one task">Move</Button>);
    expect(container.querySelector('[data-button-reason]')?.textContent).toBe('Pick at least one task');
  });
});

describe('Button variant="bare" (L2-4)', () => {
  it('has no size, shape, weight or fill of its own, and still clicks and blocks', async () => {
    const user = userEvent.setup();
    let n = 0;
    render(<><Button variant="bare" onClick={() => { n += 1; }}>9:00 Stand-up</Button><Button variant="bare" disabled disabledReason="Past" reasonAs="tooltip">8:00</Button></>);
    const b = screen.getByRole('button', { name: '9:00 Stand-up' });
    const cls = b.className.split(/\s+/);
    expect(cls).toContain('s-button-bare');
    for (const c of ['s-button-md', 's-button-pill', 's-button-medium', 's-button-secondary', 's-button-center']) expect(cls).not.toContain(c);
    await user.click(b);
    expect(n).toBe(1);
    expect(screen.getByRole('button', { name: '8:00' }).getAttribute('aria-disabled')).toBe('true');
    expect(css).toMatch(/\.s-button-bare \{[^}]*padding: 0px;[^}]*background-color: transparent;[^}]*color: inherit;/);
    expect(css).toMatch(/\.s-button-bare:disabled, \.s-button-bare\[aria-disabled="true"\] \{ opacity: 0\.45; \}/);
  });
});

describe('calendar date shapes (L2-3)', () => {
  const day = '2026-11-30T15:00:00Z';
  it('writes a weekday, a month and year, a long day and an hour', () => {
    expect(formatWeekday(day, { timeZone: 'UTC' })).toBe('Mon');
    expect(formatWeekday(day, { timeZone: 'UTC', long: true })).toBe('Monday');
    expect(formatMonthYear(day, { timeZone: 'UTC' })).toBe('November 2026');
    const now = Date.parse('2026-06-01T00:00:00Z');
    expect(formatLongDay(day, { timeZone: 'UTC', now })).toBe('Monday, November 30');
    expect(formatLongDay('2027-11-30', { now })).toBe('Tuesday, November 30, 2027');
    expect(formatHour(day, { timeZone: 'UTC' })).toBe('3 PM');
    for (const f of [formatWeekday, formatMonthYear, formatLongDay, formatHour]) expect(f(null)).toBe(NO_DATE);
  });
  it('writes a range with what the ends share said once', () => {
    // ICU puts thin spaces around the dash; read them as spaces.
    const sp = (t: string) => t.replace(/\s/g, ' ');
    expect(sp(formatDateRange('2026-11-30', '2026-12-04'))).toBe('Nov 30 – Dec 4, 2026');
    expect(sp(formatDateRange('2026-12-04', '2026-11-30'))).toBe('Nov 30 – Dec 4, 2026');
    expect(formatDateRange('2026-11-30T09:00:00Z', '2026-11-30T10:30:00Z', { time: true, timeZone: 'UTC' })).toMatch(/^Nov 30, 2026, 09:00\s*–\s*10:30$/);
    expect(formatDateRange('2026-11-30', null)).toBe('Nov 30, 2026');
    expect(formatDateRange(undefined, 'nope')).toBe(NO_DATE);
  });
});

describe('Section flush and errorSize', () => {
  it('flush puts the controls on the heading row with no space under it', () => {
    const { container } = render(<Section title="Files changed" flush actions={<Button size="sm">Split</Button>}><p>diff</p></Section>);
    const header = container.querySelector('[data-section-header]')!;
    expect(header.hasAttribute('data-flush')).toBe(true);
    expect(header.className.split(/\s+/).some((c) => c.startsWith('mb-'))).toBe(false);
    expect((header.firstElementChild as HTMLElement).className.split(/\s+/)).toContain('items-center');
    const plain = render(<Section title="Other"><p>x</p></Section>).container.querySelector('[data-section-header]')!;
    expect(plain.className.split(/\s+/)).toContain('mb-block');
  });
  it('errorSize="small" draws the failure at the small size', () => {
    const { container } = render(<Section title="Secret scanning" state="error" error={new Error('The read failed.')} errorSize="small"><p>x</p></Section>);
    expect(container.querySelector('[data-state-message="error"]')!.className.split(/\s+/)).toContain('text-small');
    cleanup();
    const body = render(<Section title="Secret scanning" state="error" error={new Error('The read failed.')}><p>x</p></Section>).container;
    expect(body.querySelector('[data-state-message="error"]')!.className.split(/\s+/)).not.toContain('text-small');
  });
});

describe('RadioGroup', () => {
  function Recall() {
    const [v, setV] = useState('fast');
    return (
      <RadioGroup label="Recall mode" help="How far back a scan looks.">
        <Radio label="Fast" checked={v === 'fast'} onChange={() => setV('fast')} />
        <Radio label="Full history" checked={v === 'full'} onChange={() => setV('full')} />
      </RadioGroup>
    );
  }
  it('is a named group with a field-label legend, one radio name, and picks by click', async () => {
    const user = userEvent.setup();
    render(<Recall />);
    const group = screen.getByRole('group', { name: 'Recall mode' });
    const legend = group.querySelector('legend')!;
    expect(legend.className.split(/\s+/)).toEqual(expect.arrayContaining(['text-small', 'font-medium', 'text-ink']));
    expect(legend.className.split(/\s+/)).not.toContain('font-semibold');
    const radios = within(group).getAllByRole('radio') as HTMLInputElement[];
    expect(radios[0].name).toBeTruthy();
    expect(radios[1].name).toBe(radios[0].name);
    await user.click(screen.getByText('Full history'));
    expect(radios[1].checked).toBe(true);
    expect(radios[0].checked).toBe(false);
    expect(document.getElementById(group.getAttribute('aria-describedby')!)?.textContent).toBe('How far back a scan looks.');
  });
});

describe('IdLink', () => {
  it('links an identifier through the kit link, unstyled at rest and underlined on hover', () => {
    render(<p>Built from <IdLink to="/repo/commit/a1b2c3d4e5" title="a1b2c3d4e5">a1b2c3d</IdLink></p>);
    const a = screen.getByRole('link', { name: 'a1b2c3d' });
    expect(a.getAttribute('href')).toBe('/repo/commit/a1b2c3d4e5');
    expect(a.getAttribute('title')).toBe('a1b2c3d4e5');
    expect(a.className.split(/\s+/)).toContain('s-id-link');
    expect(css).toMatch(/a\.s-id-link \{[^}]*text-decoration-line: none;/);
    expect(css).toMatch(/a\.s-id-link:is\(:hover, :focus-visible\) \{[^}]*color: var\(--link\);[^}]*text-decoration-line: underline;/);
  });
});
