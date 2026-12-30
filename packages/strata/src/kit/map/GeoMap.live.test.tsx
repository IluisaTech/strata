// @vitest-environment jsdom
/**
 * A layer with a `source` loads for the view the canvas reports, the canvas and
 * Find get the same rows, and its state shows over the map (a failure with
 * Retry, "Zoom in to see …" with a button that asks the canvas to zoom, the time
 * of the last update once stale). Follow: in the head once a moving point is
 * chosen (by keyboard through Find), ended by the canvas (a pan, Escape), said
 * in the live region. Links: both ends said by name, the state in words, the
 * links not drawn counted.
 */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import type { GeoMapCanvasProps } from './GeoMapCanvas';
import type { GeoView } from './source-store';

const seen: GeoMapCanvasProps[] = [];
const zoomTo = vi.fn();
const zoomInAt = vi.fn();
vi.mock('./GeoMapCanvas', () => ({
  default: (props: GeoMapCanvasProps) => {
    seen.push(props);
    if (props.api) props.api.current = { zoomTo, zoomInAt, centreAt: vi.fn(), zoomOut: vi.fn(), reset: vi.fn() };
    return <div data-testid="canvas">{props.find}{props.followChip}{props.time}{props.status}{props.card}<canvas data-geomap-part="surface" tabIndex={0} />{props.foot}{props.attribution && <p>{props.attribution}</p>}</div>;
  },
}));

const { GeoMap } = await import('./GeoMap');
type Layer = import('./model').GeoMapLayer;
const last = () => seen.at(-1)!;
const view = (zoom: number): GeoView => ({ bbox: [-10, 40, 10, 60], zoom, center: [0, 50] });

interface Plane { id: string; call: string; lon: number; lat: number; hd: number; sp: number }
const planes: Plane[] = [
  { id: 'p1', call: 'AB12', lon: -0.4, lat: 51.4, hd: 90, sp: 220 },
  { id: 'p2', call: 'CD34', lon: 2.5, lat: 49, hd: 180, sp: 200 },
];
const flights = (source: object, extra: object = {}): Layer => ({
  id: 'f', kind: 'points', label: 'Flights', source, name: (p: Plane) => p.call,
  motion: { heading: (p: Plane) => p.hd, speed: (p: Plane) => p.sp }, ...extra,
} as Layer);

afterEach(() => { cleanup(); seen.length = 0; zoomTo.mockReset(); });

