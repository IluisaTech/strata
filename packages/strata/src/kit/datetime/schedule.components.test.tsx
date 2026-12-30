// @vitest-environment jsdom
/**
 * EventCalendar, FreeBusyStrip and TimelineRows, driven by real user events:
 * clicks and keys through to the callbacks, every state, axe on each.
 */
import { useState } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axeCheck } from '../testing';
import { EventCalendar, type CalendarEvent } from './EventCalendar';
import { FreeBusyStrip } from './FreeBusyStrip';
import { TimelineRows } from './TimelineRows';
import type { CalendarSpan } from './schedule';

afterEach(() => { cleanup(); });

const NOW = new Date(2026, 11, 2, 10, 15).getTime(); // Wed Dec 2 2026, 10:15 local
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const EVENTS: CalendarEvent[] = [
  { id: 'standup', title: 'Standup', start: at(2, 9), end: at(2, 9, 15) },
  { id: 'review', title: 'Design review', start: at(2, 11), end: at(2, 12), status: 'tentative' },
  { id: 'clash', title: 'Hiring sync', start: at(2, 11, 30), end: at(2, 12, 30), tone: 'violet' },
  { id: 'old', title: 'Old plan', start: at(3, 14), end: at(3, 15), status: 'declined' },
];

function Harness(props: { initial?: CalendarSpan; events?: CalendarEvent[]; loading?: boolean; onOpen?: (e: CalendarEvent) => void; onSlot?: (d: Date) => void }) {
  const [span, setSpan] = useState<CalendarSpan>(props.initial ?? 'week');
  const [anchor, setAnchor] = useState<Date>(new Date(NOW));
  return (
    <EventCalendar label="Meetings" events={props.events ?? EVENTS} span={span} onSpanChange={setSpan} anchor={anchor} onAnchorChange={setAnchor}
      now={NOW} loading={props.loading} onEventOpen={(e) => props.onOpen?.(e)} onSlotSelect={props.onSlot} />
  );
}

describe('EventCalendar', () => {
  it('draws the week with overlapping events side by side, today and the now-line', async () => {
    render(<Harness />);
    const region = screen.getByRole('region', { name: 'Meetings' });
    expect(within(region).getAllByRole('group').length).toBe(7);
    const review = screen.getByRole('button', { name: /^Design review .*maybe$/ });
    const clash = screen.getByRole('button', { name: /^Hiring sync/ });
    expect(review.style.width).toContain('max(');
    expect(clash.style.left).toContain('50%');
    expect(screen.getByRole('button', { name: /^Old plan.*declined$/ }).getAttribute('data-status')).toBe('declined');
    expect(document.querySelectorAll('[data-now]')).toHaveLength(1);
    expect(screen.getByText(/Nov 30 – Dec 6, 2026|Nov 30 – Dec 6/)).toBeTruthy();
    expect(await axeCheck(region)).toEqual([]);
  });

  it('opens an event on click and on Enter', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);
    await user.click(screen.getByRole('button', { name: /^Standup/ }));
    expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'standup' }));
    screen.getByRole('button', { name: /^Hiring sync/ }).focus();
    await user.keyboard('{Enter}');
    expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'clash' }));
  });

  it('one Tab stop picks an empty slot: arrows move it, Enter picks', async () => {
    const user = userEvent.setup();
    const onSlot = vi.fn();
    render(<Harness onSlot={onSlot} />);
    const slot = screen.getByRole('button', { name: /^New event, Wednesday, December 2, 08:00$/ });
    slot.focus();
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}');
    const moved = screen.getByRole('button', { name: /^New event, Thursday, December 3, 09:00$/ });
    expect(document.activeElement === moved || moved.contains(document.activeElement)).toBe(true);
    await user.keyboard('{Enter}');
    const picked: Date = onSlot.mock.calls[0][0];
    expect([picked.getDate(), picked.getHours(), picked.getMinutes()]).toEqual([3, 9, 0]);
    expect(screen.getAllByRole('button', { name: /^New event/ })).toHaveLength(1);
  });

  it('steps spans with the toolbar and the keys, and Month shows "N more" that opens the day', async () => {
    const user = userEvent.setup();
    const many: CalendarEvent[] = Array.from({ length: 5 }, (_, i) => ({ id: `m${i}`, title: `Talk ${i + 1}`, start: at(9, 9 + i), end: at(9, 9 + i, 30) }));
    render(<Harness events={many} />);
    await user.click(screen.getByRole('button', { name: 'Next week' }));
    expect(screen.getByRole('button', { name: /^Talk 1/ })).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: 'Month' }));
    expect(document.querySelector('[data-span="month"].s-evcal-month')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Talk/ })).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: /^2 more on Wednesday, December 9$/ }));
    expect(screen.getByText(/Wednesday, December 9, 2026/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Talk/ })).toHaveLength(5);
    screen.getByRole('button', { name: /^Talk 1/ }).focus();
    await user.keyboard('w');
    expect(screen.getAllByRole('group')).toHaveLength(7);
    await user.keyboard('t');
    expect(screen.getByText(/Nov 30 – Dec 6/)).toBeTruthy();
  });

  it('says when it is loading and when the span is empty', async () => {
    const { rerender } = render(<Harness events={[]} loading />);
    expect(screen.getByRole('status').textContent).toBe('Loading events');
    expect(screen.getByRole('region').getAttribute('aria-busy')).toBe('true');
    rerender(<Harness events={[]} />);
    expect(screen.getByRole('status').textContent).toBe('No events this week');
    expect(await axeCheck(screen.getByRole('region'))).toEqual([]);
  });

  it('a month grid passes axe', async () => {
    render(<Harness initial="month" />);
    expect(await axeCheck(screen.getByRole('region'))).toEqual([]);
  });
});

