// @vitest-environment jsdom
/**
 * The key (classes, "No data" and the rows that match no area), the card for a
 * chosen area (its name, value and class, or "No data"), Find by an area's name,
 * the time slider moving the values without new shapes, an outline layer over a
 * filled one, and levels by zoom (states out, counties in) with only the "Zoom
 * in" chip.
 */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GeoMapCanvasProps } from './GeoMapCanvas';
import type { GeoMapAreaEntry, GeoMapLayer, LonLat } from './model';

const seen: GeoMapCanvasProps[] = [];
vi.mock('./GeoMapCanvas', () => ({
  default: (props: GeoMapCanvasProps) => {
    seen.push(props);
    if (props.api) props.api.current = { zoomTo: vi.fn(), zoomInAt: vi.fn(), centreAt: vi.fn(), zoomOut: vi.fn(), reset: vi.fn() };
    return <div data-testid="canvas">{props.find}{props.time}{props.status}{props.card}<canvas data-geomap-part="surface" tabIndex={0} /></div>;
  },
}));

const { GeoMap } = await import('./GeoMap');
const last = () => seen.at(-1)!;

const INDEX: GeoMapAreaEntry[] = [
  { id: '17031', name: 'Cook County, IL', at: [-87.8, 41.8] as LonLat, search: 'IL' },
  { id: '06037', name: 'Los Angeles County, CA', at: [-118.2, 34.3] as LonLat, search: 'CA' },
  { id: '48201', name: 'Harris County, TX', at: [-95.4, 29.8] as LonLat, search: 'TX' },
  { id: '36061', name: 'New York County, NY', at: [-73.97, 40.78] as LonLat, search: 'NY' },
];
const STATES: GeoMapAreaEntry[] = [{ id: '17', name: 'Illinois', at: [-89.2, 40] as LonLat }];
interface Row { fips: string; monthly: number[] }
const ROWS: Row[] = [
  { fips: '17031', monthly: [10, 20] }, { fips: '06037', monthly: [40, 5] }, { fips: '48201', monthly: [25, 30] }, { fips: '99999', monthly: [1, 1] },
];
const layers = (): GeoMapLayer[] => [
  {
    kind: 'areas', id: 'counties', label: 'Counties', data: ROWS, rowId: (r: Row) => r.fips, value: (r: Row, s?: number) => r.monthly[s ?? 0], classes: 2,
    shapes: { pmtiles: '/us-areas.pmtiles', sourceLayer: 'counties', idProperty: 'GEOID', index: INDEX },
  },
  { kind: 'areas', id: 'states', label: 'States', shapes: { pmtiles: '/us-areas.pmtiles', sourceLayer: 'states', idProperty: 'GEOID', index: STATES } },
];

afterEach(() => { cleanup(); seen.length = 0; });

describe('areas in the map', () => {
  it('the key: each class, "No data" with its count, and the rows that match no area', async () => {
    render(<GeoMap title="Values by county" layers={layers()} />);
    await screen.findByTestId('canvas');
    const key = last().legend.find((l) => l.id === 'counties');
    expect(key).toMatchObject({ kind: 'classes', noData: 1, unmatched: 1 });
    expect(key && key.kind === 'classes' ? key.classes.reduce((n, c) => n + c.count, 0) : 0).toBe(3);
    // Outlines have no key of their own; the layer still draws, over the counties.
    expect(last().legend.some((l) => l.id === 'states')).toBe(false);
    expect(last().layers.map((l) => l.id)).toEqual(['counties', 'states']);
  });

  it('a chosen area\'s card: its name, value and class; one with no row says "No data"', async () => {
    function Host({ k }: { k: string }) {
      return <GeoMap title="Values by county" layers={layers()} selected={{ layer: 'counties', key: k }} onSelect={() => {}} />;
    }
    const { rerender } = render(<Host k="06037" />);
    const card = await screen.findByRole('region', { name: 'Los Angeles County, CA: details' });
    expect([...card.querySelectorAll('li')].map((l) => l.textContent)).toEqual(['Value 40', 'Class 25 or more']);
    rerender(<Host k="36061" />);
    const empty = await screen.findByRole('region', { name: 'New York County, NY: details' });
    expect([...empty.querySelectorAll('li')].map((l) => l.textContent)).toEqual(['No data']);
  });

  it('Find reaches an area by its name or its index words, with or without data', async () => {
    render(<GeoMap title="Values by county" layers={layers()} onSelect={() => {}} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Find in Values by county/ }));
    await userEvent.keyboard('harris');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([expect.stringContaining('Harris County, TX')]);
    await userEvent.clear(screen.getByRole('combobox', { name: /Find in Values by county/ }));
    await userEvent.keyboard('ny');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([expect.stringContaining('New York County, NY')]);
  });

  it('the time slider moves the classes; the shapes stay the same object', async () => {
    function Host({ step }: { step: number }) {
      return <GeoMap title="Values by county" layers={layers()} time={{ steps: ['January', 'February'], value: step, onChange: () => {} }} />;
    }
    const { rerender } = render(<Host step={0} />);
    await screen.findByTestId('canvas');
    const a = last().layers.find((l) => l.id === 'counties')!;
    act(() => { rerender(<Host step={1} />); });
    const b = last().layers.find((l) => l.id === 'counties')!;
    expect(b.collection).toBe(a.collection);
    expect(a.areas!.state['06037']).toBeGreaterThan(b.areas!.state['06037']);
  });

  it('levels by zoom: "Zoom in to see Counties" zoomed out; zoomed in, no "Zoom out to see States"', async () => {
    const nested = (): GeoMapLayer[] => {
      const [counties, lines] = layers();
      return [
        { kind: 'areas', id: 'state-values', label: 'States', shapes: (lines as { shapes: unknown }).shapes, data: [{ fips: '17', monthly: [1, 2] }], rowId: (r: Row) => r.fips, value: (r: Row, s?: number) => r.monthly[s ?? 0], maxZoom: 4.5 } as GeoMapLayer,
        { ...counties, minZoom: 4.5 } as GeoMapLayer,
        lines,
      ];
    };
    render(<GeoMap title="Values by county" layers={nested()} />);
    await screen.findByTestId('canvas');
    const at = (zoom: number) => ({ bbox: [-130, 20, -60, 55] as [number, number, number, number], zoom, center: [-98, 39] as LonLat });
    act(() => last().onView!(at(3)));
    expect(await screen.findByRole('button', { name: 'Zoom in to see Counties' })).toBeTruthy();
    act(() => last().onView!(at(7)));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Zoom in to see Counties' })).toBeNull());
    expect(screen.queryByRole('button', { name: /Zoom out to see/ })).toBeNull();
  });
});

