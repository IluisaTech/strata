// @vitest-environment jsdom
/**
 *  - Find lists the loaded matches at once and a source's `search` hits after
 *    them, each marked in view or elsewhere, one row per feature; without a
 *    `search` it says it searches what is loaded; a failed search says so and
 *    keeps the loaded matches.
 *  - A hit elsewhere moves the map there (`reveal.at`, or `locate`), and is
 *    chosen and said once its view loads it; a view that loads without it says
 *    it was not found, with a chip to dismiss.
 *  - The card: the kit's (name, layer, values, Follow) or the app's own
 *    (`renderSelected`, given the row and the actions); Escape and Close put it
 *    away and focus goes back to the map; a keyboard choice moves focus into it;
 *    a new choice brings it back; `renderSelected={false}` shows none.
 */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState, type ReactNode } from 'react';
import type { GeoMapCanvasProps } from './GeoMapCanvas';
import type { GeoMapSelection } from './model';
import type { GeoLoadArgs, GeoView } from './source-store';

const seen: GeoMapCanvasProps[] = [];
vi.mock('./GeoMapCanvas', () => ({
  default: (props: GeoMapCanvasProps) => {
    seen.push(props);
    if (props.api) props.api.current = { zoomTo: vi.fn(), zoomInAt: vi.fn(), centreAt: vi.fn(), zoomOut: vi.fn(), reset: vi.fn() };
    return <div data-testid="canvas">{props.find}{props.followChip}{props.time}{props.status}{props.card}<canvas data-geomap-part="surface" tabIndex={0} />{props.foot}{props.attribution && <p>{props.attribution}</p>}</div>;
  },
}));

const { GeoMap, chooserPlace, inBBox } = await import('./GeoMap');
type Layer = import('./model').GeoMapLayer;
type Chosen = import('./GeoMap').GeoMapChosen;
type Actions = import('./GeoMap').GeoMapCardActions;
const last = () => seen.at(-1)!;
const europe: GeoView = { bbox: [-10, 40, 20, 60], zoom: 4, center: [5, 50] };

interface Plane { id: string; call: string; lon: number; lat: number; hd: number; sp: number }
const fleet: Plane[] = [
  { id: 'p1', call: 'BAW12', lon: -0.4, lat: 51.4, hd: 90, sp: 220 },
  { id: 'p2', call: 'BAW99', lon: -73.8, lat: 40.6, hd: 270, sp: 230 },
  { id: 'p3', call: 'DLH4', lon: 8.5, lat: 50, hd: 180, sp: 200 },
];
const inside = (p: Plane, b: readonly number[]) => inBBox([p.lon, p.lat], b);
const load = ({ bbox }: GeoLoadArgs) => fleet.filter((p) => inside(p, bbox));
const flights = (source: object): Layer => ({
  id: 'f', kind: 'points', label: 'Flights', source, name: (p: Plane) => p.call, position: (p: Plane) => [p.lon, p.lat],
  motion: { heading: (p: Plane) => p.hd, speed: (p: Plane) => p.sp },
} as Layer);
const serverSearch = (q: string) => fleet.filter((p) => p.call.toLowerCase().includes(q.toLowerCase()))
  .map((p) => ({ key: p.id, label: p.call, detail: 'On the server', position: [p.lon, p.lat] as [number, number] }));

function Host({ source, renderSelected, onSelect: spy }: { source: object; renderSelected?: ((f: Chosen, a: Actions) => ReactNode) | false; onSelect?: (s: GeoMapSelection) => void }) {
  const [selected, setSelected] = useState<GeoMapSelection | null>(null);
  const [follow, setFollow] = useState<string | null>(null);
  return (
    <GeoMap
      title="Live flights" layers={[flights(source)]} renderSelected={renderSelected}
      selected={selected} onSelect={(s) => { spy?.(s); setSelected(s); }} followId={follow} onFollowChange={setFollow}
    />
  );
}

/** The map reports a settled view, as the canvas does. */
const settle = (v: GeoView) => act(() => { last().onView!(v); });
const openFind = async () => { await userEvent.click(screen.getByRole('combobox', { name: /Find in Live flights/ })); };
const said = () => screen.getAllByRole('status').map((s) => s.textContent).join(' | ');

afterEach(() => { cleanup(); seen.length = 0; vi.useRealTimers(); });

