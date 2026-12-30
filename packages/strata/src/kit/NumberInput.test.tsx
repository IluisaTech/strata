// @vitest-environment jsdom
/**
 * NumberInput: an APG spinbutton that reads the reader's notation, commits on
 * Enter or blur, and never moves on the mouse wheel.
 */
import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NumberParser } from '@internationalized/number';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NumberInput, formatDuration, parseBytes, parseDuration, snapValue, type NumberInputProps } from './NumberInput';
import { Field } from './Field';
import { doc, keyboard } from './NumberInput.docs';
import { axeCheck } from './testing';

afterEach(cleanup);

const en = new NumberParser('en-US', { maximumFractionDigits: 20 });
const p = (s: string) => en.parse(s);

describe('helpers', () => {
  it('writes and reads durations', () => {
    expect(formatDuration(5400)).toBe('1h 30m');
    expect(formatDuration(604800)).toBe('7d');
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(0)).toBe('0s');
    expect(parseDuration('90m', p)).toBe(5400);
    expect(parseDuration('1h 30m', p)).toBe(5400);
    expect(parseDuration('1.5h', p)).toBe(5400);
    expect(parseDuration('2d 4h', p)).toBe(187200);
    expect(parseDuration('2 days', p)).toBe(172800);
    expect(parseDuration('120', p)).toBe(120);
    expect(Number.isNaN(parseDuration('soon', p))).toBe(true);
    expect(Number.isNaN(parseDuration('5x', p))).toBe(true);
  });
  it('reads sizes in powers of 1000 and 1024', () => {
    expect(parseBytes('512Mi', p)).toBe(512 * 1024 ** 2);
    expect(parseBytes('2 GB', p)).toBe(2e9);
    expect(parseBytes('1.5GiB', p)).toBe(1.5 * 1024 ** 3);
    expect(parseBytes('4096', p)).toBe(4096);
    expect(Number.isNaN(parseBytes('3 parsecs', p))).toBe(true);
  });
  it('snaps onto the step from min and clamps', () => {
    expect(snapValue(7, { min: 1, max: 20, step: 2 })).toBe(7);
    expect(snapValue(8, { min: 1, max: 20, step: 2 })).toBe(9);
    expect(snapValue(25, { min: 1, max: 20 })).toBe(20);
    expect(snapValue(0.30000000000000004, { step: 0.1 })).toBe(0.3);
  });
});

function Controlled(props: Partial<NumberInputProps> & { start?: number | null; spy?: (v: number | null) => void }) {
  const { start = 3, spy, ...rest } = props;
  const [v, setV] = useState<number | null>(start);
  return <NumberInput aria-label="Replicas" value={v} onChange={(n) => { spy?.(n); setV(n); }} {...rest} />;
}

