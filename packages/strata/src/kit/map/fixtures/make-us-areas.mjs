#!/usr/bin/env node
/**
 * Builds the US areas the site's county examples draw: 3,222 county shapes (the
 * 3,144 counties and equivalents of the 50 states and DC, plus Puerto Rico's 78
 * municipios) and 52 state shapes (the 50 states, DC and Puerto Rico), as one
 * PMTiles archive plus a small index of names and anchors to join values to.
 *
 * Source: U.S. Licence: a work of the U.S. Government, public domain in the
 * United States (17 U.S.C. § 105). The files' own use constraints ask that the
 * Census Bureau be acknowledged as the source and that the shapes be shown at
 * small scales only (they are for display, not for measuring area): the
 * archive's attribution says "U.S. Census Bureau", and its tiles stop at z6.
 *
 * The raw files are not kept in the repo; download them to a directory and pass
 * it (the sha256 sums are checked, so the output is reproducible). No converter
 * is needed: the shapefile and dBase readers below are ~80 lines, and `unzip`
 * (macOS, Linux) reads the archives.
 *
 *   B=https://www2.census.gov/geo/tiger/GENZ2024/shp
 *   for f in cb_2024_us_county_20m cb_2024_us_state_20m; do curl -fsSL -o "$DIR/$f.zip" "$B/$f.zip"; done
 *
 * Writes into <dir>: us-areas.pmtiles vector (MVT, gzip), z0–6; layers
 * `counties` and `states`, each feature with `GEOID` (its id: the 5-digit county
 * FIPS, the 2-digit state FIPS) and `NAME` us-areas.json { counties: [[GEOID,
 * name, state, lon, lat], …], states: [[GEOID, name, abbreviation, lon, lat], …]
 * }: every shape's id, name and anchor (a point inside its largest part), for
 * joining rows and for Find with --geojson, also us-counties.geojson and
 * us-states.geojson (simplified, 4 decimals), the same shapes as GeoJSON
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { GeoJSONVT } from '@maplibre/geojson-vt';
import { fromGeojsonVt } from '@maplibre/vt-pbf';
import { writePmtiles } from './pmtiles-writer.mjs';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const CENSUS = arg('--census'); const OUT = arg('--out');
if (!CENSUS || !OUT) { console.error('usage: make-us-areas.mjs --census <dir with the two zips> --out <dir> [--geojson]'); process.exit(2); }

const SHA256 = {
  cb_2024_us_county_20m: 'c9a54fd95422436b8822e0b070a45a9bc3de08eb13f943cdba66e7a9c2a135ff',
  cb_2024_us_state_20m: '7bc773d83c01b6df69b8aada9c2b5983d97f22f4551947cc5c00b87c663223ef',
};

/** A member of a zip, read with the system `unzip`, after checking the zip's sha256. */
function member(name, ext) {
  const zip = join(resolve(CENSUS), `${name}.zip`);
  const sum = createHash('sha256').update(readFileSync(zip)).digest('hex');
  if (sum !== SHA256[name]) throw new Error(`${name}.zip: sha256 ${sum}, expected ${SHA256[name]} (Census GENZ2024)`);
  return execFileSync('unzip', ['-p', zip, `${name}.${ext}`], { maxBuffer: 64 << 20 });
}

// ---------------------------------------------------------------- shapefile (polygons only)
/** Each record's rings, in order (ESRI: outer rings clockwise, holes counter-clockwise). */
function readShp(buf) {
  if (buf.readInt32BE(0) !== 9994) throw new Error('not a shapefile');
  const out = [];
  let o = 100;
  while (o < buf.length) {
    const len = buf.readInt32BE(o + 4) * 2; const c = o + 8;
    const type = buf.readInt32LE(c);
    if (type === 0) { out.push([]); o = c + len; continue; }
    if (type !== 5) throw new Error(`shape type ${type}: only polygons are read`);
    const parts = buf.readInt32LE(c + 36); const points = buf.readInt32LE(c + 40);
    const starts = Array.from({ length: parts }, (_, i) => buf.readInt32LE(c + 44 + i * 4));
    const p0 = c + 44 + parts * 4;
    const rings = starts.map((s, i) => {
      const e = i + 1 < parts ? starts[i + 1] : points;
      return Array.from({ length: e - s }, (_, k) => [buf.readDoubleLE(p0 + (s + k) * 16), buf.readDoubleLE(p0 + (s + k) * 16 + 8)]);
    });
    out.push(rings);
    o = c + len;
  }
  return out;
}

/** dBase III records as objects (UTF-8, per the archives' .cpg). */
function readDbf(buf) {
  const n = buf.readUInt32LE(4); const head = buf.readUInt16LE(8); const size = buf.readUInt16LE(10);
  const fields = [];
  for (let o = 32; buf[o] !== 0x0d; o += 32) fields.push({ name: buf.toString('latin1', o, o + 11).replace(/\0.*$/, ''), len: buf[o + 16] });
  return Array.from({ length: n }, (_, r) => {
    let o = head + r * size + 1; const row = {};
    for (const f of fields) { row[f.name] = buf.toString('utf8', o, o + f.len).trim(); o += f.len; }
    return row;
  });
}

const signedArea = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return a / 2; };
const inRing = (p, r) => { let x = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i]; const [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) x = !x; } return x; };

/** ESRI rings to GeoJSON polygons: each hole goes with the outer ring that holds it. */
function polygons(rings) {
  const outers = []; const holes = [];
  for (const r of rings) (signedArea(r) < 0 ? outers : holes).push(r); // clockwise (y up): negative here
  const polys = outers.map((r) => [r]);
  for (const h of holes) { const p = polys.find((q) => inRing(h[0], q[0])); if (p) p.push(h); }
  return polys;
}

