// @vitest-environment jsdom
/** TimeInput: a wall-clock time with no date or zone, `HH:mm[:ss]` at the API. */
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { Field } from '../Field';
import { TimeInput } from './TimeInput';
import { nextOccurrence, placeWallTime } from './iso';
import { CalendarDateTime } from '@internationalized/date';

afterEach(cleanup);
const parts = () => screen.getAllByRole('spinbutton');
const shown = () => parts().map((p) => p.textContent).join('|');
async function typeInto(text: string) {
  await act(async () => parts()[0].focus());
  await userEvent.keyboard(text);
}

describe('TimeInput', () => {
  it('types a 12-hour time and reports HH:mm', async () => {
    const onChange = vi.fn();
    render(<TimeInput aria-label="Opens" onChange={onChange} name="opens" />);
    expect(parts().map((p) => p.getAttribute('data-segment'))).toEqual(['hour', 'minute', 'dayPeriod']);
    await typeInto('0230p');
    expect(onChange).toHaveBeenLastCalledWith('14:30');
    expect(document.querySelector<HTMLInputElement>('input[name="opens"]')!.value).toBe('14:30');
  });

  it('24-hour with seconds reports HH:mm:ss', async () => {
    const onChange = vi.fn();
    render(<TimeInput aria-label="Opens" hourCycle={24} granularity="second" onChange={onChange} />);
    expect(parts().map((p) => p.getAttribute('data-segment'))).toEqual(['hour', 'minute', 'second']);
    await typeInto('143005');
    expect(onChange).toHaveBeenLastCalledWith('14:30:05');
  });

  it('a 24-hour clock pads the hour (en-GB midnight is 00:00); a 12-hour clock does not', () => {
    render(<TimeInput aria-label="Opens" locale="en-GB" value="00:00" onChange={() => {}} />);
    expect(shown()).toBe('00|00');
    cleanup();
    render(<TimeInput aria-label="Opens" locale="en-GB" value="09:05" onChange={() => {}} />);
    expect(shown()).toBe('09|05');
    cleanup();
    render(<TimeInput aria-label="Opens" hourCycle={24} value="07:30" onChange={() => {}} />);
    expect(shown()).toBe('07|30');
    cleanup();
    render(<TimeInput aria-label="Opens" locale="en-US" value="09:05" onChange={() => {}} />);
    expect(shown()).toBe('9|05|AM');
  });

  it('is controlled: shows the value, follows it, and arrows step it', async () => {
    function Host() {
      const [v, setV] = useState('09:05');
      return <><TimeInput aria-label="Opens" hourCycle={24} value={v} onChange={setV} /><output>{v}</output></>;
    }
    render(<Host />);
    expect(shown()).toBe('09|05');
    await act(async () => parts()[0].focus());
    await userEvent.keyboard('{ArrowUp}');
    expect(document.querySelector('output')!.textContent).toBe('10:05');
    expect(shown()).toBe('10|05');
    await userEvent.keyboard('{Backspace}{Backspace}');
    expect(document.querySelector('output')!.textContent).toBe('');
  });

  it('a partial time says "Enter a whole time" once focus leaves; required says "Enter a time" on submit', async () => {
    const { unmount } = render(<><Field label="Opens"><TimeInput /></Field><button type="button">After</button></>);
    await typeInto('02');
    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'After' }));
    expect(screen.getByRole('alert').textContent).toBe('Enter a whole time');
    unmount();
    render(<form onSubmit={(e) => e.preventDefault()}><Field label="Opens"><TimeInput required name="t" /></Field><button type="submit">Save</button></form>);
    fireEvent.submit(document.querySelector('form')!);
    fireEvent.invalid(document.querySelector('input[name="t"]')!);
    expect(screen.getByRole('alert').textContent).toBe('Enter a time');
  });

  it('min and max say the bound', async () => {
    render(<TimeInput aria-label="Opens" minValue="09:00" maxValue="17:00" hourCycle={24} />);
    await typeInto('0830');
    expect(screen.getByRole('alert').textContent).toMatch(/^Pick a time at or after 09:00/);
    await act(async () => parts()[0].focus());
    await userEvent.keyboard('1830');
    expect(screen.getByRole('alert').textContent).toMatch(/^Pick a time at or before 17:00/);
  });

  describe('axe', () => {
    it.each([
      ['empty', {}],
      ['filled', { defaultValue: '14:30' }],
      ['24-hour seconds', { hourCycle: 24 as const, granularity: 'second' as const, defaultValue: '14:30:05' }],
      ['disabled', { disabled: true }],
    ])('%s', async (_n, props) => {
      const { container } = render(<main><Field label="Opens"><TimeInput {...props} /></Field></main>);
      expect(await axeCheck(container)).toEqual([]);
    });
  });
});

describe('placeWallTime and nextOccurrence', () => {
  const wall = (h: number, m: number, d = 29, mo = 3) => new CalendarDateTime(2026, mo, d, h, m);
  it('the gap: compatible and later move forward, earlier moves back, reject refuses', () => {
    expect(placeWallTime(wall(2, 30), 'Europe/Madrid').value!.toString()).toBe('2026-03-29T03:30:00+02:00[Europe/Madrid]');
    expect(placeWallTime(wall(2, 30), 'Europe/Madrid', 'earlier').value!.toString()).toBe('2026-03-29T01:30:00+01:00[Europe/Madrid]');
    const r = placeWallTime(wall(2, 30), 'Europe/Madrid', 'reject');
    expect(r.value).toBeNull();
    expect(r.gap).toBe(true);
  });
  it('the overlap: both instants, compatible is the first', () => {
    const p = placeWallTime(wall(2, 30, 25, 10), 'Europe/Madrid');
    expect(p.value!.toString()).toBe('2026-10-25T02:30:00+02:00[Europe/Madrid]');
    expect(p.overlap!.later.toString()).toBe('2026-10-25T02:30:00+01:00[Europe/Madrid]');
    expect(placeWallTime(wall(12, 0, 25, 10), 'Europe/Madrid').overlap).toBeFalsy();
  });
  it('nextOccurrence: today if still ahead, else tomorrow; a gap day moves the time', () => {
    expect(nextOccurrence('14:00', 'Europe/Madrid', '2026-11-02T12:00:00Z')).toBe('2026-11-02T14:00:00+01:00[Europe/Madrid]');
    expect(nextOccurrence('09:00', 'Europe/Madrid', '2026-11-02T12:00:00Z')).toBe('2026-11-03T09:00:00+01:00[Europe/Madrid]');
    expect(nextOccurrence('02:30', 'Europe/Madrid', '2026-03-28T12:00:00Z')).toBe('2026-03-29T03:30:00+02:00[Europe/Madrid]');
  });
});