describe('NumberInput', () => {
  it('is a named spinbutton with its value, range and words', async () => {
    const { container } = render(<Controlled min={1} max={20} unit="cores" />);
    const sb = screen.getByRole('spinbutton', { name: 'Replicas' });
    expect(sb.getAttribute('aria-valuenow')).toBe('3');
    expect(sb.getAttribute('aria-valuemin')).toBe('1');
    expect(sb.getAttribute('aria-valuemax')).toBe('20');
    expect(sb.getAttribute('aria-valuetext')).toBe('3 cores');
    expect(screen.getByRole('button', { name: 'Decrease' }).getAttribute('tabindex')).toBe('-1');
    expect(await axeCheck(container)).toEqual([]);
  });
  it('commits typing on Enter and on blur, and snaps by default', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled min={1} max={20} spy={spy} />);
    const sb = screen.getByRole('spinbutton');
    await user.clear(sb);
    expect(spy).not.toHaveBeenCalled(); // clearing to type 12 does not commit
    await user.type(sb, '12{Enter}');
    expect(spy).toHaveBeenLastCalledWith(12);
    await user.clear(sb);
    await user.type(sb, '99');
    await user.tab();
    expect(spy).toHaveBeenLastCalledWith(20);
    expect((sb as HTMLInputElement).value).toBe('20');
  });
  it('validate keeps an out-of-range value and says what is wrong', async () => {
    const user = userEvent.setup();
    render(<Controlled min={60} max={604800} unit="duration" commit="validate" start={3600} />);
    const sb = screen.getByRole('spinbutton');
    await user.clear(sb);
    await user.type(sb, '8d{Enter}');
    expect(sb.getAttribute('aria-invalid')).toBe('true');
    const msg = document.getElementById(sb.getAttribute('aria-describedby')!.split(' ').pop()!)!;
    expect(msg.textContent).toBe('At most 7d');
  });
  it('keeps text that is not a number, marks it, and commits nothing', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled spy={spy} />);
    const sb = screen.getByRole('spinbutton');
    await user.clear(sb);
    await user.type(sb, 'lots');
    await user.tab();
    expect(spy).not.toHaveBeenCalled();
    expect((sb as HTMLInputElement).value).toBe('lots');
    expect(sb.getAttribute('aria-invalid')).toBe('true');
  });
  it('empty commits null', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled spy={spy} />);
    const sb = screen.getByRole('spinbutton');
    await user.clear(sb);
    await user.tab();
    expect(spy).toHaveBeenLastCalledWith(null);
    expect(sb.getAttribute('aria-valuetext')).toBe('Empty');
  });
  it('writes durations, sizes, percentages and money in words for assistive technology', () => {
    render(<>
      <NumberInput aria-label="TTL" value={5400} onChange={() => {}} unit="duration" />
      <NumberInput aria-label="Size" value={1.5 * 1024 ** 3} onChange={() => {}} unit="bytes" />
      <NumberInput aria-label="Share" value={50} onChange={() => {}} unit="percent" locale="en-US" />
      <NumberInput aria-label="Cap" value={1250} onChange={() => {}} currency="USD" locale="en-US" />
    </>);
    const sb = (name: string) => screen.getByRole('spinbutton', { name });
    expect((sb('TTL') as HTMLInputElement).value).toBe('1h 30m');
    expect(sb('TTL').getAttribute('aria-valuetext')).toBe('1 hour 30 minutes');
    expect((sb('Size') as HTMLInputElement).value).toBe('1.5 GiB');
    expect(sb('Size').getAttribute('aria-valuetext')).toBe('1.5 gibibytes');
    expect((sb('Share') as HTMLInputElement).value).toBe('50%');
    expect((sb('Cap') as HTMLInputElement).value).toBe('$1,250.00');
  });
  it('reads the locale\'s separators', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled spy={spy} locale="de-DE" step={0.01} />);
    const sb = screen.getByRole('spinbutton');
    await user.clear(sb);
    await user.type(sb, '1.234,5{Enter}');
    expect(spy).toHaveBeenLastCalledWith(1234.5);
    expect((sb as HTMLInputElement).value).toBe('1.234,5');
  });
  it('refuses a value past 2^53', async () => {
    const user = userEvent.setup();
    const spy = vi.fn();
    render(<Controlled spy={spy} />);
    const sb = screen.getByRole('spinbutton');
    await user.clear(sb);
    await user.type(sb, '99999999999999999999{Enter}');
    expect(spy).not.toHaveBeenCalled();
    expect(sb.getAttribute('aria-invalid')).toBe('true');
  });
  it('the − and + buttons step and stop at the ends', async () => {
    const user = userEvent.setup();
    render(<Controlled min={1} max={4} start={3} />);
    await user.click(screen.getByRole('button', { name: 'Increase' }));
    expect(screen.getByRole('spinbutton').getAttribute('aria-valuenow')).toBe('4');
    expect((screen.getByRole('button', { name: 'Increase' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('posts its canonical value and comes back on a form reset', async () => {
    const user = userEvent.setup();
    const { container } = render(<form><Controlled name="ttl" unit="duration" start={3600} /><button type="reset">Reset</button></form>);
    const hidden = container.querySelector('input[type="hidden"]') as HTMLInputElement;
    expect(hidden.name).toBe('ttl');
    expect(hidden.value).toBe('3600');
    screen.getByRole('spinbutton').focus();
    await user.keyboard('{ArrowUp}');
    expect(hidden.value).toBe('3601');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(hidden.value).toBe('3600');
  });
  it('takes its label from a Field', () => {
    render(<Field label="Retries"><NumberInput value={2} onChange={() => {}} /></Field>);
    expect(screen.getByRole('spinbutton', { name: 'Retries' })).toBeTruthy();
  });
  it('is invalid when its Field has an error', () => {
    render(<Field label="Retries" error="Too many retries"><NumberInput value={2} onChange={() => {}} /></Field>);
    expect(screen.getByRole('spinbutton', { name: 'Retries' }).getAttribute('aria-invalid')).toBe('true');
  });
  it('ignores keys while an input method composes', () => {
    const spy = vi.fn();
    render(<Controlled spy={spy} />);
    fireEvent.keyDown(screen.getByRole('spinbutton'), { key: 'ArrowUp', isComposing: true });
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('keyboard contract (NumberInput.docs keyboard)', () => {
  const KEY: Record<string, string> = { up: '{ArrowUp}', down: '{ArrowDown}', pageup: '{PageUp}', pagedown: '{PageDown}', home: '{Home}', end: '{End}', enter: '{Enter}' };
  it('walks every key in the map', async () => {
    const user = userEvent.setup();
    render(<Controlled min={0} max={100} step={2} start={10} />);
    const sb = screen.getByRole('spinbutton');
    sb.focus();
    const now = () => Number(sb.getAttribute('aria-valuenow'));
    const expected: Record<string, (before: number) => number> = {
      up: (b) => b + 2, down: (b) => b - 2, pageup: (b) => b + 20, pagedown: (b) => b - 20, home: () => 0, end: () => 100, enter: (b) => b,
    };
    for (const { keys } of keyboard) {
      expect(KEY[keys], `no key for ${keys}`).toBeTruthy();
      const before = now();
      await user.keyboard(KEY[keys]);
      expect(now(), keys).toBe(expected[keys](before));
    }
  });
});

describe('planted regressions', () => {
  /** The checks: the value is read in words; the wheel never changes it. */
  const hasValueText = (el: Element) => (el.getAttribute('aria-valuetext') ?? '').length > 0;
  const wheelMoves = (el: Element) => {
    const before = el.getAttribute('aria-valuenow');
    fireEvent.wheel(el, { deltaY: -100 });
    return el.getAttribute('aria-valuenow') !== before;
  };

  it('a spinbutton that loses aria-valuetext is caught', () => {
    render(<Controlled />);
    const sb = screen.getByRole('spinbutton');
    expect(hasValueText(sb)).toBe(true);
    sb.removeAttribute('aria-valuetext');
    expect(hasValueText(sb)).toBe(false);
  });
  it('a wheel that changes the value is caught', () => {
    const { container } = render(<Controlled />);
    const sb = screen.getByRole('spinbutton');
    expect(wheelMoves(sb)).toBe(false);
    // Plant: a wheel handler that steps.
    sb.addEventListener('wheel', () => fireEvent.keyDown(sb, { key: 'ArrowUp' }));
    expect(wheelMoves(sb)).toBe(true);
    expect(container).toBeTruthy();
  });
});

describe('NumberInput docs', () => {
  it('covers the export', () => { expect(doc.components).toEqual(['NumberInput']); });
});
