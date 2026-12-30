#!/usr/bin/env node
/**
 * Writes the GeoMap test fixtures beside this file. Generated, never
 * downloaded: fictional places on a made-up grid, so the files are small
 * (a few KB) and carry no third-party data or licence.
 *
 *   regions.geojson   8 rectangular regions with an `open` count (a choropleth)
 *   sites.json        points with weight and state; two have no coordinates
 *   routes.geojson    9 lines between region centres: a category (live,
 *                     planned, retired), a capacity, and the month it opened
 *   events.json       120 weighted points over six months (a heatmap);
 *                     regions also carry `monthly`, six counts (time steps)
 *   basemap.pmtiles   a PMTiles v3 vector archive, z0–3, layers `earth`,
 *                     `water` and `boundaries` (the Protomaps layer names),
 *                     uncompressed, written by hand from the spec
 *
 *   node src/kit/map/fixtures/make-fixtures.mjs
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GeoJSONVT } from '@maplibre/geojson-vt';
import { fromGeojsonVt } from '@maplibre/vt-pbf';
import { writePmtiles } from './pmtiles-writer.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const NAMES = ['Ashford', 'Birchmoor', 'Cedarvale', 'Dunmere', 'Elmstead', 'Fernhollow', 'Glenbrook', 'Hartwell'];
const OPEN = [3, 18, 7, 42, 0, 11, 25, 5];

// Regions: a 4 × 2 grid of 2.5° × 3° cells from lon −100, lat 36.
const rect = (w, s, e, n) => [[[w, s], [e, s], [e, n], [w, n], [w, s]]];
const regions = {
  type: 'FeatureCollection',
  features: NAMES.map((name, i) => {
    const col = i % 4; const row = Math.floor(i / 4);
    const w = -100 + col * 2.5; const s = 36 + row * 3;
    const monthly = Array.from({ length: 6 }, (_, m) => Math.max(0, Math.round(OPEN[i] * (0.4 + 0.12 * m) + ((i * 5 + m * 3) % 7) - 3)));
    return { type: 'Feature', id: i + 1, properties: { id: `r${i + 1}`, region: name, open: OPEN[i], monthly }, geometry: { type: 'Polygon', coordinates: rect(w, s, w + 2.5, s + 3) } };
  }),
};

const STATES = ['healthy', 'healthy', 'degraded', 'healthy', 'not-reporting', 'healthy', 'failed', 'healthy', 'healthy', 'healthy', 'degraded', 'healthy'];
const sites = STATES.map((state, i) => ({
  id: `s${i + 1}`,
  label: `Site ${i + 1}`,
  name: `Site ${i + 1}: ${state.replace('-', ' ')}, ${(i * 7) % 23 + 1} ${(i * 7) % 23 + 1 === 1 ? 'unit' : 'units'}`,
  lat: 36.4 + ((i * 37) % 55) / 10,
  lon: -99.6 + ((i * 53) % 97) / 10,
  weight: (i * 7) % 23 + 1,
  state,
}));
sites.push({ id: 's13', label: 'Site 13', name: 'Site 13: healthy, 4 units, no location', lat: null, lon: null, weight: 4, state: 'healthy' });
sites.push({ id: 's14', label: 'Site 14', name: 'Site 14: degraded, 2 units, no location', lat: null, lon: null, weight: 2, state: 'degraded' });

writeFileSync(join(HERE, 'regions.geojson'), `${JSON.stringify(regions)}\n`);

// Routes between region centres.
const centre = (i) => [-100 + (i % 4) * 2.5 + 1.25, 36 + Math.floor(i / 4) * 3 + 1.5];
const LINKS = [[0, 1, 'Live', 40, 0], [1, 2, 'Live', 25, 0], [2, 3, 'Planned', 10, 3], [4, 5, 'Live', 30, 1], [5, 6, 'Retired', 5, 0], [6, 7, 'Planned', 15, 4], [0, 4, 'Live', 20, 2], [3, 7, 'Retired', 8, 1], [1, 6, 'Planned', 12, 5]];
const routes = {
  type: 'FeatureCollection',
  features: LINKS.map(([a, b, category, capacity, opened], i) => {
    const [x1, y1] = centre(a); const [x2, y2] = centre(b);
    const bend = [(x1 + x2) / 2 + (i % 2 ? 0.3 : -0.3), (y1 + y2) / 2 + (i % 3 ? 0.25 : -0.25)];
    return { type: 'Feature', id: i + 1, properties: { id: `l${i + 1}`, name: `${NAMES[a]} to ${NAMES[b]}`, category, capacity, opened }, geometry: { type: 'LineString', coordinates: [[x1, y1], bend, [x2, y2]] } };
  }),
};
writeFileSync(join(HERE, 'routes.geojson'), `${JSON.stringify(routes)}\n`);

// Events: a deterministic scatter, denser around two centres, over six months.
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const HOT = [[-98.2, 40.4], [-91.6, 37.3]];
const events = Array.from({ length: 120 }, (_, i) => {
  const hot = i % 3 !== 2;
  const [cx, cy] = hot ? HOT[i % 2] : [-95, 39];
  const spread = hot ? 0.9 : 4.5;
  return { id: `e${i + 1}`, name: `Event ${i + 1}`, lon: Math.round((cx + (rnd() - 0.5) * spread * 1.6) * 1000) / 1000, lat: Math.round((cy + (rnd() - 0.5) * spread) * 1000) / 1000, weight: 1 + Math.floor(rnd() * 5), month: i % 6 };
});
writeFileSync(join(HERE, 'events.json'), `${JSON.stringify(events)}\n`);
writeFileSync(join(HERE, 'sites.json'), `${JSON.stringify(sites, null, 1)}\n`);

// The basemap layers.
const earth = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { kind: 'earth' }, geometry: { type: 'Polygon', coordinates: rect(-112, 30, -82, 47) } }] };
const water = { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { kind: 'lake' }, geometry: { type: 'Polygon', coordinates: rect(-93.5, 38.5, -91, 41) } }] };
const boundaries = {
  type: 'FeatureCollection',
  features: [-100, -97.5, -95, -92.5, -90].map((x) => ({ type: 'Feature', properties: { kind_detail: 4 }, geometry: { type: 'LineString', coordinates: [[x, 36], [x, 42]] } }))
    .concat([36, 39, 42].map((y) => ({ type: 'Feature', properties: { kind_detail: 4 }, geometry: { type: 'LineString', coordinates: [[-100, y], [-90, y]] } }))),
};
const MAXZ = 3;
const opts = { maxZoom: MAXZ, indexMaxZoom: MAXZ, indexMaxPoints: 0, extent: 4096, buffer: 64 };
const idx = { earth: new GeoJSONVT(earth, opts), water: new GeoJSONVT(water, opts), boundaries: new GeoJSONVT(boundaries, opts) };

const tiles = [];
for (let z = 0; z <= MAXZ; z++) {
  for (let x = 0; x < 2 ** z; x++) {
    for (let y = 0; y < 2 ** z; y++) {
      const layers = {};
      for (const [k, i] of Object.entries(idx)) { const t = i.getTile(z, x, y); if (t && t.features.length) layers[k] = t; }
      if (!Object.keys(layers).length) continue;
      tiles.push({ z, x, y, data: fromGeojsonVt(layers, { version: 2, extent: 4096 }) });
    }
  }
}
const out = writePmtiles({
  tiles,
  minZoom: 0,
  maxZoom: MAXZ,
  bounds: [-112, 30, -82, 47],
  center: [-95, 39, 3],
  metadata: {
    name: 'GeoMap test basemap',
    attribution: 'Generated test data',
    vector_layers: ['earth', 'water', 'boundaries'].map((id) => ({ id, fields: {}, minzoom: 0, maxzoom: MAXZ })),
  },
});
writeFileSync(join(HERE, 'basemap.pmtiles'), out.buffer);
console.log(`fixtures: ${out.tiles} tiles, basemap.pmtiles ${out.buffer.length} bytes`);