describe('GeoMap with a source', () => {
  it('loads for the view the map reports; the canvas and Find get the same rows', async () => {
    const load = vi.fn(async () => planes);
    render(<GeoMap title="Live" layers={[flights({ load })]} onSelect={() => {}} />);
    // It loads for the world before the map has said what it shows.
    await screen.findByTestId('canvas');
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    expect(load).toHaveBeenCalledTimes(1);
    expect((load.mock.calls[0] as unknown[])[0]).toMatchObject({ zoom: 1 });
    await userEvent.click(screen.getByRole('combobox', { name: /Find in Live/ }));
    await userEvent.keyboard('ab');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('AB12 chosen: Flights. Heading 90°, speed 220 m/s.'));
    // With no rows yet, a source layer still shows the map, never the empty state.
    cleanup();
    render(<GeoMap title="Live" layers={[flights({ load: () => new Promise(() => {}) })]} />);
    expect(await screen.findByTestId('canvas')).toBeTruthy();
    expect(screen.queryByText('Nothing to show on the map yet.')).toBeNull();
  });

  it('says a failure with Retry, keeps the last rows, and loads again on Retry', async () => {
    let fail = false;
    const load = vi.fn(async () => { if (fail) throw new Error('503'); return planes; });
    render(<GeoMap title="Live" layers={[flights({ load, debounceMs: 0 })]} />);
    await screen.findByTestId('canvas');
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    fail = true;
    act(() => last().onView!(view(5)));
    const retry = await screen.findByRole('button', { name: 'Retry Flights' });
    expect(screen.getByText('Flights could not load')).toBeTruthy();
    expect(last().layers[0].collection.features).toHaveLength(2);
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Flights could not load; showing the last rows.'));
    fail = false;
    await userEvent.click(retry);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Retry Flights' })).toBeNull());
    expect(load.mock.calls.length).toBeGreaterThanOrEqual(3);
    // Focus goes to the map, not the page, and the recovery is said.
    expect(document.activeElement?.getAttribute('data-geomap-part')).toBe('surface');
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Flights: up to date.'));
  });

  it('says "Zoom in to see …" outside the zoom range, loads nothing there, and its button asks the map to zoom', async () => {
    const load = vi.fn(async () => planes);
    render(<GeoMap title="Live" layers={[flights({ load, debounceMs: 0 }, { minZoom: 6 })]} />);
    await screen.findByTestId('canvas');
    const btn = await screen.findByRole('button', { name: 'Zoom in to see Flights' });
    expect(load).not.toHaveBeenCalled();
    await userEvent.click(btn);
    expect(zoomTo).toHaveBeenCalledWith(6);
    expect(document.activeElement?.getAttribute('data-geomap-part')).toBe('surface');
    act(() => last().onView!(view(7)));
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Zoom in to see Flights' })).toBeNull());
    // The live region does not keep saying "Zoom in to see" once the map is in range.
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Flights shown.'));
  });

  it('says a static layer is out of its zoom range too', async () => {
    const static_ = { id: 's', kind: 'points', label: 'Sites', data: planes, name: (p: Plane) => p.call, maxZoom: 4 } as Layer;
    render(<GeoMap title="Live" layers={[static_]} />);
    await screen.findByTestId('canvas');
    act(() => last().onView!(view(8)));
    await userEvent.click(await screen.findByRole('button', { name: 'Zoom out to see Sites' }));
    expect(zoomTo).toHaveBeenCalledWith(4);
  });

  it('shows when the data went stale', async () => {
    render(<GeoMap title="Live" layers={[flights({ subscribe: (_v: GeoView, push: (u: { replace: Plane[] }) => void) => { push({ replace: planes }); return () => {}; }, staleAfterMs: 50 })]} />);
    await screen.findByTestId('canvas');
    expect(await screen.findByText(/^Flights: no update since /, undefined, { timeout: 1000 })).toBeTruthy();
  });

  it('shows one chip for a failure, not a second "no update since" for the same gap', async () => {
    let fail = false;
    const load = vi.fn(async () => { if (fail) throw new Error('503'); return planes; });
    render(<GeoMap title="Live" layers={[flights({ load, debounceMs: 0, staleAfterMs: 30 })]} />);
    await screen.findByTestId('canvas');
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    fail = true;
    act(() => last().onView!(view(5)));
    await screen.findByRole('button', { name: 'Retry Flights' });
    await new Promise((r) => setTimeout(r, 80));
    expect(screen.queryByText(/no update since/)).toBeNull();
  });
});

function Follower({ onChange }: { onChange: (k: string | null) => void }) {
  const [id, setId] = useState<string | null>(null);
  const [sel, setSel] = useState<{ layer: string; key: string } | null>(null);
  return (
    <GeoMap
      title="Live"
      layers={[flights({ load: async () => planes })]}
      followId={id}
      onFollowChange={(k) => { onChange(k); setId(k); }}
      selected={sel}
      onSelect={setSel}
      renderSelected={false}
    />
  );
}

