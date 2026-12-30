// @vitest-environment jsdom
/** `DateInput granularity="minute"`: the date-time picker, zoned at the API, with the clock changes said out loud. */
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { Field } from '../Field';
import { DateInput } from './DateInput';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-16T12:00:00Z'));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const MADRID = 'Europe/Madrid';
const parts = () => screen.getAllByRole('spinbutton');
const shown = () => parts().map((p) => p.textContent).join('|');
async function typeInto(text: string) {
  await act(async () => parts()[0].focus());
  await userEvent.keyboard(text);
}

describe('DateInput granularity="minute"', () => {
  it('has date, hour, minute and AM/PM segments, names the zone, and reports a zoned ISO string', async () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} onChange={onChange} name="at" />);
    expect(parts().map((p) => p.getAttribute('data-segment'))).toEqual(['month', 'day', 'year', 'hour', 'minute', 'dayPeriod']);
    await typeInto('110220260230p');
    expect(onChange).toHaveBeenLastCalledWith('2026-11-02T14:30:00+01:00[Europe/Madrid]');
    expect(document.querySelector('.s-date-zone')!.textContent).toContain('GMT+1');
    const group = screen.getByRole('group', { name: 'Starts' });
    const described = group.getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)?.textContent);
    expect(described).toContain('Time zone Europe/Madrid, GMT+1');
    expect(document.querySelector<HTMLInputElement>('input[name="at"]')!.value).toBe('2026-11-02T14:30:00+01:00[Europe/Madrid]');
  });

  it('shows a controlled zoned value in its zone, and reads an instant into the zone', () => {
    const { rerender } = render(<DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} value="2026-11-02T14:05:00+01:00[Europe/Madrid]" />);
    expect(shown()).toBe('11|2|2026|2|05|PM');
    rerender(<DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} value="2026-11-02T13:05:00Z" />);
    expect(shown()).toBe('11|2|2026|2|05|PM');
    rerender(<DateInput aria-label="Starts" granularity="minute" timeZone="America/New_York" value="2026-11-02T14:05:00+01:00[Europe/Madrid]" />);
    expect(shown()).toBe('11|2|2026|8|05|AM');
  });

  it('24-hour: no AM/PM segment; seconds with granularity="second"', async () => {
    const onChange = vi.fn();
    const { unmount } = render(<DateInput aria-label="Starts" granularity="minute" hourCycle={24} timeZone="UTC" onChange={onChange} />);
    expect(parts().map((p) => p.getAttribute('data-segment'))).toEqual(['month', 'day', 'year', 'hour', 'minute']);
    await typeInto('110220261430');
    expect(onChange).toHaveBeenLastCalledWith('2026-11-02T14:30:00+00:00[UTC]');
    unmount();
    render(<DateInput aria-label="Starts" granularity="second" hourCycle={24} timeZone="UTC" onChange={onChange} />);
    expect(parts().map((p) => p.getAttribute('data-segment'))).toContain('second');
  });

  it('a time in the spring-forward gap moves forward and says so; the field keeps what was typed until focus leaves', async () => {
    const onChange = vi.fn();
    render(<><DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} onChange={onChange} /><button type="button">After</button></>);
    await typeInto('032920260230a');
    expect(onChange).toHaveBeenLastCalledWith('2026-03-29T03:30:00+02:00[Europe/Madrid]');
    expect(screen.getByRole('status').textContent).toBe('2:30 AM does not exist on Mar 29, 2026 in Europe/Madrid; set to 3:30 AM.');
    expect(shown()).toBe('3|29|2026|2|30|AM');
    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'After' }));
    expect(shown()).toBe('3|29|2026|3|30|AM');
    expect(screen.getByRole('status').textContent).toMatch(/set to 3:30 AM/);
  });

  it('a controlled field in the gap: the caller holds the moved time, the field shows it once focus leaves', async () => {
    function Host() {
      const [v, setV] = useState('');
      return <><DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} value={v} onChange={setV} /><output>{v}</output><button type="button">After</button></>;
    }
    render(<Host />);
    await typeInto('032920260230a');
    expect(document.querySelector('output')!.textContent).toBe('2026-03-29T03:30:00+02:00[Europe/Madrid]');
    expect(shown()).toBe('3|29|2026|2|30|AM');
    await userEvent.click(screen.getByRole('button', { name: 'After' }));
    expect(shown()).toBe('3|29|2026|3|30|AM');
  });

  it('a time in the fall-back overlap is the first, and the field offers the second', async () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} onChange={onChange} />);
    await typeInto('102520260230a');
    expect(onChange).toHaveBeenLastCalledWith('2026-10-25T02:30:00+02:00[Europe/Madrid]');
    expect(screen.getByRole('status').textContent).toMatch(/^2:30 AM happens twice on Oct 25, 2026 in Europe\/Madrid\./);
    await userEvent.click(screen.getByRole('button', { name: 'Use the second (GMT+1)' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-10-25T02:30:00+01:00[Europe/Madrid]');
    expect(document.querySelector('.s-date-zone')!.textContent).toContain('GMT+1');
    await userEvent.click(screen.getByRole('button', { name: 'Use the first (GMT+2)' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-10-25T02:30:00+02:00[Europe/Madrid]');
  });

  it('a controlled value at the second of the overlap keeps it', () => {
    render(<DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} value="2026-10-25T02:30:00+01:00[Europe/Madrid]" />);
    expect(document.querySelector('.s-date-zone')!.textContent).toContain('GMT+1');
  });

  it('disambiguation="reject" refuses a gap with a sentence and submits nothing', async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(<form onSubmit={onSubmit}><DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} disambiguation="reject" name="at" /><button type="submit">Save</button></form>);
    await typeInto('032920260230a');
    expect(screen.getByRole('alert').textContent).toBe('2:30 AM does not exist on Mar 29, 2026 in Europe/Madrid; pick another time');
    expect(document.querySelector<HTMLInputElement>('input[name="at"]')!.value).toBe('');
    fireEvent.submit(document.querySelector('form')!);
    expect((document.querySelector<HTMLInputElement>('input[name="at"]')!).validationMessage).toMatch(/does not exist/);
  });

  it('min and max take zoned values or days, and say the bound with its time', async () => {
    const onChange = vi.fn();
    const { unmount } = render(<DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} minValue="2026-11-02T09:00:00+01:00[Europe/Madrid]" onChange={onChange} />);
    await typeInto('110220260830a');
    expect(screen.getByRole('alert').textContent).toBe('Pick a time on or after Nov 2, 2026, 9:00 AM');
    unmount();
    render(<DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} maxValue="2026-11-02" />);
    await typeInto('110220261130p');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('picking a day with no time fills the date and puts focus on the hour', async () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Choose date' }));
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(shown().split('|').slice(0, 3)).toEqual(['12', '17', '2026']);
    expect(document.activeElement?.getAttribute('data-segment')).toBe('hour');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('picking a day keeps a whole time', async () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Starts" granularity="minute" timeZone={MADRID} defaultValue="2026-12-01T14:05:00+01:00[Europe/Madrid]" onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Choose date' }));
    await userEvent.keyboard('{ArrowRight}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('2026-12-02T14:05:00+01:00[Europe/Madrid]');
  });

  it('a partial date-time is "Enter a whole date and time" once focus leaves', async () => {
    render(<><Field label="Starts"><DateInput granularity="minute" timeZone={MADRID} /></Field><button type="button">After</button></>);
    await typeInto('11022026');
    await userEvent.click(screen.getByRole('button', { name: 'After' }));
    expect(screen.getByRole('alert').textContent).toBe('Enter a whole date and time');
  });

  describe('axe', () => {
    it.each([
      ['empty', {}],
      ['filled', { defaultValue: '2026-11-02T14:05:00+01:00[Europe/Madrid]' }],
      ['overlap', { defaultValue: '2026-10-25T02:30:00+02:00[Europe/Madrid]' }],
      ['24-hour', { hourCycle: 24 as const }],
      ['disabled', { disabled: true }],
    ])('%s', async (_n, props) => {
      const { container } = render(<main><Field label="Starts"><DateInput granularity="minute" timeZone={MADRID} {...props} /></Field></main>);
      expect(await axeCheck(container)).toEqual([]);
    });
  });
});

describe('a value from outside at a repeated time', () => {
  afterEach(cleanup);
  it('says so from the start and offers the other one', async () => {
    const onChange = vi.fn();
    render(<DateInput aria-label="Starts" granularity="minute" timeZone="Europe/Madrid" defaultValue="2026-10-25T02:30:00+01:00[Europe/Madrid]" onChange={onChange} />);
    expect(screen.getByRole('status').textContent).toMatch(/happens twice/);
    await userEvent.click(screen.getByRole('button', { name: 'Use the first (GMT+2)' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-10-25T02:30:00+02:00[Europe/Madrid]');
  });
});
