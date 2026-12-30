// @vitest-environment jsdom
/**
 * The keyboard contract, generated from the docs' keyboard tables
 * (`keyboard.ts`, rendered by `Calendar.docs.ts` and `DateInput.docs.ts`).
 * Every row runs in four places: on its own, inside a modal `Dialog`, inside a
 * `<form>`, and (the grid rows) inside `DateInput`'s popover. Slice 2 adds the
 * date-time field, `TimeInput` and `DateRangeInput` (field, presets, grid);
 * `TimeRangePicker` adds its quick ranges and its From field.
 */
import { useState, type ReactNode } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../Dialog';
import { Field } from '../Field';
import { __resetDialogsForTests } from '../testing';
import { Calendar } from './Calendar';
import { DateInput } from './DateInput';
import { doc as calendarDoc, keyboard as calendarKeys } from './Calendar.docs';
import { doc as inputDoc, keyboard as inputKeys } from './DateInput.docs';
import { DateRangeInput } from './DateRangeInput';
import { TimeInput } from './TimeInput';
import { doc as rangeDoc, keyboard as rangeKeys } from './DateRangeInput.docs';
import { doc as timeDoc, keyboard as timeKeys } from './TimeInput.docs';
import { GRID_START } from './keyboard';
import { TimeRangePicker } from './TimeRangePicker';
import { doc as trpDoc, keyboard as trpKeys } from './TimeRangePicker.docs';

beforeEach(() => {
  // Only the clock is fake: "today" is the grid rows' start day.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(`${GRID_START}T12:00:00`));
});
afterEach(() => {
  cleanup();
  __resetDialogsForTests();
  vi.useRealTimers();
});

type Place = 'plain' | 'dialog' | 'form';
const PLACES: Place[] = ['plain', 'dialog', 'form'];

function Where({ place, children }: { place: Place; children: ReactNode }) {
  if (place === 'dialog') return <Dialog open title="Edit" onClose={() => {}}>{children}</Dialog>;
  if (place === 'form') return <form aria-label="Edit" onSubmit={(e) => e.preventDefault()}>{children}</form>;
  return <>{children}</>;
}

const focusedDay = () => (document.activeElement as HTMLElement | null)?.getAttribute('data-date') ?? null;
const dialogOpen = () => screen.queryByRole('dialog', { name: 'Edit' }) !== null;

describe('the docs carry the keyboard tables', () => {
  it('every row is in the docs a11y lines, so the table and the prose are one', () => {
    for (const r of calendarKeys) expect(calendarDoc.a11y.join('\n')).toContain(`Grid: ${r.keys}. ${r.does}`);
    for (const r of inputKeys.field) expect(inputDoc.a11y.join('\n')).toContain(`Field: ${r.keys}. ${r.does}`);
    for (const r of inputKeys.popover) expect(inputDoc.a11y.join('\n')).toContain(`Calendar popover: ${r.keys}. ${r.does}`);
    for (const r of inputKeys.datetime) expect(inputDoc.a11y.join('\n')).toContain(`Date and time: ${r.keys}. ${r.does}`);
    for (const r of timeKeys) expect(timeDoc.a11y.join('\n')).toContain(`Field: ${r.keys}. ${r.does}`);
    for (const r of rangeKeys.field) expect(rangeDoc.a11y.join('\n')).toContain(`Field: ${r.keys}. ${r.does}`);
    for (const r of rangeKeys.presets) expect(rangeDoc.a11y.join('\n')).toContain(`Presets: ${r.keys}. ${r.does}`);
    for (const r of rangeKeys.grid) expect(rangeDoc.a11y.join('\n')).toContain(`Grid: ${r.keys}. ${r.does}`);
    for (const r of trpKeys.quick) expect(trpDoc.a11y.join('\n')).toContain(`Quick ranges: ${r.keys}. ${r.does}`);
    for (const r of trpKeys.field) expect(trpDoc.a11y.join('\n')).toContain(`From and To: ${r.keys}. ${r.does}`);
  });
});

