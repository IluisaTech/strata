// @vitest-environment jsdom
/** DateRangeInput: a from–to period of ISO dates, typed or picked, with presets that say why they are off. */
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { Field } from '../Field';
import { DateRangeInput, type DateRange } from './DateRangeInput';
import { rangeRules, resolvePreset, spanDays, toInterval, PAST_PRESETS } from './rangeRules';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-16T12:00:00Z'));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const parts = () => screen.getAllByRole('spinbutton');
const shown = () => parts().map((p) => p.textContent).join('|');
const hidden = (name = 'period') => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
async function typeInto(text: string) {
  await act(async () => parts()[0].focus());
  await userEvent.keyboard(text);
}
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const openPanel = () => userEvent.click(screen.getByRole('button', { name: 'Choose dates' }));

describe('DateRangeInput', () => {
  it('two labelled sides; typing the start moves on to the end; the form gets an ISO interval', async () => {
    const onChange = vi.fn();
    render(<Field label="Period"><DateRangeInput onChange={onChange} name="period" /></Field>);
    const groups = screen.getAllByRole('group');
    expect(groups.map((g) => g.getAttribute('aria-labelledby') && document.getElementById(g.getAttribute('aria-labelledby')!.split(' ').pop()!)?.textContent)).toEqual(expect.arrayContaining(['start', 'end']));
    await typeInto('12012026');
    await flush();
    expect(document.activeElement).toBe(parts()[3]);
    await userEvent.keyboard('12312026');
    expect(onChange).toHaveBeenLastCalledWith({ start: '2026-12-01', end: '2026-12-31' });
    expect(hidden().value).toBe('2026-12-01/2026-12-31');
  });

  it('end before start says so now, and the form refuses it', async () => {
    render(<form><Field label="Period"><DateRangeInput name="period" defaultValue={{ start: '2026-12-10', end: '2026-12-01' }} /></Field></form>);
    expect(screen.getByRole('alert').textContent).toBe('End is before start');
    expect(hidden().validationMessage).toBe('End is before start');
  });

  it('an open end is "start/.." and its label says optional', () => {
    render(<Field label="Period"><DateRangeInput name="period" allowOpenEnd defaultValue={{ start: '2026-12-10', end: '' }} /></Field>);
    expect(hidden().value).toBe('2026-12-10/..');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.body.textContent).toContain('end (optional)');
  });

  it('required: "Enter a start date" on submit', () => {
    render(<form><Field label="Period" required><DateRangeInput name="period" /></Field></form>);
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.invalid(hidden());
    expect(screen.getByRole('alert').textContent).toBe('Enter a start date');
  });

  it('maxSpan: a long period says the limit; a preset that is too long is off with its reason', async () => {
    render(<Field label="Period"><DateRangeInput presets="past" maxSpan={{ days: 31 }} defaultValue={{ start: '2026-10-01', end: '2026-12-01' }} /></Field>);
    expect(screen.getByRole('alert').textContent).toBe('Pick at most 31 days');
    await openPanel();
    const ytd = screen.getByRole('option', { name: /Year to date/ });
    expect(ytd.getAttribute('aria-disabled')).toBe('true');
    expect(ytd.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(ytd.getAttribute('aria-describedby')!)!.textContent).toBe('Longer than 31 days');
    await userEvent.click(ytd);
    expect(screen.getByRole('listbox', { name: 'Presets' })).toBeTruthy();
  });

  it('presets: focus starts on the list, the current one is selected, Enter commits and closes', async () => {
    const onChange = vi.fn();
    render(<Field label="Period"><DateRangeInput presets="past" defaultValue={{ start: '2026-12-10', end: '2026-12-16' }} onChange={onChange} /></Field>);
    await openPanel();
    const list = screen.getByRole('listbox', { name: 'Presets' });
    expect(document.activeElement).toBe(list);
    expect(within(list).getByRole('option', { name: /Last 7 days/ }).getAttribute('aria-selected')).toBe('true');
    expect(within(list).getByRole('option', { name: /^Today/ }).getAttribute('aria-selected')).toBe('false');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({ start: '2026-11-17', end: '2026-12-16' });
    expect(screen.queryByRole('listbox', { name: 'Presets' })).toBeNull();
  });

  it('two picks on the calendar commit; the first pick alone does not and moves focus on a day (React Aria)', async () => {
    const onChange = vi.fn();
    render(<Field label="Period"><DateRangeInput onChange={onChange} /></Field>);
    await openPanel();
    expect(screen.getAllByRole('grid')).toHaveLength(2);
    expect(document.activeElement?.textContent).toBe('16');
    await userEvent.keyboard('{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    expect(document.activeElement?.getAttribute('data-date')).toBe('2026-12-17');
    expect(document.activeElement?.getAttribute('data-pending')).toBe('true');
    expect(document.activeElement?.closest('td')?.getAttribute('aria-selected')).toBeNull();
    await userEvent.keyboard('{ArrowLeft}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({ start: '2026-12-16', end: '2026-12-16' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Choose dates' }));
  });

  it('is controlled and follows the value', () => {
    function Host() {
      const [v, setV] = useState<DateRange>({ start: '2026-12-01', end: '2026-12-31' });
      return <><Field label="Period"><DateRangeInput value={v} onChange={setV} /></Field><button type="button" onClick={() => setV({ start: '2027-01-01', end: '2027-01-31' })}>Next</button></>;
    }
    render(<Host />);
    expect(shown()).toBe('12|1|2026|12|31|2026');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(shown()).toBe('1|1|2027|1|31|2027');
  });

  describe('axe', () => {
    it.each([
      ['empty', {}],
      ['filled', { defaultValue: { start: '2026-12-01', end: '2026-12-31' } }],
      ['invalid', { defaultValue: { start: '2026-12-10', end: '2026-12-01' } }],
      ['open end', { allowOpenEnd: true }],
      ['disabled', { disabled: true }],
    ])('%s', async (_n, props) => {
      const { container } = render(<main><Field label="Period"><DateRangeInput {...props} /></Field></main>);
      expect(await axeCheck(container)).toEqual([]);
    });
    it('open with presets', async () => {
      render(<main><Field label="Period"><DateRangeInput presets="past" maxSpan={{ days: 31 }} /></Field></main>);
      await openPanel();
      expect(await axeCheck(document.body)).toEqual([]);
    });
  });
});

