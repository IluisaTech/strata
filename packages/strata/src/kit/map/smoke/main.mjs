/**
 * The page the real-browser smoke loads (`run.mjs` builds it with Vite):
 * GeoMap with the local fixtures, `?basemap=none|pmtiles|world&theme=light|dark`
 * (`world` is the shipped Natural Earth archive, `view=world|europe` frames it),
 * and `scene=network` (lines, heatmap, points, a time slider) or
 * `scene=height` (an extrusion with a time slider); `scene=live` takes
 * `n`, `points` and `color=1` for the points-by-density scenes; `scene=tracks`
 * (`n`, `samples`, `at`) and `scene=incidents` for the time bar;
 * `scene=us` (areas: US counties by value over a year, states outlined;
 * `src=tiles|geojson`, `levels=1` for states below zoom 4.5 and counties
 * above; `geojson` reads `us-counties.geojson` and `us-states.geojson`, which
 * `run.mjs --us-geojson <dir>` copies next to the page).
 * Plain `.mjs` with `createElement`, so the kit's build never compiles it.
 */
import { createElement as h, StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'virtual:strata-styles.css';
import '../geomap.css';
// The date family's sheet (the time bar's range picker); the shipped `strata.css` carries it.
import '../../datetime/datetime.css';
import archive from '../fixtures/basemap.pmtiles?url';
import worldUrl from '../../../../assets/basemap-world.pmtiles?url';
import regionsText from '../fixtures/regions.geojson?raw';
import sites from '../fixtures/sites.json';
import routesText from '../fixtures/routes.geojson?raw';
import events from '../fixtures/events.json';
import usArchive from '../fixtures/us-areas.pmtiles?url';
import usIndexUrl from '../fixtures/us-areas.json?url';
import { GeoMap, worldBasemap } from '../index';

const q = new URLSearchParams(location.search);
if (q.get('theme') === 'dark') document.documentElement.classList.add('dark');
window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => window.__errors.push(String(e.reason)));

const regions = JSON.parse(regionsText);
const routes = JSON.parse(routesText);
const MONTHS = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
const scene = q.get('scene') ?? 'areas';
const SCENES = {
  network: {
    title: 'Network',
    time: { steps: MONTHS, mode: 'upTo' },
    layers: [
      { id: 'events', kind: 'heatmap', label: 'Events', data: events, at: (e) => e.month, weight: (e) => e.weight, name: (e) => `${e.name}: weight ${e.weight}` },
      { id: 'routes', kind: 'lines', label: 'Routes', data: routes, at: (f) => f.properties.opened, category: (f) => f.properties.category, value: (f) => f.properties.capacity, name: (f) => `${f.properties.name}: ${f.properties.category.toLowerCase()}, ${f.properties.capacity} Gb/s` },
      { id: 'sites', kind: 'points', label: 'Sites', data: sites, name: (s) => s.name },
    ],
  },
  height: {
    title: 'Open incidents by month',
    time: { steps: MONTHS },
    layers: [
      { id: 'height', kind: 'extrusion', label: 'Open incidents by region', data: regions, value: (f, step = 5) => f.properties.monthly[step], name: (f) => f.properties.region },
    ],
  },
};
// The site's "Sites by state" example and its overview tile, as they will be on the world basemap.
const EU = [
  { id: 's1', name: 'Lisbon', lat: 38.72, lon: -9.14, state: 'healthy' },
  { id: 's2', name: 'Madrid', lat: 40.42, lon: -3.7, state: 'healthy' },
  { id: 's3', name: 'Paris', lat: 48.86, lon: 2.35, state: 'degraded' },
  { id: 's4', name: 'Frankfurt', lat: 50.11, lon: 8.68, state: 'healthy' },
  { id: 's5', name: 'Warsaw', lat: 52.23, lon: 21.01, state: 'failed' },
  { id: 's6', name: 'Edge box 7', lat: null, lon: null, state: 'unknown' },
];
const WORDS = { healthy: 'healthy', degraded: 'degraded', failed: 'down', unknown: 'not reporting' };
SCENES.sites = { title: 'Sites', height: '20rem', layers: [{ id: 'sites', kind: 'points', label: 'Sites', data: EU, name: (s) => `${s.name}: ${WORDS[s.state ?? 'unknown']}`, state: (s) => s.state }] };
SCENES.tile = { title: 'Sites', height: '9rem', hideTitle: true, layers: [{ id: 'sites', kind: 'points', label: 'Sites', data: EU.filter((s) => ['s1', 's3', 's5'].includes(s.id)), name: (s) => `${s.name}: ${WORDS[s.state]}`, state: (s) => s.state }] };

