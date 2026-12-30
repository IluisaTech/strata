// @vitest-environment jsdom
/**
 *  - A hidden layer (uncontrolled, controlled, from the panel or the menu) is
 *    not drawn, not found, and is said and told to the app;
 *  - The menu lists what is under the pointer first (each opens its card, a
 *    moving one can be followed), then the app's rows, then the map's own; its
 *    heading is the point; Copy coordinates writes "lat, lng" and says so;
 *  - `layersPanel={false}`, `contextMenu={false}` and `search={false}` turn each
 *    overlay off. And the panel itself (`MapLayers`): checkboxes with two or
 *    more layers, the key alone with one.
 */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import type { GeoMapCanvasProps } from './GeoMapCanvas';
import type { GeoMapSelection } from './model';
import { MapLayers } from './MapLayers';
import { coordsText, mapMenuItems, wrapLon } from './MapMenu';

const seen: GeoMapCanvasProps[] = [];
const api = { zoomTo: vi.fn(), zoomInAt: vi.fn(), centreAt: vi.fn(), zoomOut: vi.fn(), reset: vi.fn() };
vi.mock('./GeoMapCanvas', () => ({
  default: (props: GeoMapCanvasProps) => {
    seen.push(props);
    if (props.api) props.api.current = api;
    return <div data-testid="canvas">{props.find}{props.card}<canvas data-geomap-part="surface" tabIndex={0} /></div>;
  },
}));

const { GeoMap } = await import('./GeoMap');
type Layer = import('./model').GeoMapLayer;
const last = () => seen.at(-1)!;

interface Site { id: string; name: string; lon: number; lat: number }
const sites: Site[] = [{ id: 's1', name: 'Lyon', lon: 4.8, lat: 45.7 }, { id: 's2', name: 'Bern', lon: 7.4, lat: 46.9 }];
interface Plane { id: string; call: string; lon: number; lat: number; hd: number; sp: number }
const planes: Plane[] = [{ id: 'p1', call: 'LX12', lon: 6, lat: 46, hd: 90, sp: 220 }];
const layers: Layer[] = [
  { id: 'sites', kind: 'points', label: 'Sites', data: sites, name: (s: Site) => s.name, position: (s: Site) => [s.lon, s.lat] } as Layer,
  { id: 'flights', kind: 'points', label: 'Flights', data: planes, name: (p: Plane) => p.call, position: (p: Plane) => [p.lon, p.lat], motion: { heading: (p: Plane) => p.hd, speed: (p: Plane) => p.sp } } as Layer,
];
const drawn = () => last().layers.map((l) => l.id);
const said = () => screen.getAllByRole('status').map((s) => s.textContent).join(' | ');

function Host(props: Partial<import('./GeoMap').GeoMapProps>) {
  const [selected, setSelected] = useState<GeoMapSelection | null>(null);
  const [follow, setFollow] = useState<string | null>(null);
  return <GeoMap title="Sites and flights" layers={layers} selected={selected} onSelect={setSelected} followId={follow} onFollowChange={setFollow} {...props} />;
}
const openMenu = (found: { layer: string; key: string; name: string }[] = []) => act(() => { last().onMenu!({ at: { x: 200, y: 120 }, lngLat: [366.123456, 45.5], found }); });
const rows = () => screen.getAllByRole('menuitem').map((m) => m.textContent);

afterEach(() => { cleanup(); seen.length = 0; vi.clearAllMocks(); });