describe('range helpers', () => {
  const base = { startPartial: false, endPartial: false, required: false, allowOpenEnd: false, format: (d: string) => d };
  it('rangeRules in order', () => {
    expect(rangeRules({ start: '2026-12-10', end: '2026-12-01', ...base }).message).toBe('End is before start');
    expect(rangeRules({ start: '2026-01-01', end: '2026-12-31', maxSpanDays: 366, ...base }).message).toBe('');
    expect(rangeRules({ start: '2026-01-01', end: '2027-01-02', maxSpanDays: 366, ...base }).message).toBe('Pick at most 366 days');
  });
  it('spanDays counts both ends, across DST', () => {
    expect(spanDays('2026-12-16', '2026-12-16')).toBe(1);
    expect(spanDays('2026-03-28', '2026-03-30')).toBe(3);
  });
  it('toInterval: zone midnights with an exclusive end, across a clock change', () => {
    expect(toInterval({ start: '2026-10-01', end: '2026-10-31' }, 'Europe/Madrid')).toEqual({ start: '2026-10-01T00:00:00+02:00[Europe/Madrid]', end: '2026-11-01T00:00:00+01:00[Europe/Madrid]' });
  });
  it('presets resolve from a given today', () => {
    const r = (label: string) => resolvePreset(PAST_PRESETS.find((p) => p.label === label)!, '2026-12-16');
    expect(r('Last 7 days')).toEqual({ start: '2026-12-10', end: '2026-12-16' });
    expect(r('Last month')).toEqual({ start: '2026-11-01', end: '2026-11-30' });
    expect(r('This quarter')).toEqual({ start: '2026-10-01', end: '2026-12-16' });
  });
});
