/**
 * Planted regressions, the chosen point and Find elsewhere: each guard passes
 * on the real code and fails on a copy with the regression planted.
 * 34. The chosen point is taken out of the bubbles (drawn on its own, never counted into a cluster).
 * 35. A moving chosen point's halo goes under its marker, so the heading arrow is never covered.
 * 36. Find and Follow land at the basemap's own detail, not on overzoomed, empty tiles.
 * 37. Find marks a hit across the antimeridian as in view.
 * 38. The click chooser opens inside the map's frame, never hanging past it.
 * 39. "/" goes to the search from the map, never while the person is typing in a field.
 * 40. A result says where it is before its detail (the line truncates; the detail is what may be cut).
 * 41. The key is folded on a small map until the person opens it, and stays as they leave it.
 * 42. The right-click menu draws the app's rows as their own group above the map's own.
 * 43. Copied coordinates read latitude first ("lat, lng", as maps apps paste them), longitude in -180..180.
 * 44. One layer is a key, not a switch: no checkbox to hide the only thing on the map.
 */
import { describe, expect, it } from 'vitest';
import { prepareLayer, type GeoMapLayer } from './model';
import { landingZoom, mapStyle, type MapTokens } from './style';
import { chooserPlace, findSublabel, inBBox } from './GeoMap';
import { isFindShortcut } from './MapFind';
import { keyShownFor, layersShownFor } from './camera';
import { coordsText, mapMenuItems } from './MapMenu';
import { switchesLayers } from './MapLayers';

const t: MapTokens = {
  canvas: '#fafafa', surface: '#ffffff', sunken: '#f2f2f4', edge: '#e4e4e7', edgeStrong: '#c9c9d0', ink: '#1c1d21', inkMuted: '#5a5c65',
  selected: '#1c1d21', series: ['#2a6fc9'], tones: {},
};
const planes = [
  { id: 'a', call: 'AB1', lon: 0, lat: 51, hd: 90, sp: 200 },
  { id: 'b', call: 'CD2', lon: 0.1, lat: 51, hd: 90, sp: 200 },
  { id: 'c', call: 'EF3', lon: 0.2, lat: 51, hd: 90, sp: 200 },
];
const layer = prepareLayer({
  id: 'f', kind: 'points', label: 'Flights', data: planes, name: (p: { call: string }) => p.call, position: (p: { lon: number; lat: number }) => [p.lon, p.lat],
  points: 'auto', motion: { heading: (p: { hd: number }) => p.hd, speed: (p: { sp: number }) => p.sp },
} as GeoMapLayer, () => undefined).canvas;
const styleWith = (style: typeof mapStyle) => style({ tokens: t, basemap: 'none', layers: [layer], selected: { layer: 'f', key: 'a' }, modes: { f: 'cluster' } });

