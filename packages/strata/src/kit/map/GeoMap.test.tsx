// @vitest-environment jsdom
/**
 * The figure's name and generated description, no table and no menu of the kit's
 * own (the app's `actions` only), a chosen feature said with its values, places
 * without coordinates listed, the loading, empty and failed states, the
 * off-origin refusal, and a layer with no `name` failing closed. Slice 2:
 * per-kind values and keys, and the time slider's keyboard and Play.
 */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GeoMapCanvasProps } from './GeoMapCanvas';

const seen: GeoMapCanvasProps[] = [];
let canvasThrows = false;
vi.mock('./GeoMapCanvas', () => ({
  default: (props: GeoMapCanvasProps) => {
    if (canvasThrows) throw new Error('chunk failed');
    seen.push(props);
    return <div data-testid="canvas" data-layers={props.layers.map((l) => l.id).join(',')}>{props.find}{props.followChip}{props.time}{props.status}{props.card}{props.foot}{props.attribution && <p>{props.attribution}</p>}</div>;
  },
}));

const { GeoMap } = await import('./GeoMap');
type Layer = import('./model').GeoMapLayer;

const FIX = join(__dirname, 'fixtures');
const regions = JSON.parse(readFileSync(join(FIX, 'regions.geojson'), 'utf8'));
const sites = JSON.parse(readFileSync(join(FIX, 'sites.json'), 'utf8')) as { id: string; name: string; lat: number | null; lon: number | null; weight: number; state: string }[];

const choropleth: Layer = {
  id: 'regions', kind: 'choropleth', label: 'Open incidents by region', data: regions,
  value: (f) => f.properties.open as number, name: (f) => `${f.properties.region}: ${f.properties.open} open`,
  columns: [{ key: 'region', header: 'Region', value: (f) => f.properties.region as string }],
};
const points: Layer = { id: 'sites', kind: 'points', label: 'Sites', data: sites, cluster: true, size: (s) => s.weight, name: (s) => s.name };

afterEach(() => { cleanup(); seen.length = 0; canvasThrows = false; });