describe('hidden layers', () => {
  it('a layer hidden from the panel is not drawn, not found, and is said and told', async () => {
    const onLayersChange = vi.fn();
    render(<Host onLayersChange={onLayersChange} />);
    await screen.findByTestId('canvas');
    expect(drawn()).toEqual(['sites', 'flights']);
    expect(last().layerRows).toEqual([{ id: 'sites', label: 'Sites', shown: true }, { id: 'flights', label: 'Flights', shown: true }]);
    act(() => last().onShowLayer!('flights', false));
    expect(drawn()).toEqual(['sites']);
    expect(last().layerRows![1]).toEqual({ id: 'flights', label: 'Flights', shown: false });
    expect(onLayersChange).toHaveBeenLastCalledWith(['flights']);
    expect(said()).toContain('Flights hidden.');
    // Find no longer lists it, and says why.
    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.keyboard('LX');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('Not searching hidden Flights')).toBeTruthy();
    act(() => last().onShowLayer!('flights', true));
    expect(drawn()).toEqual(['sites', 'flights']);
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([expect.stringMatching(/^LX12/)]);
  });

  it('controlled: hiddenLayers decides; without onLayersChange nothing can switch it', async () => {
    const { rerender } = render(<Host hiddenLayers={['sites']} />);
    await screen.findByTestId('canvas');
    expect(drawn()).toEqual(['flights']);
    expect(last().onShowLayer).toBeUndefined();
    rerender(<Host hiddenLayers={[]} />);
    expect(drawn()).toEqual(['sites', 'flights']);
  });

  it('defaultHiddenLayers starts hidden, then the person decides', async () => {
    render(<Host defaultHiddenLayers={['flights']} />);
    await screen.findByTestId('canvas');
    expect(drawn()).toEqual(['sites']);
    act(() => last().onShowLayer!('flights', true));
    expect(drawn()).toEqual(['sites', 'flights']);
  });
});

describe('the right-click menu', () => {
  it('on empty map: the point as its heading, then the map\'s rows', async () => {
    render(<Host />);
    await screen.findByTestId('canvas');
    openMenu();
    const menu = screen.getByRole('menu');
    expect(menu.closest('[data-context-menu]')!.querySelector('[data-context-menu-heading]')!.textContent).toBe('45.500° N, 6.123° E');
    expect(rows()).toEqual(['Centre here', 'Zoom in here', 'Zoom out', 'Copy coordinates', 'Layers', 'Reset view']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Centre here' }));
    expect(api.centreAt).toHaveBeenCalledWith([366.123456, 45.5]);
  });

  it('on a feature: it first (opens its card), Follow beside a moving one; the app\'s rows above the map\'s', async () => {
    const contextActions = vi.fn(() => [{ label: 'Report a problem here', onSelect: vi.fn() }]);
    render(<Host contextActions={contextActions} />);
    await screen.findByTestId('canvas');
    openMenu([{ layer: 'flights', key: 'p1', name: 'LX12' }]);
    expect(rows()).toEqual(['LX12', 'Follow LX12', 'Report a problem here', 'Centre here', 'Zoom in here', 'Zoom out', 'Copy coordinates', 'Layers', 'Reset view']);
    expect(contextActions).toHaveBeenCalledWith({ lngLat: [366.123456, 45.5], features: [{ layer: 'flights', key: 'p1', name: 'LX12', layerLabel: 'Flights' }] });
    expect(screen.getAllByRole('separator')).toHaveLength(2);
    await userEvent.click(screen.getByRole('menuitem', { name: 'LX12' }));
    expect(screen.getByRole('region', { name: 'LX12: details' })).toBeTruthy();
  });

  it('Copy coordinates writes "lat, lng" and says so', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<Host />);
    await screen.findByTestId('canvas');
    openMenu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Copy coordinates' }));
    expect(writeText).toHaveBeenCalledWith('45.50000, 6.12346');
    await screen.findByText('Copied 45.50000, 6.12346.');
  });

  it('Layers › switches a layer, a checked row per layer', async () => {
    render(<Host />);
    await screen.findByTestId('canvas');
    openMenu();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Layers' }));
    const boxes = screen.getAllByRole('menuitemcheckbox');
    expect(boxes.map((b) => [b.textContent, b.getAttribute('aria-checked')])).toEqual([['Sites', 'true'], ['Flights', 'true']]);
    await userEvent.click(boxes[0]);
    expect(drawn()).toEqual(['flights']);
  });

  it('each overlay turns off by its prop', async () => {
    render(<Host contextMenu={false} layersPanel={false} search={false} />);
    await screen.findByTestId('canvas');
    expect(last().onMenu).toBeUndefined();
    expect(last().layersPanel).toBe(false);
    expect(screen.queryByRole('search')).toBeNull();
  });
});