describe('planted: the chosen point and Find elsewhere', () => {
  /** Guard 34: violation when the bubbles' source still holds the chosen point. */
  const inBubble = (style: typeof mapStyle) => JSON.stringify((styleWith(style).sources['overview-f'] as { data: unknown }).data).includes('"_k":"a"');
  it('34. out of the bubbles: real passes; a copy that clusters every point fails', () => {
    expect(inBubble(mapStyle)).toBe(false);
    const all: typeof mapStyle = (input) => { const s = mapStyle(input); s.sources['overview-f'] = { ...s.sources['overview-f'], data: layer.collection }; return s; };
    expect(inBubble(all)).toBe(true);
  });

  /** Guard 35: violation when the halo is drawn after (over) the marker. */
  const haloOver = (style: typeof mapStyle) => { const ids = styleWith(style).layers.map((l) => l.id); return ids.indexOf('f-selected') > ids.indexOf('f-focus'); };
  it('35. halo under the arrow: real passes; a copy that draws the ring last fails', () => {
    expect(haloOver(mapStyle)).toBe(false);
    const ringLast: typeof mapStyle = (input) => { const s = mapStyle(input); const i = s.layers.findIndex((l) => l.id === 'f-selected'); s.layers.push(...s.layers.splice(i, 1)); return s; };
    expect(haloOver(ringLast)).toBe(true);
  });

  /** Guard 36: a world basemap drawn to zoom 5; violation when a jump from zoom 2 lands past it. */
  const pastDetail = (land: typeof landingZoom) => land(2, 6, 5) > 5;
  it('36. at the basemap\'s detail: real passes; a copy that allows the overzoom fails', () => {
    expect(pastDetail(landingZoom)).toBe(false);
    expect(pastDetail((c, w, d, m) => landingZoom(c, w, d + 2, m))).toBe(true);
  });

  /** Guard 37: a view from 170°E to 170°W; violation when 179°E is not in it. */
  const missesWrap = (inside: typeof inBBox) => !inside([179, 0], [170, -10, -170, 10]);
  it('37. across the antimeridian: real passes; a copy that compares west to east plainly fails', () => {
    expect(missesWrap(inBBox)).toBe(false);
    expect(missesWrap((p, b) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3])).toBe(true);
  });

  /** Guard 38: a click near the frame's right edge; violation when the menu's right edge passes the frame. */
  const frame = { left: 0, top: 0, right: 800, bottom: 400 };
  const hangs = (place: typeof chooserPlace) => place({ x: 780, y: 100 }, frame, 4).x + 224 > frame.right;
  it('38. inside the frame: real passes; a copy that opens at the click plus a gap fails', () => {
    expect(hangs(chooserPlace)).toBe(false);
    expect(hangs((at) => ({ x: at.x + 12, y: at.y }))).toBe(true);
  });

  /** Guard 39: violation when "/" typed in a field is taken for the shortcut. */
  // A field, as `closest` sees it (this file runs without a DOM).
  const field = { closest: (sel: string) => (sel.includes('input') ? field : null) } as unknown as Element;
  const stealsSlash = (is: typeof isFindShortcut) => is({ key: '/' }, field);
  it('39. "/" not taken while typing: real passes; a copy that ignores the target fails', () => {
    expect(stealsSlash(isFindShortcut)).toBe(false);
    expect(stealsSlash((e) => e.key === '/')).toBe(true);
  });

  /** Guard 40: violation when the line starts with the detail, not the layer and where. */
  const detailFirst = (sub: typeof findSublabel) => !sub({ layerLabel: 'Flights', where: 'elsewhere', detail: 'Lisbon to Paris' }).startsWith('Flights, elsewhere');
  it('40. where before the detail: real passes; a copy that leads with the detail fails', () => {
    expect(detailFirst(findSublabel)).toBe(false);
    expect(detailFirst((f) => `${f.detail} · ${f.layerLabel}, ${f.where}`)).toBe(true);
  });

  /** Guard 41: violation when a small map opens with its key out, or a choice is overruled by the size. */
  const wrongFold = (shown: typeof keyShownFor) => shown(null, true) || !shown(null, false) || !shown(true, true) || shown(false, false);
  it('41. folded on a small map until chosen: real passes; a copy that is always open fails', () => {
    expect(wrongFold(keyShownFor)).toBe(false);
    expect(wrongFold((c) => c ?? true)).toBe(true);
  });

  /** Guard 42: violation when an app row comes after "Centre here". */
  const noop = () => {};
  const menuBase = { lngLat: [0, 0] as [number, number], found: [], layers: [], centre: noop, zoomIn: noop, zoomOut: noop, copy: noop, reset: noop, app: [{ label: 'App row', onSelect: noop }] };
  const appBelow = (items: typeof mapMenuItems) => { const ls = items(menuBase).map((m) => (m === 'separator' ? '-' : m.label)); return ls.indexOf('App row') > ls.indexOf('Centre here'); };
  it('42. the app\'s rows above the map\'s: real passes; a copy that appends them fails', () => {
    expect(appBelow(mapMenuItems)).toBe(false);
    expect(appBelow((m) => [...mapMenuItems({ ...m, app: [] }), 'separator', ...m.app])).toBe(true);
  });

  /** Guard 43: violation when the text does not start with the latitude, or a wrapped longitude leaks. */
  const wrongOrder = (text: typeof coordsText) => text([370, 45]) !== '45.00000, 10.00000';
  it('43. latitude first, wrapped: real passes; a copy that writes lng, lat fails', () => {
    expect(wrongOrder(coordsText)).toBe(false);
    expect(wrongOrder(([lon, lat]) => `${lon.toFixed(5)}, ${lat.toFixed(5)}`)).toBe(true);
  });

  /** Guard 44: violation when a map of one layer offers to hide it. */
  const switchesOne = (sw: typeof switchesLayers) => sw([{ id: 'a', label: 'A', shown: true }], noop);
  it('44. one layer is a key: real passes; a copy that switches any layer fails', () => {
    expect(switchesOne(switchesLayers)).toBe(false);
    expect(switchesOne((rows, on) => rows.length > 0 && !!on)).toBe(true);
  });

  /** Guard 45: violation when the panel stays open beside a card, or does not come back as it was after it. */
  const besideCard = (shown: typeof layersShownFor) =>
    shown({ chosen: true, folded: false, cardOpen: true, cardChoice: null }) || !shown({ chosen: true, folded: true, cardOpen: false, cardChoice: null })
    || !shown({ chosen: null, folded: false, cardOpen: true, cardChoice: true }) || shown({ chosen: null, folded: true, cardOpen: false, cardChoice: null });
  it('45. folded while a card is open, back after: real passes; a copy that ignores the card fails', () => {
    expect(besideCard(layersShownFor)).toBe(false);
    expect(besideCard((s) => keyShownFor(s.chosen, s.folded))).toBe(true);
  });
});