describe.each(PLACES)('Calendar grid keys (%s)', (place) => {
  it.each(calendarKeys.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const u = userEvent.setup();
    const onChange = vi.fn();
    render(<Where place={place}><Calendar aria-label="Due" onChange={onChange} autoFocus /></Where>);
    expect(focusedDay()).toBe(GRID_START);
    await u.keyboard(row.press);
    expect(focusedDay()).toBe(row.focus);
    // The focused day is the grid's only Tab stop.
    const stops = Array.from(document.querySelectorAll('.s-cal-day')).filter((d) => d.getAttribute('tabindex') === '0');
    expect(stops.map((d) => d.getAttribute('data-date'))).toEqual([row.focus]);
    if (row.picks) expect(onChange).toHaveBeenLastCalledWith(row.picks);
    else expect(onChange).not.toHaveBeenCalled();
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});

/** A DateInput whose popover is open with focus on the grid start day. */
async function openPopover(place: Place) {
  const u = userEvent.setup();
  const onChange = vi.fn();
  function Host() {
    const [v, setV] = useState('');
    return (
      <Where place={place}>
        <Field label="Due"><DateInput value={v} onChange={(iso) => { setV(iso); onChange(iso); }} name="due" /></Field>
      </Where>
    );
  }
  render(<Host />);
  await u.click(screen.getByRole('button', { name: 'Choose date' }));
  expect(focusedDay()).toBe(GRID_START);
  return { u, onChange };
}

describe.each(PLACES)('Calendar grid keys inside the DateInput popover (%s)', (place) => {
  it.each(calendarKeys.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const { u, onChange } = await openPopover(place);
    await u.keyboard(row.press);
    if (row.picks) {
      // A pick commits, closes and returns focus to the calendar button.
      expect(onChange).toHaveBeenLastCalledWith(row.picks);
      expect(screen.queryByRole('dialog', { name: 'Choose date' })).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Choose date' }));
    } else {
      expect(focusedDay()).toBe(row.focus);
      expect(onChange).not.toHaveBeenCalled();
    }
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});

describe.each(PLACES)('DateInput popover keys (%s)', (place) => {
  it.each(inputKeys.popover.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const { u } = await openPopover(place);
    await u.keyboard(row.press);
    expect(screen.queryByRole('dialog', { name: 'Choose date' })).toBeNull();
    if (row.lands === 'trigger') expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Choose date' }));
    // Escape closes the top layer only: the modal under it stays.
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});

describe.each(PLACES)('DateInput field keys (%s)', (place) => {
  it.each(inputKeys.field.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const u = userEvent.setup();
    const onChange = vi.fn();
    render(<Where place={place}><Field label="Due"><DateInput onChange={onChange} name="due" /></Field></Where>);
    const parts = screen.getAllByRole('spinbutton');
    await act(async () => parts[0].focus());
    const before = parts[0].textContent;
    await u.keyboard(row.press);
    if (row.value !== undefined) expect(onChange).toHaveBeenLastCalledWith(row.value);
    if (row.lands === 'next-segment') expect(document.activeElement).toBe(parts[1]);
    if (row.lands === 'previous-segment') expect(document.activeElement).toBe(parts[0]);
    if (row.lands === 'popover-day') {
      expect(screen.getByRole('dialog', { name: 'Choose date' })).toBeTruthy();
      expect(focusedDay()).toBe(GRID_START);
    }
    if (row.press === '{ArrowUp}') expect(parts[0].getAttribute('aria-valuenow')).toBe('12');
    if (row.press === '{ArrowDown}') expect(parts[0].getAttribute('aria-valuenow')).toBe('12');
    if (row.press === '{ArrowUp}' || row.press === '{ArrowDown}') expect(parts[0].textContent).not.toBe(before);
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});

const rights = (press: string) => (press.match(/\{ArrowRight\}/g) ?? []).length;

describe.each(PLACES)('DateInput date-and-time field keys (%s)', (place) => {
  it.each(inputKeys.datetime.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const u = userEvent.setup();
    const onChange = vi.fn();
    render(<Where place={place}><Field label="Starts"><DateInput granularity="minute" timeZone="Europe/Madrid" onChange={onChange} name="at" /></Field></Where>);
    const parts = screen.getAllByRole('spinbutton');
    await act(async () => parts[0].focus());
    await u.keyboard(row.press);
    if (row.value !== undefined) expect(onChange).toHaveBeenLastCalledWith(row.value);
    if (row.lands === 'next-segment') expect(document.activeElement).toBe(parts[rights(row.press)]);
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});

describe.each(PLACES)('TimeInput keys (%s)', (place) => {
  it.each(timeKeys.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const u = userEvent.setup();
    const onChange = vi.fn();
    render(<Where place={place}><Field label="Opens"><TimeInput onChange={onChange} name="t" /></Field></Where>);
    const parts = screen.getAllByRole('spinbutton');
    await act(async () => parts[0].focus());
    const before = parts[0].textContent;
    await u.keyboard(row.press);
    if (row.value !== undefined) expect(onChange).toHaveBeenLastCalledWith(row.value);
    if (row.lands === 'next-segment') expect(document.activeElement).toBe(parts[1]);
    if (row.lands === 'previous-segment') expect(document.activeElement).toBe(parts[0]);
    if (row.press === '{ArrowUp}' || row.press === '{ArrowDown}') expect(parts[0].textContent).not.toBe(before);
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});

/** An empty DateRangeInput whose committed period is read back from its hidden input. */
function renderRange(place: Place, props: { presets?: 'past' } = {}) {
  const onChange = vi.fn();
  render(<Where place={place}><Field label="Period"><DateRangeInput onChange={onChange} name="period" {...props} /></Field></Where>);
  const interval = () => document.querySelector<HTMLInputElement>('input[name="period"]')!.value;
  return { onChange, interval };
}
const presetList = () => screen.queryByRole('listbox', { name: 'Presets' });
const rangeTrigger = () => screen.getByRole('button', { name: 'Choose dates' });

describe.each(PLACES)('DateRangeInput field keys (%s)', (place) => {
  it.each(rangeKeys.field.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const u = userEvent.setup();
    const { interval } = renderRange(place, { presets: 'past' });
    const parts = screen.getAllByRole('spinbutton');
    await act(async () => parts[0].focus());
    await u.keyboard(row.press);
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    if (row.range !== undefined) expect(interval()).toBe(row.range);
    if (row.lands === 'end-side') expect(document.activeElement).toBe(parts[3]);
    if (row.lands === 'presets') expect(document.activeElement).toBe(presetList());
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});

describe.each(PLACES)('DateRangeInput preset keys (%s)', (place) => {
  it.each(rangeKeys.presets.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const u = userEvent.setup();
    const { interval } = renderRange(place, { presets: 'past' });
    await u.click(rangeTrigger());
    const list = presetList()!;
    expect(document.activeElement).toBe(list);
    await u.keyboard(row.press);
    if (row.active) expect(document.getElementById(list.getAttribute('aria-activedescendant')!)!.textContent).toMatch(new RegExp(`^${row.active}`));
    if (row.open) expect(screen.queryByRole('dialog', { name: 'Choose dates' })).not.toBeNull();
    if (row.range !== undefined) expect(interval()).toBe(row.range);
    if (row.lands === 'trigger') {
      expect(screen.queryByRole('dialog', { name: 'Choose dates' })).toBeNull();
      expect(document.activeElement).toBe(rangeTrigger());
    }
    if (row.lands === 'previous-month') expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Previous/);
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});

describe.each(PLACES)('DateRangeInput grid keys (%s)', (place) => {
  it.each(rangeKeys.grid.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const u = userEvent.setup();
    const { onChange, interval } = renderRange(place);
    await u.click(rangeTrigger());
    expect(focusedDay()).toBe(GRID_START);
    await u.keyboard(row.press);
    if (row.focus) expect(focusedDay()).toBe(row.focus);
    if (row.open) {
      expect(screen.queryByRole('dialog', { name: 'Choose dates' })).not.toBeNull();
      expect(onChange).not.toHaveBeenCalled();
    }
    if (row.range !== undefined) expect(interval()).toBe(row.range);
    if (row.lands === 'trigger') {
      expect(screen.queryByRole('dialog', { name: 'Choose dates' })).toBeNull();
      expect(document.activeElement).toBe(rangeTrigger());
    }
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});

/** A TimeRangePicker on Last 1 hour in UTC; `applied()` is the last range applied as `from/to`, `''` for none. */
function renderTrp(place: Place) {
  const onChange = vi.fn();
  function Host() {
    const [v, setV] = useState({ from: 'now-1h', to: 'now' });
    return <Where place={place}><TimeRangePicker value={v} onChange={(r) => { setV(r); onChange(r); }} zone="UTC" /></Where>;
  }
  render(<Host />);
  const applied = () => (onChange.mock.calls.length ? `${onChange.mock.lastCall![0].from}/${onChange.mock.lastCall![0].to}` : '');
  return { applied };
}
const trpTrigger = () => screen.getByRole('button', { description: 'Time range' });
const trpPanel = () => screen.queryByRole('dialog', { name: 'Time range' });

describe.each(PLACES)('TimeRangePicker quick-range keys (%s)', (place) => {
  it.each(trpKeys.quick.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const u = userEvent.setup();
    const { applied } = renderTrp(place);
    await u.click(trpTrigger());
    const filter = screen.getByRole('combobox', { name: 'Filter quick ranges' });
    expect(document.activeElement).toBe(filter);
    await u.keyboard(row.press);
    if (row.active) expect(document.getElementById(filter.getAttribute('aria-activedescendant')!)!.textContent).toBe(row.active);
    if (row.open) expect(trpPanel()).not.toBeNull();
    if (row.range !== undefined) expect(applied()).toBe(row.range);
    if (row.lands === 'trigger') {
      expect(trpPanel()).toBeNull();
      expect(document.activeElement).toBe(trpTrigger());
    }
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});

describe.each(PLACES)('TimeRangePicker From keys (%s)', (place) => {
  it.each(trpKeys.field.map((r) => [r.keys, r] as const))('%s', async (_k, row) => {
    const u = userEvent.setup();
    const { applied } = renderTrp(place);
    await u.click(trpTrigger());
    const from = screen.getByRole('textbox', { name: 'From' }) as HTMLInputElement;
    await act(async () => { from.focus(); from.select(); });
    await u.keyboard(row.press);
    if (row.open) expect(trpPanel()).not.toBeNull();
    if (row.range !== undefined) expect(applied()).toBe(row.range);
    if (row.lands === 'trigger') {
      expect(trpPanel()).toBeNull();
      expect(document.activeElement).toBe(trpTrigger());
    }
    if (place === 'dialog') expect(dialogOpen()).toBe(true);
  });
});