// ---------------------------------------------------------------- Phase 2: a live source, motion, height, links
// A fake bbox API: deterministic flights, answered for the view after `latency`
// ms (`window.__fail = true` makes it fail); planes fly on their headings.
const N = Number(q.get('n') ?? 300);
const LATENCY = Number(q.get('latency') ?? 120);
window.__fail = false;
window.__loads = 0;
const rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const FLEET = Array.from({ length: N }, (_, i) => ({
  id: `f${i}`, call: `${['IL', 'ST', 'OR', 'NA'][i % 4]}${100 + i}`, reg: `N${String(7000 + i)}Q`,
  lon0: -130 + rnd(i, 1) * 160, lat0: 20 + rnd(i, 2) * 45, hd: Math.round(rnd(i, 3) * 359), sp: 180 + Math.round(rnd(i, 4) * 80),
  alt: 3000 + Math.round(rnd(i, 5) * 8000),
}));
const T0 = Date.now();
const where = (f, t) => {
  const d = (f.sp * (t - T0)) / 1000 / 111_320; const r = (f.hd * Math.PI) / 180;
  const lat = Math.max(-80, Math.min(80, f.lat0 + d * Math.cos(r)));
  let lon = f.lon0 + (d * Math.sin(r)) / Math.cos((lat * Math.PI) / 180);
  lon = ((lon + 540) % 360) - 180;
  return { id: f.id, call: f.call, reg: f.reg, lon, lat, hd: f.hd, sp: f.sp, alt: f.alt, at: t };
};
const inBox = (p, [w, s, e, n]) => p.lat >= s && p.lat <= n && (w <= e ? p.lon >= w && p.lon <= e : p.lon >= w || p.lon <= e);
const api = {
  load: ({ bbox, signal }) => new Promise((ok, fail) => {
    window.__loads++;
    const t = setTimeout(() => {
      if (window.__fail) { fail(new Error('503')); return; }
      const now = Date.now();
      ok(FLEET.map((f) => where(f, now)).filter((p) => bbox[2] - bbox[0] >= 359 || inBox(p, bbox)));
    }, LATENCY);
    signal.addEventListener('abort', () => { clearTimeout(t); fail(signal.reason); });
  }),
  refreshMs: Number(q.get('refresh') ?? 1000),
  debounceMs: 100,
};
const HUBS = [
  { id: 'sea', name: 'Seattle', lon: -122.3, lat: 47.45 }, { id: 'sfo', name: 'San Francisco', lon: -122.38, lat: 37.62 },
  { id: 'den', name: 'Denver', lon: -104.67, lat: 39.86 }, { id: 'ord', name: 'Chicago', lon: -87.9, lat: 41.98 },
  { id: 'jfk', name: 'New York', lon: -73.78, lat: 40.64 }, { id: 'atl', name: 'Atlanta', lon: -84.43, lat: 33.64 },
  { id: 'lhr', name: 'London', lon: -0.45, lat: 51.47 }, { id: 'hnd', name: 'Tokyo', lon: 139.78, lat: 35.55 },
];
const ROUTES = [
  { id: 'SEA–JFK', from: 'sea', to: 'jfk', state: 'healthy', w: 4 }, { id: 'SFO–ORD', from: 'sfo', to: 'ord', state: 'degraded', w: 2 },
  { id: 'DEN–ATL', from: 'den', to: 'atl', state: 'healthy', w: 3 }, { id: 'JFK–LHR', from: 'jfk', to: 'lhr', state: 'failed', w: 5 },
  { id: 'SFO–HND', from: 'sfo', to: 'hnd', state: 'healthy', w: 5 }, { id: 'ORD–LHR', from: 'ord', to: 'lhr', state: 'unknown', w: 1 },
];
const STATE_WORDS = { healthy: 'on time', degraded: 'delayed', failed: 'cancelled', unknown: 'not reporting' };
const minZoom = q.get('minzoom') ? Number(q.get('minzoom')) : undefined;
const flightsLayer = {
  id: 'flights', kind: 'points', label: 'Flights', source: api, minZoom,
  name: (p) => p.call, rowKey: (p) => p.id, search: (p) => p.reg,
  motion: { heading: (p) => p.hd, speed: (p) => p.sp, at: (p) => p.at },
  ...(q.get('alt') === 'off' ? {} : { altitude: (p) => p.alt, altitudeScale: 20 }),
  ...(q.get('trail') === 'off' ? {} : { trail: { last: 8 } }),
  // Points by density (`points=auto|icon|dot|cluster|density`) and shaded by altitude (`color=1`).
  ...(q.get('points') ? { points: q.get('points') } : {}),
  ...(q.get('color') ? { color: { value: (p) => p.alt, label: 'Altitude', domain: [3000, 11000], format: (n) => `${(n / 1000).toFixed(1)} km` } } : {}),
};
const hubsLayer = { id: 'hubs', kind: 'points', label: 'Airports', data: HUBS, name: (h) => h.name };
const routesLayer = {
  id: 'routes', kind: 'links', label: 'Routes', of: 'hubs', data: ROUTES, name: (r) => `${r.id}: ${STATE_WORDS[r.state]}`,
  state: (r) => r.state, weight: (r) => r.w, ...(q.get('arcs') === 'off' ? {} : { height: 600_000 }),
};
SCENES.live = { title: 'Flights', height: '34rem', layers: [flightsLayer] };
SCENES.routes = { title: 'Routes', height: '34rem', layers: [hubsLayer, routesLayer] };
SCENES.air = { title: 'Air traffic', height: '34rem', layers: [hubsLayer, routesLayer, flightsLayer] };

