// @vitest-environment jsdom
/**
 * It shows by itself for a layer with `track` or `time` (and not with
 * `timeline={false}`), its track is a slider with the time in words, the
 * keyboard contract (arrows, Page Up / Page Down, Home, End, Space), `timeAt`
 * controlled and reported on commit only, Live and Back to live, the card's
 * estimate between samples, and the description saying the time.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GeoMapCanvasProps } from './GeoMapCanvas';

const seen: GeoMapCanvasProps[] = [];
vi.mock('./GeoMapCanvas', () => ({
  default: (props: GeoMapCanvasProps) => {
    seen.push(props);
    return <div data-testid="canvas">{props.card}<canvas data-geomap-part="surface" tabIndex={0} />{props.timeBar}</div>;
  },
}));

const { GeoMap } = await import('./GeoMap');
type Layer = import('./model').GeoMapLayer;
const last = () => seen.at(-1)!;

// A fixed past day, so nothing here is live by accident.
const T0 = Date.UTC(2026, 0, 15, 14, 0, 0);
const MIN = 60_000;
interface Flight { id: string; call: string; samples: { t: number; lng: number; lat: number; alt?: number }[] }
const flights: Flight[] = [
  { id: 'a', call: 'BAW12', samples: Array.from({ length: 61 }, (_, i) => ({ t: T0 + i * MIN, lng: -1 + i * 0.05, lat: 51, alt: 10_000 })) },
  { id: 'b', call: 'DLH4', samples: Array.from({ length: 31 }, (_, i) => ({ t: T0 + 30 * MIN + i * MIN, lng: 2, lat: 48 + i * 0.05 })) },
];
const tracks = (extra: object = {}): Layer => ({
  id: 'f', kind: 'points', label: 'Flights', data: flights, name: (f: Flight) => f.call, track: (f: Flight) => f.samples, ...extra,
} as Layer);

afterEach(() => { cleanup(); seen.length = 0; });

const slider = () => screen.getByRole('slider', { name: 'Recorded: time' });

describe('GeoMap timeline', () => {
  it('shows the bar by itself for tracks, with the time in words; none with timeline={false} or without time', async () => {
    const { rerender } = render(<GeoMap title="Recorded" layers={[tracks()]} timeZone="UTC" />);
    await screen.findByTestId('canvas');
    expect(screen.getByRole('group', { name: 'Recorded: timeline' })).toBeTruthy();
    // Uncontrolled, past data: it opens at the end.
    expect(slider().getAttribute('aria-valuenow')).toBe(String(T0 + 60 * MIN));
    expect(slider().getAttribute('aria-valuetext')).toMatch(/15:00:00 UTC/);
    expect(slider().getAttribute('aria-valuemin')).toBe(String(T0));
    expect(last().clock?.t).toBe(T0 + 60 * MIN);
    expect(last().layers[0].timeline?.kind).toBe('track');
    expect(document.querySelector('[data-geomap-part="histogram"]')!.children.length).toBe(96);
    rerender(<GeoMap title="Recorded" layers={[tracks()]} timeline={false} timeZone="UTC" />);
    expect(screen.queryByRole('slider')).toBeNull();
    rerender(<GeoMap title="Recorded" layers={[{ id: 'p', kind: 'points', label: 'Sites', data: [{ id: 's', name: 'S', lon: 0, lat: 0 }], name: (r: { name: string }) => r.name } as Layer]} />);
    expect(screen.queryByRole('group', { name: 'Recorded: timeline' })).toBeNull();
  });

  it('keyboard: arrows step, Page Up / Page Down step more, Home and End go to the ends; each move is reported once', async () => {
    const onTimeAtChange = vi.fn();
    render(<GeoMap title="Recorded" layers={[tracks()]} timeZone="UTC" defaultTimeAt={T0 + 30 * MIN} onTimeAtChange={onTimeAtChange} />);
    await screen.findByTestId('canvas');
    const s = slider();
    // An hour's span: 30 seconds a step, 5 minutes a page.
    fireEvent.keyDown(s, { key: 'ArrowRight' });
    expect(onTimeAtChange).toHaveBeenLastCalledWith(T0 + 30.5 * MIN);
    fireEvent.keyDown(s, { key: 'ArrowDown' });
    fireEvent.keyDown(s, { key: 'ArrowLeft' });
    expect(onTimeAtChange).toHaveBeenLastCalledWith(T0 + 29.5 * MIN);
    fireEvent.keyDown(s, { key: 'PageUp' });
    expect(onTimeAtChange).toHaveBeenLastCalledWith(T0 + 34.5 * MIN);
    fireEvent.keyDown(s, { key: 'PageDown' });
    fireEvent.keyDown(s, { key: 'PageDown' });
    expect(onTimeAtChange).toHaveBeenLastCalledWith(T0 + 24.5 * MIN);
    fireEvent.keyDown(s, { key: 'Home' });
    expect(onTimeAtChange).toHaveBeenLastCalledWith(T0);
    fireEvent.keyDown(s, { key: 'ArrowLeft' });
    expect(onTimeAtChange).toHaveBeenLastCalledWith(T0);
    fireEvent.keyDown(s, { key: 'End' });
    expect(onTimeAtChange).toHaveBeenLastCalledWith(T0 + 60 * MIN);
    expect(onTimeAtChange).toHaveBeenCalledTimes(9);
    expect(last().clock?.t).toBe(T0 + 60 * MIN);
    // The step buttons say their step.
    fireEvent.click(screen.getByRole('button', { name: 'Back 30 seconds' }));
    expect(onTimeAtChange).toHaveBeenLastCalledWith(T0 + 59.5 * MIN);
  });

  it('Space plays and pauses; pausing says the time; Play says nothing per frame', async () => {
    render(<GeoMap title="Recorded" layers={[tracks()]} timeZone="UTC" defaultTimeAt={T0} />);
    await screen.findByTestId('canvas');
    const play = screen.getByRole('button', { name: 'Play' });
    fireEvent.keyDown(slider(), { key: ' ' });
    expect(play.getAttribute('aria-pressed')).toBe('true');
    const held = slider().getAttribute('aria-valuetext');
    act(() => { last().clock!.set(T0 + 5 * MIN); });
    // The bar's label moves; the slider's value text holds while it plays.
    expect(slider().getAttribute('aria-valuetext')).toBe(held);
    expect(document.querySelector('[data-geomap-part="timeline-label"]')!.textContent).toMatch(/14:05:00/);
    fireEvent.keyDown(slider(), { key: ' ' });
    expect(play.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getAllByRole('status').some((s) => /Paused at .*14:05:00 UTC/.test(s.textContent ?? ''))).toBe(true);
    expect(slider().getAttribute('aria-valuetext')).toMatch(/14:05:00 UTC/);
  });

  it('timeAt is controlled: the clock and the description follow it', async () => {
    const { rerender } = render(<GeoMap title="Recorded" layers={[tracks()]} timeZone="UTC" timeAt={T0 + 10 * MIN} onTimeAtChange={() => {}} />);
    await screen.findByTestId('canvas');
    expect(last().clock?.t).toBe(T0 + 10 * MIN);
    rerender(<GeoMap title="Recorded" layers={[tracks()]} timeZone="UTC" timeAt={T0 + 20 * MIN} onTimeAtChange={() => {}} />);
    expect(last().clock?.t).toBe(T0 + 20 * MIN);
    const fig = screen.getByRole('figure');
    const desc = document.getElementById(fig.getAttribute('aria-describedby')!)!;
    expect(desc.textContent).toMatch(/^At .*14:20:00 UTC\. Flights: 2 recorded tracks/);
  });

  it('the card says where a track is at the time shown, as an estimate between samples', async () => {
    render(<GeoMap title="Recorded" layers={[tracks()]} timeZone="UTC" timeAt={T0 + 10.5 * MIN} selected={{ layer: 'f', key: 'a' }} onSelect={() => {}} />);
    const card = await screen.findByRole('region', { name: 'BAW12: details' });
    expect(within(card).getByText(/^Estimated at 14:10:30 UTC$/)).toBeTruthy();
    expect(within(card).getByText(/^Altitude 10,000 m$/)).toBeTruthy();
    expect(within(card).getByText(/^Between samples at 14:10:00 UTC and 14:11:00 UTC$/)).toBeTruthy();
    expect(within(card).getByText(/^Position 51\.000° N, 0\.475° W$/)).toBeTruthy();
  });

  it('a track not yet recording says so in its card', async () => {
    render(<GeoMap title="Recorded" layers={[tracks()]} timeZone="UTC" timeAt={T0 + 5 * MIN} selected={{ layer: 'f', key: 'b' }} onSelect={() => {}} />);
    const card = await screen.findByRole('region', { name: 'DLH4: details' });
    expect(within(card).getByText('Not recording yet: first sample at 14:30:00 UTC')).toBeTruthy();
  });

  it('live data: Live at first; a move leaves it; Back to live returns (null)', async () => {
    const now = Date.now();
    const recent = [{ id: 'l', call: 'LIVE1', samples: [{ t: now - 5 * MIN, lng: 0, lat: 0 }, { t: now - 1000, lng: 0.1, lat: 0 }] }];
    const onTimeAtChange = vi.fn();
    render(<GeoMap title="Recorded" layers={[tracks({ data: recent })]} timeZone="UTC" onTimeAtChange={onTimeAtChange} />);
    await screen.findByTestId('canvas');
    const chip = () => document.querySelector('[data-geomap-part="live-chip"]');
    expect(chip()?.textContent).toBe('Live');
    expect(slider().getAttribute('aria-valuetext')).toMatch(/, live$/);
    fireEvent.keyDown(slider(), { key: 'ArrowLeft' });
    expect(onTimeAtChange).toHaveBeenLastCalledWith(expect.any(Number));
    expect(chip()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to live' }));
    expect(onTimeAtChange).toHaveBeenLastCalledWith(null);
    expect(chip()?.textContent).toBe('Live');
  });

  it('point events: a timeline with the window passed to the canvas', async () => {
    const events = [{ id: 'e1', name: 'Fire', at: T0, lon: 0, lat: 0 }, { id: 'e2', name: 'Flood', at: T0 + 48 * 3_600_000, lon: 1, lat: 1 }];
    render(<GeoMap title="Recorded" timeZone="UTC" layers={[{ id: 'e', kind: 'points', label: 'Incidents', data: events, name: (r: { name: string }) => r.name, time: (r: { at: number }) => r.at } as Layer]} />);
    await screen.findByTestId('canvas');
    const tl = last().layers[0].timeline;
    expect(tl?.kind).toBe('event');
    // Default window: a twelfth of the span.
    expect(tl?.kind === 'event' && tl.windowMs).toBe(4 * 3_600_000);
    // Over a day, the label carries the date.
    expect(document.querySelector('[data-geomap-part="timeline-label"]')!.textContent).toMatch(/Jan 17, 2026/);
  });
});
