// @vitest-environment jsdom
/**
 * The Find box matches names and `search` words, a pick chooses the feature,
 * says it with its values and asks the canvas to move to it (Follow offered for
 * a moving one), and several features under one click open a menu that lists
 * them; a choice from the menu is said with its values too.
 */
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import type { GeoMapCanvasProps } from './GeoMapCanvas';
import type { GeoMapSelection } from './model';

const seen: GeoMapCanvasProps[] = [];
const zoomInAt = vi.fn();
vi.mock('./GeoMapCanvas', () => ({
  default: (props: GeoMapCanvasProps) => {
    seen.push(props);
    if (props.api) props.api.current = { zoomTo: vi.fn(), zoomInAt, centreAt: vi.fn(), zoomOut: vi.fn(), reset: vi.fn() };
    return <div data-testid="canvas">{props.find}{props.followChip}{props.time}{props.status}{props.card}<canvas data-geomap-part="surface" tabIndex={0} />{props.foot}{props.attribution && <p>{props.attribution}</p>}</div>;
  },
}));

const { GeoMap } = await import('./GeoMap');
type Layer = import('./model').GeoMapLayer;
const last = () => seen.at(-1)!;

interface Plane { id: string; call: string; reg: string; lon: number; lat: number; hd: number; sp: number }
const planes: Plane[] = [
  { id: 'p1', call: 'BAW12', reg: 'G-XWBA', lon: -0.4, lat: 51.4, hd: 90, sp: 220 },
  { id: 'p2', call: 'DLH4', reg: 'D-AIXA', lon: 8.5, lat: 50, hd: 180, sp: 200 },
  { id: 'p3', call: 'BAW120', reg: 'G-STBA', lon: 2, lat: 49, hd: 0, sp: 200 },
];
const flights = (extra: object = {}): Layer => ({
  id: 'f', kind: 'points', label: 'Flights', data: planes, name: (p: Plane) => p.call, search: (p: Plane) => p.reg,
  position: (p: Plane) => [p.lon, p.lat], motion: { heading: (p: Plane) => p.hd, speed: (p: Plane) => p.sp }, ...extra,
} as Layer);

function Host({ search, onSelect: spy }: { search?: boolean; onSelect?: (s: GeoMapSelection) => void }) {
  const [selected, setSelected] = useState<GeoMapSelection | null>(null);
  const [follow, setFollow] = useState<string | null>(null);
  return (
    <GeoMap
      title="Live flights" layers={[flights()]} search={search}
      selected={selected} onSelect={(s) => { spy?.(s); setSelected(s); }} followId={follow} onFollowChange={setFollow}
      renderSelected={false}
    />
  );
}

afterEach(() => { cleanup(); seen.length = 0; zoomInAt.mockReset(); });

const openFind = async () => { const field = screen.getByRole('combobox', { name: /Find in Live flights/ }); await userEvent.click(field); return field; };

describe('Find', () => {
  it('finds by a search word, chooses the feature, moves the map to it and offers Follow, by keyboard', async () => {
    const spy = vi.fn();
    render(<Host onSelect={spy} />);
    await screen.findByTestId('canvas');
    const field = await openFind();
    await userEvent.type(field, 'g-stba');
    expect(screen.getByRole('option', { name: /BAW120/ })).toBeTruthy();
    await userEvent.keyboard('{Enter}');
    expect(spy).toHaveBeenCalledWith({ layer: 'f', key: 'p3' });
    expect(last().reveal).toMatchObject({ layer: 'f', key: 'p3', seq: 1 });
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('BAW120 chosen: Flights. Heading 0°, speed 200 m/s.'));
    await userEvent.click(screen.getByRole('button', { name: 'Follow BAW120' }));
    expect(screen.getByRole('button', { name: 'Following BAW120' })).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Following BAW120'));
  });

  it('opens its results only once something is typed, and says when nothing matches', async () => {
    render(<Host />);
    await screen.findByTestId('canvas');
    const field = await openFind();
    expect(field.getAttribute('aria-expanded')).toBe('false');
    await userEvent.keyboard('zzz');
    expect(field.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByText('No matches.').length).toBeGreaterThan(0);
  });

  it('without onSelect, still moves the map to the pick and says "shown", not "chosen"', async () => {
    render(<GeoMap title="Live flights" layers={[flights()]} />);
    await screen.findByTestId('canvas');
    await userEvent.type(await openFind(), 'dlh');
    await userEvent.keyboard('{Enter}');
    expect(last().reveal).toMatchObject({ layer: 'f', key: 'p2', seq: 1 });
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('DLH4 shown: Flights. Heading 180°, speed 200 m/s.'));
  });

  it('"/" in the map goes to the search; in the search it is a slash', async () => {
    render(<Host />);
    await screen.findByTestId('canvas');
    const surface = document.querySelector<HTMLElement>('canvas[data-geomap-part="surface"]')!;
    surface.focus();
    await userEvent.keyboard('/');
    const field = screen.getByRole('combobox', { name: /Find in Live flights/ }) as HTMLInputElement;
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(field.value).toBe('');
    await userEvent.keyboard('a/b');
    expect(field.value).toBe('a/b');
  });

  it('is left out with search={false}', async () => {
    render(<Host search={false} />);
    await screen.findByTestId('canvas');
    expect(screen.queryByRole('combobox', { name: /Find in/ })).toBeNull();
    expect(screen.queryByRole('search')).toBeNull();
  });

});

describe('several features under one click', () => {
  it('lists them in a named menu, nearest first; a pick chooses one and focus goes back to the map', async () => {
    const spy = vi.fn();
    render(<Host onSelect={spy} />);
    await screen.findByTestId('canvas');
    act(() => last().onChoose!([{ layer: 'f', key: 'p3', name: 'BAW120' }, { layer: 'f', key: 'p1', name: 'BAW12' }, { layer: 'f', key: 'p2', name: 'DLH4' }], { x: 200, y: 150 }));
    const menu = screen.getByRole('menu', { name: '3 here: BAW120, BAW12, DLH4' });
    expect(within(menu).getAllByRole('menuitem').map((m) => m.textContent)).toEqual(['BAW120', 'BAW12', 'DLH4']);
    await waitFor(() => expect(document.activeElement).toBe(within(menu).getAllByRole('menuitem')[0]));
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(spy).toHaveBeenCalledWith({ layer: 'f', key: 'p1' });
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('BAW12 chosen: Flights. Heading 90°, speed 220 m/s.'));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement?.getAttribute('data-geomap-part')).toBe('surface');
  });

  it('past the most rows, offers "Zoom in here" at the click', async () => {
    render(<Host />);
    await screen.findByTestId('canvas');
    const many = Array.from({ length: 15 }, (_, i) => ({ layer: 'f', key: `k${i}`, name: `FL${i}` }));
    act(() => last().onChoose!(many, { x: 300, y: 120 }));
    const menu = screen.getByRole('menu', { name: '15 here: FL0, FL1, FL2, …' });
    expect(within(menu).getAllByRole('menuitem')).toHaveLength(12 + 1);
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Zoom in here (3 more)' }));
    expect(zoomInAt).toHaveBeenCalledWith({ x: 300, y: 120 });
  });

  it('is not offered without onSelect (nothing to choose)', async () => {
    render(<GeoMap title="Live flights" layers={[flights()]} />);
    await screen.findByTestId('canvas');
    expect(last().onChoose).toBeUndefined();
  });
});