// ---------------------------------------------------------------- Recorded tracks and events (the time bar)
// `scene=tracks`: `n` recorded flights of `samples` samples a minute apart over
// a fixed past day, starting from 13:30 (BAW12 London to New York with samples 30 minutes apart, so
// its legs are great circles; GAP7 with 25 minutes of no samples), `at=<ms>`
// opens at that moment; `scene=incidents`: a day of point events.
const DAY0 = Date.UTC(2026, 0, 15, 12);
const MIN = 60_000;
const TN = Number(q.get('n') ?? 40);
const TS = Number(q.get('samples') ?? 100);
const RECORDED = Array.from({ length: TN }, (_, i) => {
  const lon0 = -10 + rnd(i, 11) * 35; const lat0 = 38 + rnd(i, 12) * 18; const hd = rnd(i, 13) * 360; const start = DAY0 + (90 + Math.floor(rnd(i, 14) * 180)) * MIN;
  const step = (230 * 60) / 111_320; const r = (hd * Math.PI) / 180;
  const samples = [];
  for (let k = 0; k < TS; k++) {
    if (i === 7 && k >= 30 && k < 55) continue;
    const turn = Math.sin(k / 15 + i) * 0.3;
    samples.push({ t: start + k * MIN, lat: lat0 + k * step * Math.cos(r + turn), lng: lon0 + (k * step * Math.sin(r + turn)) / Math.cos((lat0 * Math.PI) / 180), alt: Math.min(11_000, 600 + k * 300) });
  }
  return { id: `t${i}`, call: i === 7 ? 'GAP7' : `${['IL', 'ST', 'OR', 'NA'][i % 4]}${200 + i}`, samples };
});
RECORDED.push({ id: 'baw12', call: 'BAW12', samples: [
  { t: DAY0 + 60 * MIN, lng: -0.45, lat: 51.47, alt: 0 }, { t: DAY0 + 90 * MIN, lng: -9.5, lat: 53.6, alt: 11_000 },
  { t: DAY0 + 120 * MIN, lng: -20, lat: 55, alt: 11_000 }, { t: DAY0 + 150 * MIN, lng: -32, lat: 55.2, alt: 11_000 },
  { t: DAY0 + 180 * MIN, lng: -44, lat: 53.5, alt: 11_000 }, { t: DAY0 + 210 * MIN, lng: -55, lat: 49.5, alt: 11_000 },
  { t: DAY0 + 240 * MIN, lng: -64, lat: 45, alt: 11_000 }, { t: DAY0 + 270 * MIN, lng: -73.78, lat: 40.64, alt: 0 },
] });
window.__recorded = RECORDED;
SCENES.tracks = { title: 'Recorded flights', height: '34rem', layers: [{ id: 'rec', kind: 'points', label: 'Flights', data: RECORDED, name: (f) => f.call, rowKey: (f) => f.id, track: (f) => f.samples, altitude: (f) => f.samples[f.samples.length - 1]?.alt, altitudeScale: 20 }] };
const KINDS = ['Fire', 'Flood', 'Power cut', 'Road closed'];
const INCIDENTS = Array.from({ length: 120 }, (_, i) => ({ id: `i${i}`, kind: KINDS[i % 4], at: DAY0 - 12 * 60 * MIN + Math.floor(rnd(i, 21) * 24 * 60) * MIN, lon: -10 + rnd(i, 22) * 35, lat: 38 + rnd(i, 23) * 18 }));
SCENES.incidents = { title: 'Incidents today', height: '34rem', layers: [{ id: 'inc', kind: 'points', label: 'Incidents', data: INCIDENTS, name: (e) => `${e.kind} ${e.id.slice(1)}`, time: (e) => e.at }] };