describe('the menu rows', () => {
  const base = { lngLat: [0, 0] as [number, number], app: [], layers: [], centre: vi.fn(), zoomIn: vi.fn(), zoomOut: vi.fn(), copy: vi.fn(), reset: vi.fn() };
  it('several moving features: each a submenu with Details and Follow', () => {
    const found = [{ layer: 'f', key: 'a', name: 'A', layerLabel: 'F', moving: true }, { layer: 'f', key: 'b', name: 'B', layerLabel: 'F', moving: true }];
    const items = mapMenuItems({ ...base, found, choose: vi.fn(), follow: vi.fn() });
    const first = items[0] as { label: string; items?: { label: string }[] };
    expect(first.label).toBe('A');
    expect(first.items!.map((i) => i.label)).toEqual(['Details', 'Follow']);
  });
  it('lists at most eight, then "Zoom in here (N more)"', () => {
    const found = Array.from({ length: 11 }, (_, i) => ({ layer: 'f', key: String(i), name: `P${i}`, layerLabel: 'F' }));
    const items = mapMenuItems({ ...base, found, choose: vi.fn() });
    expect((items[8] as { label: string }).label).toBe('Zoom in here (3 more)');
  });
  it('coordinates: latitude first, five places, the longitude wrapped', () => {
    expect(coordsText([-190, 10])).toBe('10.00000, 170.00000');
    expect(wrapLon(540)).toBe(-180);
  });
});

describe('MapLayers', () => {
  const props = { label: 'Map', counts: { a: 1200, b: 3 }, keyLayers: [], tokens: null, canvasLayers: [], open: true, onOpen: vi.fn(), bodyId: 'k' };
  it('two or more layers: "Layers", a checkbox per layer with its count in view', async () => {
    const onShow = vi.fn();
    render(<MapLayers {...props} rows={[{ id: 'a', label: 'Flights', shown: true }, { id: 'b', label: 'Hubs', shown: false }]} onShow={onShow} />);
    const panel = screen.getByRole('region', { name: 'Map: layers' });
    expect(within(panel).getByRole('button', { name: 'Layers' }).getAttribute('aria-expanded')).toBe('true');
    const list = within(panel).getByRole('list', { name: 'Map: layers' });
    const boxes = within(list).getAllByRole('checkbox');
    expect(boxes.map((b) => (b as HTMLInputElement).checked)).toEqual([true, false]);
    expect(within(list).getByText('1,200')).toBeTruthy();
    await userEvent.click(within(list).getByRole('checkbox', { name: /Hubs/ }));
    expect(onShow).toHaveBeenCalledWith('b', true);
  });
  it('one layer: the key alone, no checkbox', () => {
    render(<MapLayers {...props} rows={[{ id: 'a', label: 'Flights', shown: true }]} onShow={vi.fn()} />);
    expect(screen.getByRole('region', { name: 'Map: key' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Key' })).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
  it('under its row, a layer\'s keys do not repeat its name ("Heading", "Altitude")', () => {
    const tokens = { canvas: '#fafafa', surface: '#ffffff', sunken: '#f2f2f4', edge: '#e4e4e7', edgeStrong: '#c9c9d0', ink: '#1c1d21', inkMuted: '#5a5c65', selected: '#1c1d21', series: ['#2a6fc9'], tones: {} };
    const keyLayers = [
      { id: 'a', label: 'Flights', kind: 'moving' as const, capMs: 2000, hollow: 0, filled: 3 },
      { id: 'a', label: 'Flights', kind: 'shades' as const, title: 'Altitude', steps: [{ label: '1 to 2 km', count: 3 }] },
    ];
    render(<MapLayers {...props} tokens={tokens} keyLayers={keyLayers} canvasLayers={[{ id: 'a' } as never]} rows={[{ id: 'a', label: 'Flights', shown: true }, { id: 'b', label: 'Hubs', shown: true }]} onShow={vi.fn()} />);
    const titles = [...document.querySelectorAll('[data-legend-title]')].map((e) => e.textContent);
    expect(titles).toEqual(['Altitude']);
    expect(screen.getByText('Heading')).toBeTruthy();
  });
  it('folded: the button only', async () => {
    const onOpen = vi.fn();
    render(<MapLayers {...props} open={false} onOpen={onOpen} rows={[{ id: 'a', label: 'Flights', shown: true }, { id: 'b', label: 'Hubs', shown: true }]} onShow={vi.fn()} />);
    expect(screen.queryByRole('checkbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Layers' }));
    expect(onOpen).toHaveBeenCalledWith(true);
  });
});