describe('GeoMap shell', () => {
  it('is a figure named by its title and described by a sentence from the data', async () => {
    render(<GeoMap title="Open incidents" layers={[choropleth, points]} />);
    const fig = screen.getByRole('figure', { name: 'Open incidents' });
    const desc = document.getElementById(fig.getAttribute('aria-describedby')!)!;
    expect(desc.textContent).toBe('Open incidents by region: 8 areas in 5 classes; highest Dunmere: 42 open. Sites: 14 places; 1 not reporting; 2 without a location, listed.');
    expect((await screen.findByTestId('canvas')).getAttribute('data-layers')).toBe('regions,sites');
    // The canvas gets the description's id for its surface.
    expect(seen.at(-1)!.describedBy).toBe(fig.getAttribute('aria-describedby'));
  });

  it('lists places with no coordinates under the map, never drops them', async () => {
    const onSelect = vi.fn();
    render(<GeoMap title="Sites" layers={[points]} onSelect={onSelect} />);
    await screen.findByTestId('canvas');
    expect(screen.getByText('Not on the map (no location): 2')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Site 13: healthy, 4 units, no location' }));
    expect(onSelect).toHaveBeenCalledWith({ layer: 'sites', key: 's13' });
    // Only located points go to the canvas.
    expect(seen.at(-1)!.layers[0].collection.features).toHaveLength(12);
  });

  it('shows no table, no Map | List switch and no menu of its own', async () => {
    render(<GeoMap title="Open incidents" layers={[choropleth, points]} />);
    await screen.findByTestId('canvas');
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('radio', { name: 'List' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open incidents: more' })).toBeNull();
    expect(screen.queryByRole('button', { name: /table/i })).toBeNull();
  });

  it('puts the app\'s actions in a ⋯ menu at the end of the head; geoMapCsv is every layer\'s rows as one CSV', async () => {
    const { geoMapCsv } = await import('./GeoMap');
    let csv = '';
    const head = () => document.querySelector('[data-geomap-part="head"]')!;
    render(<GeoMap title="Open incidents" layers={[choropleth, points]} actions={[{ label: 'Download CSV', onSelect: () => { csv = geoMapCsv([choropleth, points]); } }]} />);
    const more = screen.getByRole('button', { name: 'Open incidents: more' });
    expect(head().lastElementChild!.contains(more)).toBe(true);
    more.focus();
    await userEvent.keyboard('{Enter}');
    const item = await screen.findByRole('menuitem', { name: 'Download CSV' });
    await waitFor(() => expect(document.activeElement).toBe(item));
    await userEvent.keyboard('{Enter}');
    const lines = csv.trim().split('\r\n');
    expect(lines[0].startsWith('Layer,Name,On the map')).toBe(true);
    expect(lines).toHaveLength(1 + 8 + 14);
    expect(lines.filter((l) => l.startsWith('Sites,') && l.includes(',No'))).toHaveLength(2);
  });

  it('says a chosen feature with its values, once per choice', async () => {
    const { rerender } = render(<GeoMap title="Open incidents" layers={[choropleth]} selected={null} />);
    await screen.findByTestId('canvas');
    rerender(<GeoMap title="Open incidents" layers={[choropleth]} selected={{ layer: 'regions', key: '1' }} />);
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/^Ashford: 3 open chosen: Open incidents by region\. Value 3, class .+, region Ashford\.$/));
  });

  it('keeps the title and the app\'s ⋯ in the head; Find and Follow go on the map, Find first', async () => {
    const flights: Layer = { id: 'f', kind: 'points', label: 'Flights', data: [{ id: 'a', name: 'DLH4', lon: 1, lat: 50, t: Date.now() }], name: (r: { name: string }) => r.name, motion: { at: (r: { t: number }) => r.t } } as unknown as Layer;
    render(<GeoMap title="Live" layers={[flights]} selected={{ layer: 'f', key: 'a' }} followId={null} onFollowChange={() => {}} actions={[{ label: 'Open', onSelect: () => {} }]} />);
    const head = [...document.querySelector('[data-geomap-part="head"]')!.children].map((c) => c.getAttribute('data-geomap-part'));
    expect(head).toEqual(['title', 'tools']);
    const parts = [...document.querySelector('[data-geomap-part="tools"]')!.children].map((c) => c.getAttribute('data-geomap-part'));
    expect(parts).toEqual(['more']);
    // On the map (the canvas's left column), the search, then Follow.
    const onMap = [...screen.getByTestId('canvas').querySelectorAll('[data-geomap-part="find"], [data-geomap-part="follow"]')].map((c) => c.getAttribute('data-geomap-part'));
    expect(onMap).toEqual(['find', 'follow']);
  });

  it('says loading, empty and failed in the kit\'s words', async () => {
    const { rerender } = render(<GeoMap title="Sites" layers={[]} loading />);
    expect(document.querySelector('[aria-busy="true"]')).toBeTruthy();
    rerender(<GeoMap title="Sites" layers={[{ ...points, data: [] } as Layer]} />);
    expect(screen.getByText('Nothing to show on the map yet.')).toBeTruthy();
    const retry = vi.fn();
    rerender(<GeoMap title="Sites" layers={[points]} error={new Error('503')} onRetry={retry} />);
    expect(screen.getByText(/could not be read/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /Retry/ }));
    expect(retry).toHaveBeenCalled();
  });

  it('shows the error with Retry when the canvas chunk fails; Find still chooses', async () => {
    canvasThrows = true;
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<GeoMap title="Sites" layers={[points]} />);
    expect(await screen.findByText(/could not be drawn/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /table/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Retry/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Find in Sites/ })).toBeTruthy();
    err.mockRestore();
  });

  it('refuses a basemap or worker off this origin before the engine loads', () => {
    render(<GeoMap title="Sites" layers={[points]} basemap={{ pmtiles: 'https://tiles.example.com/planet.pmtiles' }} />);
    expect(screen.getByText(/loads tiles from this site only/)).toBeTruthy();
    expect(screen.queryByTestId('canvas')).toBeNull();
    cleanup();
    render(<GeoMap title="Sites" layers={[points]} workerUrl="https://cdn.example.com/worker.mjs" />);
    expect(screen.queryByTestId('canvas')).toBeNull();
  });

  it('takes a same-origin archive and passes it to the canvas', async () => {
    render(<GeoMap title="Sites" layers={[points]} basemap={{ pmtiles: '/files/basemap.pmtiles', attribution: 'Test data' }} />);
    await screen.findByTestId('canvas');
    expect(seen.at(-1)!.basemap).toEqual({ pmtiles: '/files/basemap.pmtiles', attribution: 'Test data' });
    expect(screen.getByText('Test data')).toBeTruthy();
  });

  it('fails closed on a layer without a name function', () => {
    const bad = { id: 'x', kind: 'points', label: 'X', data: sites } as unknown as Layer;
    render(<GeoMap title="Sites" layers={[bad]} />);
    expect(screen.getByText('This map cannot be drawn.')).toBeTruthy();
    expect(screen.queryByTestId('canvas')).toBeNull();
  });

  it('builds the legend from the classes, with counts that add up', async () => {
    render(<GeoMap title="Open incidents" layers={[choropleth]} />);
    await screen.findByTestId('canvas');
    const legend = seen.at(-1)!.legend;
    expect(legend).toHaveLength(1);
    const l = legend[0];
    if (l.kind !== 'classes') throw new Error('not a class key');
    expect(l.classes.map((c) => c.count).reduce((x, y) => x + y, 0)).toBe(8);
    expect(l.classes.every((c) => c.label.length > 0)).toBe(true);
  });
});