describe('follow', () => {
  it('follows from its chip once a moving point is chosen (no card), and ends when the map says the user panned', async () => {
    const onChange = vi.fn();
    render(<Follower onChange={onChange} />);
    await screen.findByTestId('canvas');
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    expect(screen.queryByRole('button', { name: /^Follow/ })).toBeNull();
    act(() => last().onSelect!({ layer: 'f', key: 'p2' }));
    await userEvent.click(screen.getByRole('button', { name: 'Follow CD34' }));
    expect(onChange).toHaveBeenLastCalledWith('p2');
    expect(last().follow).toEqual({ layer: 'f', key: 'p2' });
    expect(screen.getByRole('button', { name: 'Following CD34' }).getAttribute('aria-pressed')).toBe('true');
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Following CD34'));
    act(() => last().onFollowEnd!('pan'));
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(last().follow).toBeNull();
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Stopped following CD34'));
  });

  it('is reached by keyboard: Find chooses the point, then the Follow chip', async () => {
    const onChange = vi.fn();
    render(<Follower onChange={onChange} />);
    await screen.findByTestId('canvas');
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    screen.getByRole('combobox', { name: /Find in Live/ }).focus();
    await userEvent.keyboard('cd');
    await userEvent.keyboard('{Enter}');
    const btn = await screen.findByRole('button', { name: 'Follow CD34' });
    btn.focus();
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('p2');
    expect(screen.getByRole('button', { name: 'Following CD34' }).getAttribute('aria-pressed')).toBe('true');
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});

describe('links', () => {
  it('lists both ends by name, the state in words, and the links an end is missing for', async () => {
    const hubs = [{ id: 'lhr', name: 'Heathrow', lon: -0.45, lat: 51.47 }, { id: 'jfk', name: 'Kennedy', lon: -73.78, lat: 40.64 }];
    const layers = [
      { id: 'hubs', kind: 'points', label: 'Airports', data: hubs, name: (h: { name: string }) => h.name },
      {
        id: 'routes', kind: 'links', label: 'Routes', of: 'hubs', name: (r: { id: string }) => r.id, state: (r: { s: string }) => r.s,
        data: [{ id: 'LHR–JFK', from: 'lhr', to: 'jfk', s: 'degraded' }, { id: 'LHR–SFO', from: 'lhr', to: 'sfo', s: 'healthy' }],
      },
    ] as Layer[];
    const { rerender } = render(<GeoMap title="Network" layers={layers} selected={null} />);
    rerender(<GeoMap title="Network" layers={layers} selected={{ layer: 'routes', key: 'LHR–JFK' }} />);
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/^LHR–JFK chosen: Routes\. From Heathrow to Kennedy, degraded, [\d,]+ km\.$/));
    rerender(<GeoMap title="Network" layers={layers} selected={{ layer: 'routes', key: 'LHR–SFO' }} />);
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('LHR–SFO chosen: Routes. From Heathrow to sfo (not on the map), healthy, no location.'));
    expect(document.getElementById(screen.getByRole('figure').getAttribute('aria-describedby')!)!.textContent).toContain('Routes: 1 link; 1 degraded, 1 healthy; 1 not drawn (an end is not on the map)');
    await screen.findByTestId('canvas');
    const key = last().legend.find((l) => l.id === 'routes');
    expect(key).toMatchObject({ kind: 'links', missing: 1 });
  });

  it('refuses tile layers off this origin before the engine loads, and credits them', async () => {
    render(<GeoMap title="Radar" layers={[{ id: 't', kind: 'tiles', label: 'Radar', url: 'https://tiles.example.com/{z}/{x}/{y}.png' } as Layer, { id: 's', kind: 'points', label: 'Sites', data: planes, name: (p: Plane) => p.call } as Layer]} />);
    expect(screen.getByText(/loads tiles from this site only/)).toBeTruthy();
    cleanup();
    render(<GeoMap title="Radar" layers={[{ id: 't', kind: 'tiles', label: 'Radar', url: '/radar/{z}/{x}/{y}.png', attribution: 'Radar: test' } as Layer, { id: 's', kind: 'points', label: 'Sites', data: planes, name: (p: Plane) => p.call } as Layer]} />);
    await screen.findByTestId('canvas');
    expect(screen.getByText('Radar: test')).toBeTruthy();
  });
});
