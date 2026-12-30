// @vitest-environment jsdom
/**
 * `StatusBar` (a set counted by state, one bar plus a legend) and `Meter` (how
 * much of a limit is used).
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Meter, StatusBar } from './index';

afterEach(cleanup);

const SEGMENTS = [
  { state: 'up_to_date', count: 12, label: 'Up to date' },
  { state: 'upgrading', count: 1, label: 'Upgrading' },
  { state: 'waiting', count: 0, label: 'Waiting' },
  { state: 'blocked', count: 2, label: 'Blocked' },
  { state: 'failed', count: 0, label: 'Failed' },
  { state: 'pinned', count: 1, label: 'Pinned' },
];

function segments() {
  return [...document.querySelectorAll<HTMLElement>('[data-segment]')];
}

describe('StatusBar', () => {
  it('draws one proportional segment per non-zero state, in the order given', () => {
    render(<StatusBar label="Rollout of 16 products" segments={SEGMENTS} total={16} />);
    const segs = segments();
    expect(segs.map((s) => s.dataset.segment)).toEqual(['up_to_date', 'upgrading', 'blocked', 'pinned']);
    // Proportional: each segment grows by its count from a zero basis.
    expect(segs.map((s) => s.style.flexGrow)).toEqual(['12', '1', '2', '1']);
    expect(segs.every((s) => s.style.flexBasis === '0px' || s.style.flexBasis === '0')).toBe(true);
  });

  it('takes the tone from the state, as a StatusTag would — never a colour from the caller', () => {
    render(<StatusBar label="Rollout" segments={SEGMENTS} total={16} />);
    const byState = Object.fromEntries(segments().map((s) => [s.dataset.segment, s.className]));
    expect(byState.up_to_date).toContain('bg-success');
    // `upgrading` reads as `deploying`, a transition: violet.
    expect(byState.upgrading).toContain('bg-violet');
    expect(byState.blocked).toContain('bg-danger');
    expect(byState.pinned).toContain('bg-ink-faint');
  });

  it('names every segment in words, starting with the words on screen ("Blocked 2 of 16"), so colour never carries it alone', () => {
    render(<StatusBar label="Rollout of 16 products" segments={SEGMENTS} total={16} />);
    const bar = screen.getByRole('list', { name: 'Rollout of 16 products' });
    expect(within(bar).getByText('Blocked 2 of 16')).toBeTruthy();
    expect(within(bar).getByText('Up to date 12 of 16')).toBeTruthy();
    const legend = screen.getByRole('list', { name: 'Rollout of 16 products, by state' });
    expect(within(legend).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      // One register at every width, word then count.
      'Up to date 12', 'Upgrading 1', 'Blocked 2', 'Pinned 1',
    ]);
  });

  it('takes a short phone word per segment, still word first', () => {
    render(<StatusBar label="Running" segments={[{ state: 'warning', count: 2, label: 'Needs attention', short: 'attention' }]} total={2} />);
    const legend = screen.getByRole('list', { name: 'Running, by state' });
    const phone = within(legend).getByText('Attention');
    expect(phone.className).toContain('sm:hidden');
    expect(within(legend).getByText('Needs attention').className).toContain('max-sm:hidden');
    // The word's span comes before the count's in every layout.
    const li = within(legend).getByRole('listitem');
    expect(li.textContent).toBe('Needs attentionAttention 2');
  });

  it('shows zero-count states in the legend only when asked, and never in the bar', () => {
    render(<StatusBar label="Rollout" segments={SEGMENTS} total={16} showZero />);
    const legend = screen.getByRole('list', { name: 'Rollout, by state' });
    expect(within(legend).getByText('Waiting')).toBeTruthy();
    expect(within(legend).getByText('Failed')).toBeTruthy();
    expect(segments().map((s) => s.dataset.segment)).not.toContain('waiting');
  });

  it('draws the bar alone for a card', () => {
    render(<StatusBar label="Rollout" segments={SEGMENTS} legend={false} size="sm" />);
    expect(screen.queryByRole('list', { name: 'Rollout, by state' })).toBeNull();
    expect(screen.getByText('Blocked 2 of 16')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('chooses a segment from the legend (the keyboard target) or the bar, and again to clear', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<StatusBar label="Rollout" segments={SEGMENTS} total={16} onSelect={onSelect} />);
    const legend = screen.getByRole('list', { name: 'Rollout, by state' });
    await user.click(within(legend).getByRole('button', { name: 'Blocked 2 of 16' }));
    expect(onSelect).toHaveBeenLastCalledWith('blocked');

    rerender(<StatusBar label="Rollout" segments={SEGMENTS} total={16} onSelect={onSelect} selected="blocked" />);
    const pressed = within(legend).getByRole('button', { name: 'Blocked 2 of 16' });
    expect(pressed.getAttribute('aria-pressed')).toBe('true');
    // The other segments dim; the chosen one does not.
    const dimmed = segments().filter((s) => s.className.includes('opacity-[0.85]')).map((s) => s.dataset.segment);
    expect(dimmed).toEqual(['up_to_date', 'upgrading', 'pinned']);
    await user.click(pressed);
    expect(onSelect).toHaveBeenLastCalledWith(null);

    const bar = screen.getByRole('list', { name: 'Rollout' });
    const seg = within(bar).getByRole('button', { name: 'Upgrading 1 of 16' });
    expect(seg.getAttribute('tabindex')).toBe('-1');
    await user.click(seg);
    expect(onSelect).toHaveBeenLastCalledWith('upgrading');
  });

  it('says "none" rather than drawing an empty bar of nothing', () => {
    render(<StatusBar label="Rollout" segments={[{ state: 'up_to_date', count: 0 }]} />);
    expect(screen.getByRole('img', { name: 'Rollout: none' })).toBeTruthy();
  });
});

describe('Meter', () => {
  it('is a meter with its numbers and its words', () => {
    render(<Meter label="CPU" value={6.5} max={8} valueText="6.5 of 8 cores" />);
    const m = screen.getByRole('meter', { name: 'CPU' });
    expect(m.getAttribute('aria-valuenow')).toBe('6.5');
    expect(m.getAttribute('aria-valuemax')).toBe('8');
    expect(m.getAttribute('aria-valuetext')).toBe('6.5 of 8 cores');
    expect(screen.getByText('6.5 of 8 cores')).toBeTruthy();
    // 81%: past the warning line.
    expect((m.firstElementChild as HTMLElement).className).toContain('bg-warning');
  });

  it('reads neutral with room, danger at the limit', () => {
    render(<><Meter label="A" value={1} max={8} valueText="1 of 8" /><Meter label="B" value={9} max={8} valueText="9 of 8" /></>);
    expect((screen.getByRole('meter', { name: 'A' }).firstElementChild as HTMLElement).className).toContain('bg-ink-faint');
    const b = screen.getByRole('meter', { name: 'B' });
    expect((b.firstElementChild as HTMLElement).className).toContain('bg-danger');
    expect((b.firstElementChild as HTMLElement).style.width).toBe('100%');
  });
});