const routes = JSON.parse(readFileSync(join(FIX, 'routes.geojson'), 'utf8'));
const events = JSON.parse(readFileSync(join(FIX, 'events.json'), 'utf8')) as { id: string; name: string; lon: number; lat: number; weight: number; month: number }[];
const lines: Layer = {
  id: 'routes', kind: 'lines', label: 'Routes', data: routes, at: (f) => f.properties.opened as number,
  category: (f) => f.properties.category as string, value: (f) => f.properties.capacity as number, name: (f) => f.properties.name as string,
};
const heat: Layer = { id: 'events', kind: 'heatmap', label: 'Events', data: events, at: (e) => e.month, weight: (e) => e.weight, name: (e) => e.name };
const extrusion: Layer = {
  id: 'height', kind: 'extrusion', label: 'Open by region', data: regions,
  value: (f, step = 5) => (f.properties.monthly as number[])[step], name: (f) => f.properties.region as string,
};
const MONTHS = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];

describe('GeoMap slice 2: lines, heatmap, extrusion, time', () => {
  it('says each kind\'s values: category, value and length; weight; value and class', async () => {
    const { prepareLayers } = await import('./model');
    const { rowFacts } = await import('./facts');
    const [ext, ln, ht] = prepareLayers([extrusion, lines, heat], () => undefined);
    expect(ln.rows).toHaveLength(9);
    expect(ln.rows.every((r) => /^(Live|Planned|Retired), value \d+, \d+(\.\d)? km$/.test(rowFacts(ln, r)))).toBe(true);
    expect(ht.rows).toHaveLength(120);
    expect(rowFacts(ht, ht.rows[0])).toMatch(/^Weight \d+/);
    expect(rowFacts(ext, ext.rows[0])).toMatch(/^Value \d+, class /);
  });

  it('builds a key per kind: dashes per category, the heat bar, classes with height, the hollow ring', async () => {
    render(<GeoMap title="Network" layers={[extrusion, lines, heat, points]} />);
    await screen.findByTestId('canvas');
    const kinds = Object.fromEntries(seen.at(-1)!.legend.map((l) => [l.id, l]));
    expect(kinds.routes).toEqual({ id: 'routes', label: 'Routes', kind: 'lines', categories: [{ label: 'Live', count: 4 }, { label: 'Planned', count: 3 }, { label: 'Retired', count: 2 }] });
    expect(kinds.events).toMatchObject({ kind: 'heat' });
    expect(kinds.height).toMatchObject({ kind: 'classes', extruded: true });
    expect(kinds.sites).toEqual({ id: 'sites', label: 'Sites', kind: 'points', hollow: 1, filled: 11 });
  });

  it('steps through time by keyboard; the description and the canvas follow', async () => {
    const onChange = vi.fn();
    render(<GeoMap title="Network" layers={[lines, heat]} time={{ steps: MONTHS, defaultValue: 0, onChange }} />);
    const fig = screen.getByRole('figure', { name: 'Network' });
    const desc = () => document.getElementById(fig.getAttribute('aria-describedby')!)!.textContent;
    const slider = screen.getByRole('slider', { name: 'Network: time' });
    expect(slider.getAttribute('aria-valuetext')).toBe('May');
    expect(desc()).toMatch(/^At May\. Routes: 3 lines/);
    expect(screen.getByText('At May')).toBeTruthy();
    slider.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith(1);
    expect(slider.getAttribute('aria-valuetext')).toBe('Jun');
    expect(desc()).toMatch(/^At Jun\. Routes: 2 lines/);
    await userEvent.keyboard('{End}');
    expect(slider.getAttribute('aria-valuetext')).toBe('Oct');
    await screen.findByTestId('canvas');
    await waitFor(() => expect(seen.at(-1)!.layers.find((l) => l.id === 'events')!.collection.features).toHaveLength(20));
  });

  it('plays one step a second, stops at the end, and pauses on a key', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<GeoMap title="Network" layers={[heat]} time={{ steps: MONTHS, defaultValue: 3, mode: 'upTo' }} />);
      const slider = screen.getByRole('slider', { name: 'Network: time' });
      const play = screen.getByRole('button', { name: 'Play' });
      await user.click(play);
      expect(screen.getByRole('button', { name: 'Pause' }).getAttribute('aria-pressed')).toBe('true');
      await act(async () => { vi.advanceTimersByTime(1000); });
      expect(slider.getAttribute('aria-valuetext')).toBe('Sep');
      await act(async () => { vi.advanceTimersByTime(1000); });
      expect(slider.getAttribute('aria-valuetext')).toBe('Oct');
      await act(async () => { vi.advanceTimersByTime(3000); });
      expect(slider.getAttribute('aria-valuetext')).toBe('Oct');
      expect(screen.getByRole('button', { name: 'Play' }).getAttribute('aria-pressed')).toBe('false');
      // Play from the end starts over; a key on the slider pauses.
      await user.click(screen.getByRole('button', { name: 'Play' }));
      expect(slider.getAttribute('aria-valuetext')).toBe('May');
      slider.focus();
      await user.keyboard('{ArrowRight}');
      expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
      await act(async () => { vi.advanceTimersByTime(3000); });
      expect(slider.getAttribute('aria-valuetext')).toBe('Jun');
    } finally {
      vi.useRealTimers();
    }
  });

  it('fails closed on lines with more categories than dashes', () => {
    const many = { ...routes, features: routes.features.map((f: { properties: object }, i: number) => ({ ...f, properties: { ...f.properties, category: `C${i}` } })) };
    render(<GeoMap title="Network" layers={[{ ...lines, data: many } as Layer]} time={{ steps: MONTHS, mode: 'upTo' }} />);
    expect(screen.getByText('This map cannot be drawn.')).toBeTruthy();
    expect(screen.queryByRole('slider')).toBeNull();
  });
});

describe('reading the tokens', () => {
  it('reads each colour with transitions off (reduced motion sets a tiny duration on every element)', async () => {
    const { readMapTokens } = await import('./style');
    const host = document.createElement('div');
    document.body.appendChild(host);
    const transitions: string[] = [];
    const real = window.getComputedStyle.bind(window);
    const spy = vi.spyOn(window, 'getComputedStyle').mockImplementation((el: Element, pseudo?: string | null) => {
      transitions.push((el as HTMLElement).style.transition);
      return real(el, pseudo);
    });
    try {
      readMapTokens(host);
    } finally {
      spy.mockRestore();
      host.remove();
    }
    expect(transitions.length).toBeGreaterThan(10);
    expect(new Set(transitions)).toEqual(new Set(['none']));
  });
});