// ---------------------------------------------------------------- Areas by id: US counties (Census 2024, 1:20m)
// Synthetic values by county FIPS for twelve months; every 61st county has no
// row ("No data"), and three rows name no county (counted in the key).
const YEAR = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
async function usScene() {
  const t0 = performance.now();
  const ix = await (await fetch(usIndexUrl)).json();
  const counties = ix.counties.map(([id, name, st, lon, lat]) => ({ id, name: `${name}, ${st}`, at: [lon, lat], search: st }));
  const states = ix.states.map(([id, name, ab, lon, lat]) => ({ id, name, at: [lon, lat], search: ab }));
  const rows = counties.filter((_, i) => i % 61 !== 7).map((c, i) => {
    const base = 10 + Math.round(rnd(i, 31) * 70) + (Number(c.id.slice(0, 2)) % 7) * 3;
    return { fips: c.id, monthly: YEAR.map((_, m) => Math.max(0, Math.round(base + 18 * Math.sin((m + rnd(i, 32) * 3) / 1.9)))) };
  });
  rows.push({ fips: '99001', monthly: YEAR.map(() => 5) }, { fips: '99002', monthly: YEAR.map(() => 5) }, { fips: '99003', monthly: YEAR.map(() => 5) });
  const stateRows = states.map((s, i) => ({ fips: s.id, monthly: YEAR.map((_, m) => 30 + Math.round(20 * Math.sin((m + i) / 2))) }));
  let shapes;
  if (q.get('src') === 'geojson') {
    const [cj, sj] = await Promise.all([fetch('./us-counties.geojson').then((r) => r.json()), fetch('./us-states.geojson').then((r) => r.json())]);
    const cn = new Map(counties.map((c) => [c.id, c.name]));
    shapes = {
      counties: { geojson: cj, id: (f) => f.properties.GEOID, name: (f) => cn.get(f.properties.GEOID) ?? f.properties.NAME },
      states: { geojson: sj, id: (f) => f.properties.GEOID, name: (f) => f.properties.NAME },
    };
  } else {
    shapes = {
      counties: { pmtiles: usArchive, sourceLayer: 'counties', idProperty: 'GEOID', index: counties },
      states: { pmtiles: usArchive, sourceLayer: 'states', idProperty: 'GEOID', index: states },
    };
  }
  const levels = q.get('levels') === '1';
  const value = (r, step = 11) => r.monthly[step];
  window.__usLoadMs = performance.now() - t0;
  return {
    title: 'Values by county over a year', height: '34rem', time: { steps: YEAR },
    layers: [
      ...(levels ? [{ kind: 'areas', id: 'state-values', label: 'States', shapes: shapes.states, data: stateRows, rowId: (r) => r.fips, value, classes: 5, maxZoom: 4.5 }] : []),
      { kind: 'areas', id: 'counties', label: 'Counties', shapes: shapes.counties, data: rows, rowId: (r) => r.fips, value, classes: 5, ...(levels ? { minZoom: 4.5 } : {}) },
      { kind: 'areas', id: 'states', label: 'State lines', shapes: shapes.states },
    ],
  };
}

