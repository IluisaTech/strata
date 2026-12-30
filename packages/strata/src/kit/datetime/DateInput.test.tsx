// @vitest-environment jsdom
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Field, useFieldIds } from '../Field';
import { axeCheck } from '../testing';
import { DateInput } from './DateInput';
import { parseIsoDate, toIsoDate } from './iso';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-16T12:00:00'));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const parts = () => screen.getAllByRole('spinbutton');
const texts = () => parts().map((p) => p.textContent);
const focusFirst = async () => act(async () => parts()[0].focus());
const hidden = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;

describe('ISO strings at the boundary', () => {
  it('round-trips real days and refuses everything else', () => {
    for (const iso of ['2026-12-31', '2024-02-29', '1999-01-01', '0999-06-30']) expect(toIsoDate(parseIsoDate(iso))).toBe(iso);
    for (const bad of ['', '2026-02-30', '2025-02-29', '12/31/2026', '2026-1-1', '2026-12-31T00:00:00Z', ' 2026-12-31']) expect(parseIsoDate(bad)).toBeNull();
    expect(toIsoDate(null)).toBe('');
  });
});

describe('DateInput', () => {
  it('shows an uncontrolled default and reports a typed date as ISO', async () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Due" defaultValue="2026-12-31" onChange={onChange} />);
    expect(texts()).toEqual(['12', '31', '2026']);
    await focusFirst();
    await userEvent.keyboard('01');
    expect(onChange).toHaveBeenLastCalledWith('2026-01-31');
  });

  it('is controlled by value and never reports a partial date', async () => {
    const seen: string[] = [];
    function Host() {
      const [v, setV] = useState('2026-12-31');
      return <><DateInput aria-label="Due" value={v} onChange={(iso) => { seen.push(iso); setV(iso); }} /><output>{v || 'none'}</output></>;
    }
    render(<Host />);
    await act(async () => parts()[2].focus());
    // Year being retyped: "2", "20", "202" are not dates; the caller hears '' once, then the whole year.
    await userEvent.keyboard('{Backspace}{Backspace}{Backspace}{Backspace}');
    expect(texts()).toEqual(['12', '31', 'yyyy']);
    expect(document.querySelector('output')!.textContent).toBe('none');
    await userEvent.keyboard('2027');
    expect(texts()).toEqual(['12', '31', '2027']);
    expect(seen).toEqual(['', '2027-12-31']);
  });

  it('a controlled value from outside replaces what is shown', () => {
    const { rerender } = render(<DateInput aria-label="Due" value="2026-12-31" />);
    rerender(<DateInput aria-label="Due" value="2027-03-04" />);
    expect(texts()).toEqual(['3', '4', '2027']);
    rerender(<DateInput aria-label="Due" value="" />);
    expect(texts()).toEqual(['mm', 'dd', 'yyyy']);
  });

  it('keeps a date before minValue, marks it invalid and names the bound', async () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Due" minValue="2027-01-01" onChange={onChange} />);
    await focusFirst();
    await userEvent.keyboard('12312026');
    expect(onChange).toHaveBeenLastCalledWith('2026-12-31');
    expect(texts()).toEqual(['12', '31', '2026']);
    expect(screen.getByRole('alert').textContent).toBe('Pick a date on or after Jan 1, 2027');
    expect(parts()[0].getAttribute('aria-invalid')).toBe('true');
    expect(parts()[0].getAttribute('aria-describedby')).toContain(screen.getByRole('alert').id);
  });

  it('names the upper bound', async () => {
    render(<DateInput aria-label="Due" maxValue="2026-06-30" defaultValue="2026-07-01" />);
    expect(screen.getByRole('alert').textContent).toBe('Pick a date on or before Jun 30, 2026');
  });

  it('refuses an unavailable date with its reason', () => {
    render(<DateInput aria-label="Due" defaultValue="2026-12-25" isDateUnavailable={(iso) => iso.endsWith('-12-25')} />);
    expect(screen.getByRole('alert').textContent).toBe('Dec 25, 2026 is not available; pick another date');
  });

  it('a partial date says so once focus leaves, not while typing', async () => {
    render(<><DateInput aria-label="Due" /><button type="button">After</button></>);
    await focusFirst();
    await userEvent.keyboard('12');
    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'After' }));
    expect(screen.getByRole('alert').textContent).toBe('Enter a whole date');
  });

  it('takes the Field label, help, error and required', async () => {
    const { rerender } = render(<Field label="Expires" help="When the key stops working" required><DateInput name="exp" /></Field>);
    const group = screen.getByRole('group', { name: 'Expires' });
    expect(group).toBeTruthy();
    const help = screen.getByText('When the key stops working');
    expect(parts()[0].getAttribute('aria-describedby')).toContain(help.id);
    expect(hidden('exp').required).toBe(true);
    // A press on the label focuses the first part.
    await userEvent.click(screen.getByText('Expires'));
    expect(document.activeElement).toBe(parts()[0]);
    rerender(<Field label="Expires" error="Pick a date after the start" required><DateInput name="exp" /></Field>);
    const err = screen.getByText('Pick a date after the start');
    expect(parts()[0].getAttribute('aria-describedby')).toContain(err.id);
  });

  it('a Field error marks the parts invalid and stands in for the field\'s own sentence', () => {
    let exposes = false;
    function Probe() { exposes = 'invalid' in (useFieldIds() ?? {}); return null; }
    render(<Field label="Due" error="Pick a later date"><Probe /><DateInput defaultValue="2026-12-31" maxValue="2026-06-30" /></Field>);
    expect(document.body.textContent).toContain('Pick a later date');
    // One sentence under the field once `useFieldIds().invalid` lands (requested of the kit-core lane); both until then.
    expect(document.body.textContent?.includes('Pick a date on or before')).toBe(!exposes);
    expect(parts()[0].getAttribute('aria-invalid')).toBe('true');
  });

  it('a Field error alone marks the parts invalid once useFieldIds carries it', () => {
    let exposes = false;
    function Probe() { exposes = 'invalid' in (useFieldIds() ?? {}); return null; }
    render(<Field label="Due" error="Pick a later date"><Probe /><DateInput defaultValue="2026-12-31" /></Field>);
    expect(parts()[0].getAttribute('aria-invalid')).toBe(exposes ? 'true' : null);
  });

  it('submits the ISO date under its name, and a refused submit says why', async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(<form aria-label="Key" onSubmit={onSubmit}><Field label="Expires" required><DateInput name="exp" /></Field><button type="submit">Save</button></form>);
    const form = screen.getByRole('form', { name: 'Key' }) as HTMLFormElement;
    expect(form.checkValidity()).toBe(false);
    expect(hidden('exp').validationMessage).toBe('Enter a date');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe('Enter a date');
    await focusFirst();
    await userEvent.keyboard('12312026');
    expect(form.checkValidity()).toBe(true);
    expect(new FormData(form).get('exp')).toBe('2026-12-31');
  });

  it('form.reset() puts the first value back and clears the refused state', async () => {
    render(<form aria-label="Key"><DateInput aria-label="Due" name="due" defaultValue="2026-12-31" required /></form>);
    await act(async () => parts()[1].focus());
    await userEvent.keyboard('15');
    expect(hidden('due').value).toBe('2026-12-15');
    act(() => { (screen.getByRole('form') as HTMLFormElement).reset(); });
    expect(texts()).toEqual(['12', '31', '2026']);
    expect(hidden('due').value).toBe('2026-12-31');
  });

  it('a 24-hour locale pads the hour: en-GB midnight shows 00:00', () => {
    render(<DateInput aria-label="Starts" locale="en-GB" granularity="minute" timeZone="UTC" defaultValue="2026-12-31T00:00:00Z" />);
    const hour = document.querySelector('[data-segment="hour"]')!;
    expect(hour.textContent).toBe('00');
  });
  it('follows the locale order (en-GB is day, month, year)', () => {
    render(<DateInput aria-label="Due" locale="en-GB" defaultValue="2026-12-31" />);
    expect(parts().map((p) => p.getAttribute('aria-label')?.split(',')[0])).toEqual(['day', 'month', 'year']);
    expect(texts()).toEqual(['31', '12', '2026']);
  });

  it('the calendar opens on the value, honours firstDayOfWeek, and a pick commits and closes', async () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Due" defaultValue="2026-12-31" firstDayOfWeek="mon" onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Choose date' }));
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-12-31');
    const firstRow = document.querySelector('.s-cal-grid tbody tr')!;
    // Week starts Monday: 1 December 2026 is a Tuesday, so the row starts with one blank.
    expect(Array.from(firstRow.querySelectorAll('td')).map((td) => td.textContent)).toEqual(['', '1', '2', '3', '4', '5', '6']);
    await userEvent.click(screen.getByText('15'));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-15');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(texts()).toEqual(['12', '15', '2026']);
  });

  it('calendar={false} is a bare typed field; disabled and read only cannot change', async () => {
    const { rerender } = render(<DateInput aria-label="Due" calendar={false} />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<DateInput aria-label="Due" disabled defaultValue="2026-12-31" />);
    expect((screen.getByRole('button', { name: 'Choose date' }) as HTMLButtonElement).disabled).toBe(true);
    expect(parts()[0].getAttribute('aria-disabled')).toBe('true');
    cleanup();
    const onChange = vi.fn();
    render(<DateInput aria-label="Due" readOnly defaultValue="2026-12-31" onChange={onChange} />);
    await focusFirst();
    await userEvent.keyboard('{ArrowUp}05');
    expect(onChange).not.toHaveBeenCalled();
    expect(texts()).toEqual(['12', '31', '2026']);
  });

  it('calls onBlur when focus leaves the field and its popover, not when it moves into the popover', async () => {
    const onBlur = vi.fn();
    render(<><DateInput aria-label="Due" onBlur={onBlur} /><button type="button">After</button></>);
    await focusFirst();
    fireEvent.keyDown(parts()[0], { key: 'ArrowDown', altKey: true });
    expect(await screen.findByRole('dialog', { name: 'Choose date' })).toBeTruthy();
    expect(onBlur).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'After' }));
    expect(onBlur).toHaveBeenCalledTimes(1);
  });

  describe('axe', () => {
    it.each([
      ['empty in a Field', <Field key="a" label="Due" help="The day it is due"><DateInput /></Field>],
      ['filled', <Field key="b" label="Due"><DateInput defaultValue="2026-12-31" /></Field>],
      ['invalid', <Field key="c" label="Due"><DateInput defaultValue="2026-12-31" maxValue="2026-06-30" /></Field>],
      ['Field error', <Field key="d" label="Due" error="Pick a later date"><DateInput defaultValue="2026-12-31" /></Field>],
      ['disabled', <Field key="e" label="Due"><DateInput disabled defaultValue="2026-12-31" /></Field>],
      ['read only', <Field key="f" label="Due"><DateInput readOnly defaultValue="2026-12-31" /></Field>],
      ['aria-label only', <DateInput key="g" aria-label="Due" />],
    ])('%s', async (_n, ui) => {
      const { container } = render(<main>{ui}</main>);
      expect(await axeCheck(container)).toEqual([]);
    });

    it('open calendar', async () => {
      render(<main><Field label="Due"><DateInput defaultValue="2026-12-31" /></Field></main>);
      await userEvent.click(screen.getByRole('button', { name: 'Choose date' }));
      expect(await axeCheck(document.body)).toEqual([]);
    });
  });
});