/** A point inside the largest part: its centroid, else the middle of the widest span across it at that latitude. */
function anchor(polys) {
  let best = null; let area = -1;
  for (const p of polys) { const a = Math.abs(signedArea(p[0])); if (a > area) { area = a; best = p; } }
  const r = best[0];
  let cx = 0; let cy = 0; let a6 = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const f = r[j][0] * r[i][1] - r[i][0] * r[j][1]; cx += (r[j][0] + r[i][0]) * f; cy += (r[j][1] + r[i][1]) * f; a6 += f * 3; }
  const c = a6 ? [cx / a6, cy / a6] : r[0];
  const inside = (p) => inRing(p, r) && !best.slice(1).some((h) => inRing(p, h));
  if (inside(c)) return c;
  const xs = [];
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i]; const [xj, yj] = r[j]; if ((yi > c[1]) !== (yj > c[1])) xs.push(((xj - xi) * (c[1] - yi)) / (yj - yi) + xi); }
  xs.sort((m, n) => m - n);
  let w = -1; let m = c;
  for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > w) { w = xs[i + 1] - xs[i]; m = [(xs[i] + xs[i + 1]) / 2, c[1]]; }
  return m;
}

/** Douglas–Peucker on one ring, keeping at least four points. */
function simplify(r, tol) {
  if (r.length <= 5) return r;
  const keep = new Uint8Array(r.length); keep[0] = keep[r.length - 1] = 1;
  const stack = [[0, r.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); let d = 0; let k = -1;
    const [ax, ay] = r[a]; const [bx, by] = r[b]; const dx = bx - ax; const dy = by - ay; const l = Math.hypot(dx, dy) || 1;
    for (let i = a + 1; i < b; i++) { const e = Math.abs(dy * r[i][0] - dx * r[i][1] + bx * ay - by * ax) / l; if (e > d) { d = e; k = i; } }
    if (d > tol && k > 0) { keep[k] = 1; stack.push([a, k], [k, b]); }
  }
  const out = r.filter((_, i) => keep[i]);
  return out.length >= 4 ? out : r;
}
const q4 = (n) => Math.round(n * 1e4) / 1e4;

function load(name, idOf) {
  const shapes = readShp(member(name, 'shp')); const rows = readDbf(member(name, 'dbf'));
  if (shapes.length !== rows.length) throw new Error(`${name}: ${shapes.length} shapes, ${rows.length} rows`);
  return rows.map((row, i) => ({ row, id: idOf(row), polys: polygons(shapes[i]) }));
}
const counties = load('cb_2024_us_county_20m', (r) => r.GEOID);
const states = load('cb_2024_us_state_20m', (r) => r.GEOID);

const fc = (items, props) => ({ type: 'FeatureCollection', features: items.map((it) => ({ type: 'Feature', properties: props(it), geometry: { type: 'MultiPolygon', coordinates: it.polys } })) });
const countyProps = (it) => ({ GEOID: it.id, NAME: it.row.NAMELSAD });
const stateProps = (it) => ({ GEOID: it.id, NAME: it.row.NAME });

// Tiles: z0–6 (the files' 1:20M scale); the engine overzooms past z6.
const MAXZ = 6;
const opts = { maxZoom: MAXZ, indexMaxZoom: MAXZ, indexMaxPoints: 0, extent: 4096, buffer: 64, tolerance: 3 };
const idx = { counties: new GeoJSONVT(fc(counties, countyProps), opts), states: new GeoJSONVT(fc(states, stateProps), opts) };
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
const pm = writePmtiles({
  tiles, gzip: true, minZoom: 0, maxZoom: MAXZ, bounds: [-180, 17, 180, 72], center: [-98, 39, 3],
  metadata: {
    name: 'US counties and states',
    description: 'U.S. Census Bureau cartographic boundaries 2024 (1:20M): counties and states, GEOID and NAME, z0–6.',
    attribution: 'U.S. Census Bureau',
    version: 'cb_2024_20m',
    vector_layers: [
      { id: 'counties', fields: { GEOID: 'String', NAME: 'String' }, minzoom: 0, maxzoom: MAXZ },
      { id: 'states', fields: { GEOID: 'String', NAME: 'String' }, minzoom: 0, maxzoom: MAXZ },
    ],
  },
});

const STUSPS = Object.fromEntries(states.map((s) => [s.row.STATEFP, s.row.STUSPS]));
const ix = (p) => [q4(p[0]), q4(p[1])];
const index = {
  counties: counties.map((c) => [c.id, c.row.NAMELSAD, c.row.STUSPS || STUSPS[c.row.STATEFP], ...ix(anchor(c.polys))]).sort((a, b) => (a[0] < b[0] ? -1 : 1)),
  states: states.map((s) => [s.id, s.row.NAME, s.row.STUSPS, ...ix(anchor(s.polys))]).sort((a, b) => (a[0] < b[0] ? -1 : 1)),
};

mkdirSync(resolve(OUT), { recursive: true });
writeFileSync(join(OUT, 'us-areas.pmtiles'), pm.buffer ?? pm);
writeFileSync(join(OUT, 'us-areas.json'), `${JSON.stringify(index)}\n`);
if (process.argv.includes('--geojson')) {
  const small = (items) => items.map((it) => ({ ...it, polys: it.polys.map((p) => p.map((r) => simplify(r, 0.005).map(ix))) }));
  writeFileSync(join(OUT, 'us-counties.geojson'), JSON.stringify(fc(small(counties), countyProps)));
  writeFileSync(join(OUT, 'us-states.geojson'), JSON.stringify(fc(small(states), stateProps)));
}
console.log(`us-areas: ${counties.length} counties, ${states.length} states, ${tiles.length} tiles, ${(pm.buffer ?? pm).length} bytes`);
