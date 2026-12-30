// @vitest-environment jsdom
/**
 * The world map is a list of named buttons first and a picture second. Every pin
 * is a `<button>` whose accessible name says the place, the counts and any
 * trouble in words; the List view says the same; a place with no coordinates is
 * still listed; and colour is never the only signal.
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { WorldMap, type WorldMapPin } from './WorldMap';
import { MAP_LATITUDES, MAP_PROJECTION, fitBox, flatFrame } from './worldMapFrame';
import { DOT_MAP, LAND_DOTS } from './worldMap/worldDots';

afterEach(cleanup);

const PINS: WorldMapPin[] = [
  { id: 'gcp:us-east1', label: 'South Carolina', name: 'South Carolina: 1 cluster, 17 services', lat: 33.19, lon: -80.01, weight: 17, state: 'healthy', stateLabel: 'Healthy', badge: 1 },
  { id: 'gcp:europe-west1', label: 'Belgium', name: 'Belgium: 2 clusters, 3 services (1 not reporting)', lat: 50.45, lon: 3.82, weight: 3, state: 'not-reporting', stateLabel: '1 not reporting', badge: 2 },
  { id: 'unplaced:premises', label: 'premises', name: 'premises: 1 cluster, 0 services', lat: null, lon: null, weight: 0, state: 'healthy', stateLabel: 'Healthy' },
];

describe('WorldMap', () => {
  it('draws every placed pin as a button with its full name', async () => {
    render(<WorldMap label="Regions with clusters" pins={PINS} />);
    // The canvas is a lazy chunk; its pins arrive once it has loaded.
    const sc = await screen.findByRole('button', { name: 'South Carolina: 1 cluster, 17 services' });
    expect(sc.tagName).toBe('BUTTON');
    expect(screen.getByRole('button', { name: 'Belgium: 2 clusters, 3 services (1 not reporting)' })).toBeTruthy();
    // The region with no coordinates is not dropped: it is listed under the map.
    expect(screen.getByRole('button', { name: 'premises: 1 cluster, 0 services' })).toBeTruthy();
    // The land is decoration; the pins are the content.
    expect(document.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('never lets colour carry a state alone', async () => {
    render(<WorldMap label="Regions" pins={PINS} />);
    const be = await screen.findByRole('button', { name: /Belgium/ });
    // Trouble is in the name and in the shape (a dashed edge), not only the tone.
    expect(be.getAttribute('aria-label')).toContain('not reporting');
    expect(be.className).toContain('border-dashed');
    const sc = screen.getByRole('button', { name: /South Carolina/ });
    expect(sc.className).not.toContain('border-dashed');
  });

  it('dashes only places nobody hears from, and the legend swatch agrees', async () => {
    const pins: WorldMapPin[] = [
      { id: 'a', label: 'Iowa', name: 'Iowa: 1 blocked', lat: 41.26, lon: -95.86, weight: 5, state: 'on-hold' },
      { id: 'b', label: 'Ashburn', name: 'Ashburn: 1 not reporting', lat: 39.04, lon: -77.49, weight: 5, state: 'not-reporting' },
    ];
    render(<WorldMap label="Fleet" pins={pins} legend={[
      { key: 'look', label: 'Needs a look', count: 1, state: 'on-hold' },
      { key: 'nr', label: 'Not reporting', count: 1, state: 'not-reporting' },
    ]} />);
    const iowa = await screen.findByRole('button', { name: /Iowa/ });
    expect(iowa.className).not.toContain('border-dashed');
    expect(screen.getByRole('button', { name: /Ashburn/ }).className).toContain('border-dashed');
    const sw = (k: string) => document.querySelector(`[data-legend-key="${k}"] [data-swatch]`) as HTMLElement;
    expect(sw('look').style.borderStyle).toBe('solid');
    expect(sw('nr').style.borderStyle).toBe('dashed');
    // A filled disc: the tone is mixed into the tint, on the pin and on its swatch alike.
    expect(iowa.getAttribute('style')).toContain('color-mix');
    expect(sw('look').getAttribute('style')).toContain('color-mix');
  });

  it('draws inert pins above choosable ones, never chosen, letting the pointer through', async () => {
    const onSelect = vi.fn();
    const pins: WorldMapPin[] = [
      { id: 'r', kind: 'region', label: 'Iowa', name: 'Iowa: can launch', lat: 41.26, lon: -95.86, state: 'ready' },
      { id: 'm', label: 'Iowa', name: 'Iowa: you run 1 cluster here', lat: 41.26, lon: -95.86, state: 'healthy', inert: true, size: 12 },
    ];
    render(<WorldMap label="Pick" pins={pins} selected={[]} onSelect={onSelect} viewSwitch={false} />);
    const mine = await screen.findByRole('button', { name: /you run/ });
    expect(mine.getAttribute('aria-pressed')).toBeNull();
    expect(mine.style.pointerEvents).toBe('none');
    expect(mine.style.width).not.toBe('');
    const buttons = [...document.querySelectorAll('[data-pin]')].map((b) => b.getAttribute('data-pin'));
    expect(buttons).toEqual(['r', 'm']);
    mine.click();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('opens a pin\'s name as one wide line away from the frame edges', async () => {
    render(<WorldMap label="Fleet" pins={PINS} />);
    await screen.findByRole('button', { name: /South Carolina/ });
    const tips = [...document.querySelectorAll('[data-pin-tip]')] as HTMLElement[];
    expect(tips.length).toBeGreaterThan(0);
    for (const t of tips) {
      expect(t.className).toContain('w-max');
      expect(t.className).not.toMatch(/(^|\s)-?translate-x-1\/2(?=.*left-0)/);
    }
  });

  it('has a list alternative that says the same, by the same names', async () => {
    const user = userEvent.setup();
    render(<WorldMap label="Regions" pins={PINS} />);
    await user.click(screen.getByRole('radio', { name: 'List' }));
    const list = document.querySelector('[data-world-map-list]') as HTMLElement;
    expect(list).toBeTruthy();
    for (const p of PINS) expect(within(list).getByRole('button', { name: p.name })).toBeTruthy();
    // The state is written beside each entry, in words.
    expect(within(list).getByText('1 not reporting')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'List' }).getAttribute('aria-checked')).toBe('true');
  });

  it('chooses pins with aria-pressed, on the map and in the list', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<WorldMap label="Regions" pins={PINS} selected={['gcp:europe-west1']} onSelect={onSelect} defaultView="list" />);
    const be = screen.getByRole('button', { name: /Belgium/ });
    expect(be.getAttribute('aria-pressed')).toBe('true');
    await user.click(screen.getByRole('button', { name: /South Carolina/ }));
    expect(onSelect).toHaveBeenCalledWith('gcp:us-east1');
  });

  it('says so when there is nothing to show', () => {
    render(<WorldMap label="Regions" pins={[]} emptyMessage="No clusters are reporting a location yet." />);
    expect(screen.getByText('No clusters are reporting a location yet.')).toBeTruthy();
  });

  it('drops its own Map/List switch when the page lists the places already', () => {
    render(<WorldMap label="Regions" pins={PINS} viewSwitch={false} />);
    expect(screen.queryByRole('radiogroup', { name: 'Regions: view as' })).toBeNull();
    expect(screen.queryByText('List')).toBeNull();
  });

  it('loads the map data from the bundle, never the network', () => {
    // CSP and sovereignty: no tile server, no fetch for shapes.
    const canvas = readFileSync(join(__dirname, 'WorldMapCanvas.tsx'), 'utf8');
    expect(canvas).toMatch(/from '\.\/worldMap\/worldDots'/);
    expect(canvas).not.toMatch(/fetch\(|https?:\/\//);
    // The land is precomputed dots, so the atlas and topojson stay out of the bundle.
    expect(canvas).not.toMatch(/world-atlas|topojson-client|geoContains/);
    // And the light wrapper keeps d3 out of whatever imports it.
    const wrapper = readFileSync(join(__dirname, 'WorldMap.tsx'), 'utf8');
    expect(wrapper).not.toMatch(/from 'd3-geo'|from 'topojson-client'|world-atlas\/|from '\.\/worldMapFrame'|worldDots/);
    expect(wrapper).toMatch(/lazy\(\(\) => import\('\.\/WorldMapCanvas'\)\)/);
  });

  it('is the mock dot matrix: Equal Earth on an 8-unit grid, cropped to −56°…80°, no globe outline', async () => {
    expect(MAP_PROJECTION).toBe('equal-earth');
    expect(MAP_LATITUDES).toEqual([-56, 80]);
    expect(DOT_MAP.step).toBe(8);
    const { projection, width, height } = flatFrame();
    expect([width, height]).toEqual([960, 412]);
    // The crop: 80° N is the top edge, 56° S the bottom (to the generator's rounding).
    expect((projection([10, 80]) as number[])[1]).toBeCloseTo(0, 3);
    expect(Math.abs((projection([10, -56]) as number[])[1] - height)).toBeLessThan(1);
    expect((projection([10, 0]) as number[])[0]).toBeCloseTo(width / 2, 3);
    const iowa = projection([-95.86, 41.26]) as number[];
    expect(iowa[0]).toBeCloseTo(231.8, 0);
    expect(iowa[1]).toBeCloseTo(87.2, 0);
    const fra = projection([8.68, 50.11]) as number[];
    expect(fra[0]).toBeCloseTo(477.1, 0);
    expect(fra[1]).toBeCloseTo(61.2, 0);
    // Every dot sits on a cell centre of the 8-unit grid, inside the frame.
    const dots = [...LAND_DOTS.matchAll(/M(\d+) (\d+)h0/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(dots.length).toBeGreaterThan(1500);
    expect(LAND_DOTS.replace(/M\d+ \d+h0/g, '')).toBe('');
    for (const [x, y] of dots) {
      expect((x - 4) % 8).toBe(0);
      expect((y - 4) % 8).toBe(0);
      expect(x).toBeLessThan(width);
      expect(y).toBeLessThan(height);
    }

    render(<WorldMap label="Regions" pins={PINS} />);
    await screen.findByRole('button', { name: /South Carolina/ });
    const svg = document.querySelector('[data-world-map-canvas] svg') as SVGSVGElement;
    expect(svg.getAttribute('viewBox')).toBe(`0 0 ${width} ${height}`);
    // The land is round-capped zero-length segments; no frame shape, no globe, no outline path.
    const land = svg.querySelector('[data-land-dots="on"]') as SVGPathElement;
    expect(land.getAttribute('d')).toBe(LAND_DOTS);
    expect(svg.querySelectorAll('path').length).toBe(1);
    expect(svg.querySelector('rect, circle')).toBeNull();
    const canvas = readFileSync(join(__dirname, 'WorldMapCanvas.tsx'), 'utf8');
    expect(canvas).not.toMatch(/geoGraticule|type: 'Sphere'/);
    const wrapper = readFileSync(join(__dirname, 'WorldMap.tsx'), 'utf8');
    expect(wrapper).toContain(`[${MAP_LATITUDES[0]}, ${MAP_LATITUDES[1]}]`);
  });

  it('fits the frame to the places shown, and keeps pins inside it', async () => {
    const pins: WorldMapPin[] = [
      { id: 'iowa', label: 'Iowa', name: 'Iowa', lat: 41.26, lon: -95.86 },
      { id: 'ashburn', label: 'Ashburn', name: 'Ashburn', lat: 39.04, lon: -77.49 },
    ];
    render(<WorldMap label="Where it runs" pins={pins} fit viewSwitch={false} />);
    await screen.findByRole('button', { name: 'Iowa' });
    const box = document.querySelector('[data-world-map-canvas]') as HTMLElement;
    const vb = (box.querySelector('svg') as SVGSVGElement).getAttribute('viewBox')!.split(' ').map(Number);
    expect(vb[2]).toBeLessThan(960);
    expect(vb[2]).toBeGreaterThanOrEqual(240);
    // The aspect follows the view box, so the dots stay round.
    expect(box.style.aspectRatio.replace(/\s/g, '')).toBe(`${vb[2]}/${vb[3]}`);
    for (const id of ['iowa', 'ashburn']) {
      const li = (document.querySelector(`[data-pin="${id}"]`) as HTMLElement).parentElement as HTMLElement;
      const left = parseFloat(li.style.left);
      const top = parseFloat(li.style.top);
      expect(left).toBeGreaterThan(0);
      expect(left).toBeLessThan(100);
      expect(top).toBeGreaterThan(0);
      expect(top).toBeLessThan(100);
    }
    expect(fitBox([])).toEqual([0, 0, 960, 412]);
  });

  it('dims land outside the emphasis, rings a highlighted pin, and draws region and control kinds', async () => {
    const pins: WorldMapPin[] = [
      { id: 'r', label: 'Iowa', name: 'Iowa · us-central1', lat: 41.26, lon: -95.86, kind: 'region', state: 'healthy', chip: 'Iowa' },
      { id: 'c', label: 'Hub', name: 'Control plane (hub)', lat: 39, lon: -77, kind: 'control' },
    ];
    render(<WorldMap label="Regions" pins={pins} selected={['r']} onSelect={() => {}} highlighted="r"
      emphasis={[{ south: 24.5, north: 49.4, west: -125, east: -66 }]} viewSwitch={false} />);
    const region = await screen.findByRole('button', { name: 'Iowa · us-central1' });
    expect(region.getAttribute('data-kind')).toBe('region');
    expect(region.getAttribute('aria-pressed')).toBe('true');
    expect(region.getAttribute('data-highlighted')).toBe('true');
    expect(region.querySelector('i')).toBeTruthy();
    expect(document.querySelector('[data-pin-chip]')?.textContent).toBe('Iowa');
    const control = screen.getByRole('button', { name: 'Control plane (hub)' });
    expect(control.getAttribute('data-kind')).toBe('control');
    expect(control.hasAttribute('aria-pressed')).toBe(false);
    const on = document.querySelector('[data-land-dots="on"]')!.getAttribute('d')!;
    const dim = document.querySelector('[data-land-dots="dim"]')!.getAttribute('d')!;
    // The lower 48 is a small part of the world's land.
    expect(on.length).toBeGreaterThan(0);
    expect(dim.length).toBeGreaterThan(on.length * 5);
    expect((on + dim).length).toBe(LAND_DOTS.length);
  });

  it('lists a place outside the crop under the map instead of dropping it', async () => {
    const pins: WorldMapPin[] = [
      ...PINS.slice(0, 1),
      { id: 'site:mcmurdo', label: 'McMurdo', name: 'McMurdo (site)', lat: -77.85, lon: 166.67 },
      { id: 'site:svalbard', label: 'Svalbard', name: 'Svalbard (site)', lat: 81.5, lon: 15 },
    ];
    render(<WorldMap label="Regions" pins={pins} />);
    await screen.findByRole('button', { name: /South Carolina/ });
    expect(screen.getByText('Not on the map:')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'McMurdo (site)' })).toBeTruthy();
    expect(document.querySelector('[data-pin="site:mcmurdo"]')).toBeNull();
    expect(screen.getByRole('button', { name: 'Svalbard (site)' })).toBeTruthy();
  });

  it('dims an unavailable pin, keeps it focusable with its reason, and never chooses it', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const pins: WorldMapPin[] = [
      { id: 'gcp:asia-northeast1', label: 'Tokyo', name: 'Tokyo: not available. No account offers it.', lat: 35.68, lon: 139.69, unavailable: true },
    ];
    render(<WorldMap label="Regions" pins={pins} onSelect={onSelect} />);
    const pin = await screen.findByRole('button', { name: 'Tokyo: not available. No account offers it.' });
    expect(pin.getAttribute('aria-disabled')).toBe('true');
    expect(pin.hasAttribute('aria-pressed')).toBe(false);
    expect((pin as HTMLButtonElement).disabled).toBe(false);
    await user.click(pin);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