describe('Find, loaded and not', () => {
  it('lists loaded matches in view, then the source\'s hits elsewhere, once each', async () => {
    const search = vi.fn(async (q: string) => serverSearch(q));
    render(<Host source={{ load, search }} />);
    await screen.findByTestId('canvas');
    await settle(europe);
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    await openFind();
    await userEvent.keyboard('baw');
    // The loaded match is there at once, in view; the server's own hit for it is not listed twice.
    expect(screen.getByRole('option', { name: /BAW12.*Flights, in view/ })).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('option', { name: /BAW99.*Flights, elsewhere · On the server/ })).toBeTruthy());
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([expect.stringContaining('BAW12'), expect.stringContaining('BAW99')]);
    expect(search).toHaveBeenLastCalledWith('baw', expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  it('says it searches what is loaded when the source has no search, and says a failed search', async () => {
    render(<Host source={{ load }} />);
    await screen.findByTestId('canvas');
    await settle(europe);
    await openFind();
    await userEvent.keyboard('baw');
    expect(screen.getByText("Searching what's loaded")).toBeTruthy();
    cleanup();
    render(<Host source={{ load, search: async () => { throw new Error('down'); } }} />);
    await screen.findByTestId('canvas');
    await settle(europe);
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    await openFind();
    await userEvent.keyboard('baw');
    await waitFor(() => expect(screen.getByText('Could not search all Flights; showing what is loaded.')).toBeTruthy());
    expect(screen.getByRole('option', { name: /BAW12/ })).toBeTruthy();
  });

  it('a hit elsewhere: moves there, then chooses and says it once its view loads it', async () => {
    const spy = vi.fn();
    render(<Host source={{ load, search: async (q: string) => serverSearch(q) }} onSelect={spy} />);
    await screen.findByTestId('canvas');
    await settle(europe);
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    await openFind();
    await userEvent.keyboard('baw99');
    await waitFor(() => expect(screen.getByRole('option', { name: /BAW99/ })).toBeTruthy());
    await userEvent.keyboard('{Enter}');
    expect(spy).toHaveBeenCalledWith({ layer: 'f', key: 'p2' });
    expect(last().reveal).toMatchObject({ layer: 'f', key: 'p2', at: [-73.8, 40.6] });
    // Until it loads, its card says it is on the way.
    expect(screen.getByRole('region', { name: 'BAW99: details' }).textContent).toContain('Finding BAW99…');
    await settle({ bbox: [-80, 35, -65, 45], zoom: 5, center: [-73.8, 40.6] });
    await waitFor(() => expect(said()).toContain('BAW99 chosen: Flights. Heading 270°, speed 230 m/s.'));
    expect(screen.getByRole('region', { name: 'BAW99: details' }).textContent).toContain('Speed 230 m/s');
  });

  it('a hit with no position asks locate; one its view loads without says it was not found', async () => {
    const locate = vi.fn(async () => [100, 10] as [number, number]);
    render(<Host source={{ load, locate, search: async () => [{ key: 'ghost', label: 'GHOST1' }] }} />);
    await screen.findByTestId('canvas');
    await settle(europe);
    await openFind();
    await userEvent.keyboard('gho');
    await waitFor(() => expect(screen.getByRole('option', { name: /GHOST1.*elsewhere/ })).toBeTruthy());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(last().reveal).toMatchObject({ key: 'ghost', at: [100, 10] }));
    expect(locate).toHaveBeenCalledWith('ghost', expect.objectContaining({ signal: expect.any(AbortSignal) }));
    await settle({ bbox: [90, 0, 110, 20], zoom: 5, center: [100, 10] });
    await waitFor(() => expect(screen.getByText('GHOST1 was not found on the map')).toBeTruthy());
    expect(said()).toContain('GHOST1 was not found on the map.');
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss: GHOST1 was not found on the map' }));
    expect(screen.queryByText('GHOST1 was not found on the map')).toBeNull();
  });

  it('a "not found" pick whose row arrives later: the chip goes', async () => {
    // Its first view's answer is late to have it (the server lagged); a later answer has it.
    let lagging = true;
    const lag = (args: GeoLoadArgs) => (lagging && inBBox([-73.8, 40.6], args.bbox) ? [] : load(args));
    render(<Host source={{ load: lag, search: async (q: string) => serverSearch(q) }} />);
    await screen.findByTestId('canvas');
    await settle(europe);
    await openFind();
    await userEvent.keyboard('baw99');
    await waitFor(() => expect(screen.getByRole('option', { name: /BAW99/ })).toBeTruthy());
    await userEvent.keyboard('{Enter}');
    await settle({ bbox: [-80, 35, -65, 45], zoom: 5, center: [-73.8, 40.6] });
    await waitFor(() => expect(screen.getByText('BAW99 was not found on the map')).toBeTruthy());
    lagging = false;
    await settle({ bbox: [-81, 35, -64, 46], zoom: 5, center: [-73.8, 40.6] });
    await waitFor(() => expect(screen.queryByText('BAW99 was not found on the map')).toBeNull());
  });

  it('a hit with neither a position nor locate says so at once', async () => {
    render(<Host source={{ load, search: async () => [{ key: 'ghost', label: 'GHOST1' }] }} />);
    await screen.findByTestId('canvas');
    await settle(europe);
    await openFind();
    await userEvent.keyboard('gho');
    await waitFor(() => expect(screen.getByRole('option', { name: /GHOST1/ })).toBeTruthy());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByText('GHOST1 has no location to move to')).toBeTruthy());
  });
});

