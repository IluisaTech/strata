// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { Calendar } from './Calendar';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-16T12:00:00'));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const day = (iso: string) => document.querySelector<HTMLElement>(`[data-date="${iso}"]`)!;

describe('Calendar', () => {
  it('names itself with the month, shows one month and marks today', () => {
    render(<Calendar aria-label="Due" />);
    expect(screen.getByRole('application', { name: 'Due, December 2026' })).toBeTruthy();
    expect(screen.getByRole('grid')).toBeTruthy();
    expect(document.querySelectorAll('.s-cal-day')).toHaveLength(31);
    expect(day('2026-12-16').getAttribute('aria-current')).toBe('date');
    expect(day('2026-12-16').hasAttribute('data-today')).toBe(true);
    expect(day('2026-12-16').getAttribute('aria-label')).toMatch(/Today/);
  });

  it('marks the selected day and reports a pick as ISO (uncontrolled)', async () => {
    const onChange = vi.fn();
    render(<Calendar aria-label="Due" defaultValue="2026-12-03" onChange={onChange} />);
    expect(day('2026-12-03').closest('td')!.getAttribute('aria-selected')).toBe('true');
    expect(day('2026-12-03').hasAttribute('data-selected')).toBe(true);
    await userEvent.click(day('2026-12-20'));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-20');
    expect(day('2026-12-20').hasAttribute('data-selected')).toBe(true);
  });

  it('is controlled by value', async () => {
    function Host() {
      const [v, setV] = useState('2026-12-03');
      return <><Calendar aria-label="Due" value={v} onChange={setV} /><output>{v}</output></>;
    }
    render(<Host />);
    await userEvent.click(day('2026-12-24'));
    expect(document.querySelector('output')!.textContent).toBe('2026-12-24');
    expect(day('2026-12-03').hasAttribute('data-selected')).toBe(false);
  });

  it('disables days outside min and max and stops the month buttons', async () => {
    const onChange = vi.fn();
    render(<Calendar aria-label="Due" minValue="2026-12-10" maxValue="2026-12-20" onChange={onChange} />);
    expect(day('2026-12-09').getAttribute('aria-disabled')).toBe('true');
    expect(day('2026-12-09').hasAttribute('data-disabled')).toBe(true);
    expect(day('2026-12-21').getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(day('2026-12-09'));
    expect(onChange).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: 'Previous' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('marks unavailable days, describes them and never picks them', async () => {
    const onChange = vi.fn();
    render(<Calendar aria-label="Due" isDateUnavailable={(iso) => iso === '2026-12-25'} onChange={onChange} />);
    const xmas = day('2026-12-25');
    expect(xmas.hasAttribute('data-unavailable')).toBe(true);
    expect(xmas.hasAttribute('data-disabled')).toBe(false);
    const describedBy = xmas.getAttribute('aria-describedby')!.split(' ');
    expect(describedBy.map((id) => document.getElementById(id)?.textContent)).toContain('Unavailable');
    await userEvent.click(xmas);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('moves months with the buttons and announces the month', async () => {
    render(<Calendar aria-label="Due" />);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('application', { name: 'Due, January 2027' })).toBeTruthy();
    expect(day('2027-01-01')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(document.querySelector('.s-cal-title')!.textContent).toBe('November 2026');
  });

  it('follows the locale and firstDayOfWeek', () => {
    const { rerender } = render(<Calendar aria-label="Due" locale="en-GB" />);
    const heads = () => Array.from(document.querySelectorAll('.s-cal-weekday')).map((th) => th.textContent);
    expect(heads()).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
    rerender(<Calendar aria-label="Due" locale="en-US" />);
    expect(heads()).toEqual(['S', 'M', 'T', 'W', 'T', 'F', 'S']);
    rerender(<Calendar aria-label="Due" locale="en-US" firstDayOfWeek="wed" />);
    expect(heads()[0]).toBe('W');
    rerender(<Calendar aria-label="Due" locale="de-DE" />);
    expect(document.querySelector('.s-cal-title')!.textContent).toBe('Dezember 2026');
  });

  it('read only browses but does not pick; disabled does neither', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<Calendar aria-label="Due" readOnly onChange={onChange} />);
    await userEvent.click(day('2026-12-20'));
    expect(onChange).not.toHaveBeenCalled();
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(false);
    rerender(<Calendar aria-label="Due" disabled onChange={onChange} />);
    expect((screen.getByRole('button', { name: 'Next' }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(day('2026-12-20'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('one Tab stop: the buttons, then the focused day', async () => {
    render(<><button type="button">Before</button><Calendar aria-label="Due" defaultValue="2026-12-03" /></>);
    await userEvent.click(screen.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Previous' }));
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }));
    await userEvent.tab();
    expect(document.activeElement).toBe(day('2026-12-03'));
    await userEvent.tab();
    expect(document.activeElement).toBe(document.body);
  });

  describe('axe', () => {
    it.each([
      ['default', {}],
      ['selected', { defaultValue: '2026-12-03' }],
      ['bounded', { minValue: '2026-12-10', maxValue: '2026-12-20' }],
      ['unavailable', { isDateUnavailable: (iso: string) => iso.endsWith('5') }],
      ['read only', { readOnly: true }],
      ['disabled', { disabled: true }],
    ])('%s', async (_n, props) => {
      const { container } = render(<main><Calendar aria-label="Due" {...props} /></main>);
      expect(await axeCheck(container)).toEqual([]);
    });
  });
});