// The `symbol-height-anchor` proof: bare MapLibre, no terrain, one raised symbol,
// pitched; `?scene=anchor&anchor=absolute|ground|none&offset=<m>`.
async function anchorProof() {
  const maplibre = await import('maplibre-gl');
  maplibre.setWorkerUrl(workerUrl);
  const el = document.createElement('div');
  el.style.cssText = 'width:600px;height:400px';
  el.setAttribute('data-proof', '');
  document.getElementById('root').append(el);
  const anchor = q.get('anchor');
  const layout = { 'icon-image': 'dot', 'symbol-height-offset': Number(q.get('offset') ?? 0), ...(anchor && anchor !== 'none' ? { 'symbol-height-anchor': anchor } : {}) };
  const map = new maplibre.Map({
    container: el, attributionControl: false, fadeDuration: 0, center: [0, 0], zoom: 6, pitch: 55, bearing: 0, interactive: false,
    style: { version: 8, sources: { p: { type: 'geojson', data: { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [0, 0] } } } }, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#ffffff' } }, { id: 's', type: 'symbol', source: 'p', layout: { ...layout, 'icon-allow-overlap': true } }] },
  });
  const img = new ImageData(24, 24); img.data.fill(0); for (let i = 0; i < img.data.length; i += 4) { img.data[i + 3] = 255; }
  map.addImage('dot', img);
  map.on('error', (e) => window.__errors.push(String(e.error?.message ?? e)));
  map.once('idle', () => {
    window.__anchor = { accepted: map.getLayoutProperty('s', 'symbol-height-anchor') ?? null };
    el.setAttribute('data-idle', '1');
  });
}

const layers = [
  {
    id: 'regions', kind: 'choropleth', label: 'Open incidents by region', data: regions,
    value: (f) => f.properties.open, name: (f) => `${f.properties.region}: ${f.properties.open} open incidents`,
  },
  { id: 'sites', kind: 'points', label: 'Sites', data: sites, cluster: q.get('cluster') !== 'off', size: (s) => s.weight, name: (s) => s.name },
];

const VIEWS = {
  far: { center: [-95, 39], zoom: 3 },
  hot: { center: [-98.2, 40.4], zoom: 9.6 },
  world: { center: [0, 20], zoom: 0.6 },
  europe: { center: [12, 51], zoom: 3.4 },
  us: { center: [-98, 39], zoom: 3.2 },
  mid: { center: [-98, 39], zoom: 4.6 },
  close: { center: [-98, 39], zoom: 7 },
  closer: { center: [-98, 39], zoom: 9 },
  pacific: { center: [-170, 40], zoom: 1.6 },
};

function App() {
  const [selected, setSelected] = useState(null);
  const [follow, setFollow] = useState(null);
  const [us, setUs] = useState(null);
  useEffect(() => { if (scene === 'us') usScene().then(setUs, (e) => window.__errors.push(String(e))); }, []);
  if (scene === 'us') SCENES.us = us;
  window.__selected = selected;
  if (scene === 'us' && !us) return null;
  return h('div', { style: { maxWidth: q.get('w') ? `${q.get('w')}px` : scene === 'tile' ? '420px' : '1100px', margin: '32px auto', padding: '0 16px' } },
    h(GeoMap, {
      title: SCENES[scene]?.title ?? 'Open incidents',
      as: 'h2',
      layers: SCENES[scene]?.layers ?? layers,
      time: SCENES[scene]?.time,
      basemap: q.get('basemap') === 'pmtiles' ? { pmtiles: archive, attribution: 'Fixture data, generated' } : q.get('basemap') === 'world' ? worldBasemap(worldUrl) : 'none',
      workerUrl,
      height: q.get('h') ?? SCENES[scene]?.height ?? '30rem',
      hideTitle: SCENES[scene]?.hideTitle,
      view: VIEWS[q.get('view')],
      selected,
      onSelect: setSelected,
      followId: follow,
      onFollowChange: (k) => { window.__follow = k; setFollow(k); },
      view3d: q.get('3d') === 'off' ? undefined : q.get('3d') ? true : undefined,
      projection: q.get('projection') ?? undefined,
      ...(q.get('at') ? { defaultTimeAt: Number(q.get('at')) } : {}),
      timeZone: 'UTC',
      onTimeAtChange: (t) => { window.__timeAt = t; },
    }));
}

document.body.style.background = 'var(--bg-canvas)';
document.body.style.color = 'var(--fg)';
document.body.style.fontFamily = 'var(--font-sans)';
document.body.style.margin = '0';
if (scene === 'anchor') anchorProof();
else createRoot(document.getElementById('root')).render(h(StrictMode, null, h(App)));