describe('the chosen feature\'s card', () => {
  it('the kit\'s card: name, layer, values and Follow; a keyboard choice moves focus in; Escape puts it away and focus goes to the map', async () => {
    render(<Host source={{ load }} />);
    await screen.findByTestId('canvas');
    await settle(europe);
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    await openFind();
    await userEvent.keyboard('dlh');
    await userEvent.keyboard('{Enter}');
    const card = await screen.findByRole('region', { name: 'DLH4: details' });
    await waitFor(() => expect(document.activeElement).toBe(card));
    expect(card.textContent).toContain('Flights');
    expect([...card.querySelectorAll('li')].map((l) => l.textContent)).toEqual(['Heading 180°', 'Speed 200 m/s']);
    await userEvent.click(screen.getByRole('button', { name: 'Follow' }));
    expect(screen.getByRole('button', { name: 'Stop following' }).getAttribute('aria-pressed')).toBe('true');
    // While the card is open it holds Follow; there is no second one.
    expect(screen.queryByRole('button', { name: 'Following DLH4' })).toBeNull();
    card.focus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'DLH4: details' })).toBeNull();
    expect(document.activeElement?.getAttribute('data-geomap-part')).toBe('surface');
    // With the card put away, a chip under the search says it, with a visible ×.
    const chip = screen.getByRole('button', { name: 'Following DLH4' });
    expect(chip.getAttribute('title')).toBe('Stop following');
    expect(chip.querySelector('[data-geomap-part="follow-x"]')).toBeTruthy();
    // Choosing it again brings the card back.
    act(() => { last().onSelect!({ layer: 'f', key: 'p3' }); });
    expect(await screen.findByRole('region', { name: 'DLH4: details' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Close DLH4 details' }));
    expect(screen.queryByRole('region', { name: 'DLH4: details' })).toBeNull();
  });

  it('the app\'s own card, given the row and the actions; a pointer choice leaves focus where it was', async () => {
    const seenRows: unknown[] = [];
    const renderSelected = (f: Chosen, a: Actions) => {
      seenRows.push(f.row);
      return <div><p>{`Callsign ${f.name}`}</p><button type="button" onClick={a.follow}>{a.isFollowing ? 'Unfollow' : 'Track'}</button></div>;
    };
    render(<Host source={{ load }} renderSelected={renderSelected} />);
    await screen.findByTestId('canvas');
    await settle(europe);
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    await userEvent.pointer({ keys: '[MouseLeft]', target: screen.getByTestId('canvas') });
    act(() => { last().onSelect!({ layer: 'f', key: 'p1' }); });
    const card = await screen.findByRole('region', { name: 'BAW12: details' });
    expect(card.textContent).toContain('Callsign BAW12');
    expect(seenRows.at(-1)).toMatchObject({ id: 'p1', call: 'BAW12' });
    await new Promise((r) => requestAnimationFrame(r));
    expect(document.activeElement).not.toBe(card);
    await userEvent.click(screen.getByRole('button', { name: 'Track' }));
    expect(screen.getByRole('button', { name: 'Unfollow' })).toBeTruthy();
  });

  it('shows no card with renderSelected={false}', async () => {
    render(<Host source={{ load }} renderSelected={false} />);
    await screen.findByTestId('canvas');
    await settle(europe);
    await waitFor(() => expect(last().layers[0].collection.features).toHaveLength(2));
    act(() => { last().onSelect!({ layer: 'f', key: 'p1' }); });
    await waitFor(() => expect(last().selected).toMatchObject({ key: 'p1' }));
    expect(screen.queryByRole('region', { name: /details/ })).toBeNull();
  });
});

describe('placing', () => {
  it('opens the chooser just right of the click, else left of it, inside the frame', () => {
    const frame = { left: 100, top: 100, right: 900, bottom: 500 };
    expect(chooserPlace({ x: 300, y: 200 }, frame, 3)).toEqual({ x: 312, y: 184 });
    expect(chooserPlace({ x: 850, y: 200 }, frame, 3).x).toBe(850 - 12 - 224);
    expect(chooserPlace({ x: 300, y: 480 }, frame, 3).y).toBe(500 - 8 - (36 + 32 * 3));
  });

  it('knows a view box across the antimeridian', () => {
    expect(inBBox([179, 0], [170, -10, -170, 10])).toBe(true);
    expect(inBBox([-175, 0], [170, -10, -170, 10])).toBe(true);
    expect(inBBox([0, 0], [170, -10, -170, 10])).toBe(false);
    expect(inBBox([0, 80], [-180, -85, 180, 85])).toBe(true);
  });
});