describe('FreeBusyStrip', () => {
  const day = new Date(2026, 11, 2);
  const people = [
    { id: 'me', name: 'You', busy: [{ start: at(2, 9), end: at(2, 10) }] },
    { id: 'lee', name: 'Lee Wong', busy: [{ start: at(2, 10), end: at(2, 11), tentative: true }, { start: at(3, 9), end: at(3, 10) }] },
  ];

  it('reads each row as busy times, outlines the chosen slot and says the verdict', async () => {
    render(<FreeBusyStrip day={day} people={people} chosen={{ start: at(2, 10, 30), end: at(2, 11) }} />);
    expect(screen.getByRole('cell', { name: 'busy 09:00–10:00' })).toBeTruthy();
    expect(screen.getByRole('cell', { name: 'busy 10:00–11:00 (maybe)' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Someone is busy then');
    expect(document.querySelector('.s-freebusy-chosen[data-conflict]')).toBeTruthy();
    expect(document.querySelectorAll('.s-freebusy-busy')).toHaveLength(2);
    expect(await axeCheck(document.body)).toEqual([]);
  });

  it('picks a suggestion and a point on a track', async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    const sugg = [new Date(2026, 11, 2, 11), new Date(2026, 11, 3, 13)];
    render(<FreeBusyStrip day={day} people={people} suggestions={sugg} chosen={{ start: sugg[0], end: new Date(2026, 11, 2, 11, 30) }} onPick={onPick} />);
    expect(screen.getByRole('status').textContent).toBe('Everyone is free then');
    expect(screen.getByRole('button', { name: '11:00' }).getAttribute('aria-pressed')).toBe('true');
    await user.click(screen.getByRole('button', { name: /^Thu.* 13:00$/ }));
    expect(onPick).toHaveBeenLastCalledWith(sugg[1]);
    const track = screen.getByRole('cell', { name: 'busy 09:00–10:00' });
    track.getBoundingClientRect = () => ({ left: 0, width: 100, top: 0, height: 20, right: 100, bottom: 20, x: 0, y: 0, toJSON: () => ({}) });
    await user.pointer({ keys: '[MouseLeft]', target: track, coords: { clientX: 55, clientY: 5 } });
    const p: Date = onPick.mock.calls.at(-1)![0];
    expect([p.getHours(), p.getMinutes()]).toEqual([13, 30]);
  });

  it('loading, error with Try again, no one, no suggestions', async () => {
    const user = userEvent.setup();
    const retry = vi.fn();
    const { rerender } = render(<FreeBusyStrip day={day} people={people} state="loading" />);
    expect(screen.getAllByRole('cell', { name: 'Loading' })).toHaveLength(2);
    rerender(<FreeBusyStrip day={day} people={people} state="error" onRetry={retry} />);
    expect(screen.getByRole('alert').textContent).toContain('Couldn’t read when people are busy.');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalled();
    rerender(<FreeBusyStrip day={day} people={[]} suggestions={[]} />);
    expect(screen.getByText('No one to check yet.')).toBeTruthy();
    expect(screen.getByText('No time everyone is free in working hours')).toBeTruthy();
  });
});

describe('TimelineRows', () => {
  const rows = [
    { id: 't1', label: 'Ship the importer', prefix: 'ENG-1', start: '2026-12-01', end: '2026-12-18' },
    { id: 't2', label: 'Migrate billing', start: '2026-11-10', end: '2026-12-03', done: true },
    { id: 't3', label: 'Launch', end: '2027-04-10', start: '2027-03-10' },
    { id: 't4', label: 'Fix login', end: '2026-12-04', tone: 'danger' as const },
    { id: 't5', label: 'Someday' },
  ];

  it('draws bars, clipped edges, today and the dates in words', async () => {
    render(<TimelineRows label="Timeline" rows={rows} from="2026-11-30" days={56} today="2026-12-02" />);
    const t = screen.getByRole('region', { name: 'Timeline' });
    expect(screen.getByText('3 scheduled')).toBeTruthy();
    const migrate = document.querySelector('[data-row="t2"] .s-timeline-bar')!;
    expect(migrate.hasAttribute('data-clip-start')).toBe(true);
    expect(migrate.textContent).toContain('started before this range');
    const ship = document.querySelector<HTMLElement>('[data-row="t1"] .s-timeline-bar')!;
    expect(ship.style.gridColumn).toBe('2 / span 18');
    expect(document.querySelector('[data-row="t4"] .s-timeline-aside')).toBeTruthy();
    expect(document.querySelector('[data-row="t3"]')).toBeNull();
    expect(document.querySelectorAll('.s-timeline-today')).toHaveLength(3);
    expect(await axeCheck(t)).toEqual([]);
  });

  it('opens a row by its name and says when nothing is in range', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const { rerender } = render(<TimelineRows label="Timeline" rows={rows} from="2026-11-30" onRowOpen={onOpen} />);
    await user.click(screen.getByRole('button', { name: 'Ship the importer' }));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }));
    rerender(<TimelineRows label="Timeline" rows={[rows[4]]} from="2026-11-30" />);
    expect(screen.getByText('Nothing is scheduled in these weeks.')).toBeTruthy();
  });
});
