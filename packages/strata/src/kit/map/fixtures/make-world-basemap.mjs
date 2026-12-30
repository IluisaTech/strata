#!/usr/bin/env node
/**
 * Builds the world basemap that ships with the package:
 * `packages/strata/assets/basemap-world.pmtiles`, PMTiles v3, vector (MVT,
 * gzip), z0–5, layers `earth` (land), `water` (lakes) and `boundaries`
 * (country borders on land), the layer names `mapStyle` already draws.
 * z0–2 come from Natural Earth 1:110m, z3–5 from 1:50m; the engine
 * overzooms past z5. No labels, so no glyphs are ever fetched.
 *
 * Source: Natural Earth (public domain), https://www.naturalearthdata.com/,
 * the GeoJSON in github.com/nvkelso/natural-earth-vector at tag v5.1.2.
 * The raw files are not kept in the repo; download them to a directory and
 * pass it (the expected sha256 sums are checked, so the output is
 * reproducible):
 *
 *   B=https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson
 *   for f in ne_110m_land ne_50m_land ne_110m_lakes ne_50m_lakes \
 *            ne_110m_admin_0_boundary_lines_land ne_50m_admin_0_boundary_lines_land; do
 *     curl -fsSL -o "$DIR/$f.geojson" "$B/$f.geojson"; done
 *   node src/kit/map/fixtures/make-world-basemap.mjs --ne "$DIR"
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GeoJSONVT } from '@maplibre/geojson-vt';
import { fromGeojsonVt } from '@maplibre/vt-pbf';
import { writePmtiles } from './pmtiles-writer.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(HERE, '../../../../assets/basemap-world.pmtiles');
const at = process.argv.indexOf('--ne');
if (at < 0 || !process.argv[at + 1]) { console.error('usage: make-world-basemap.mjs --ne <dir with the Natural Earth GeoJSON>'); process.exit(2); }
const NE = resolve(process.argv[at + 1]);

const SHA256 = {
  ne_110m_land: '9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9',
  ne_50m_land: 'e874b27a51d146452be360cafb3cc50c86001074a67d534113e6534682f9826b',
  ne_110m_lakes: 'eb02ecc86c82004fccbf979058bfabbbd6c2d07968c7844d38eb1c9152d2ffc9',
  ne_50m_lakes: 'd350b75978b26fe839b797c2c529b2fb8f47fb3983c03f4964e36d5df9378a52',
  ne_110m_admin_0_boundary_lines_land: 'd42479fd79552cca4eec7f85fcdca717a790d29ff06be7676f1af0568c6d3f7c',
  ne_50m_admin_0_boundary_lines_land: '2faac4f6b34386f3d21b6e018cf151f241f00e5c936d44dd17d7d9bfb147fa48',
};

function load(name) {
  const raw = readFileSync(join(NE, `${name}.geojson`));
  const sum = createHash('sha256').update(raw).digest('hex');
  if (sum !== SHA256[name]) throw new Error(`${name}.geojson: sha256 ${sum}, expected ${SHA256[name]} (Natural Earth v5.1.2)`);
  const fc = JSON.parse(raw.toString('utf8'));
  // Geometry only: the style reads no properties, and names would only add bytes.
  return { type: 'FeatureCollection', features: fc.features.filter((f) => f.geometry).map((f) => ({ type: 'Feature', properties: {}, geometry: f.geometry })) };
}

const MAXZ = 5;
const SPLIT = 3; // z0–2 from 1:110m, z3–5 from 1:50m
const opts = (maxZoom) => ({ maxZoom, indexMaxZoom: maxZoom, indexMaxPoints: 0, extent: 4096, buffer: 64, tolerance: 3 });
const scale = (s, maxZoom) => ({
  earth: new GeoJSONVT(load(`ne_${s}_land`), opts(maxZoom)),
  water: new GeoJSONVT(load(`ne_${s}_lakes`), opts(maxZoom)),
  boundaries: new GeoJSONVT(load(`ne_${s}_admin_0_boundary_lines_land`), opts(maxZoom)),
});
const small = scale('110m', SPLIT - 1);
const large = scale('50m', MAXZ);

const tiles = [];
for (let z = 0; z <= MAXZ; z++) {
  const idx = z < SPLIT ? small : large;
  for (let x = 0; x < 2 ** z; x++) {
    for (let y = 0; y < 2 ** z; y++) {
      const layers = {};
      for (const [k, i] of Object.entries(idx)) { const t = i.getTile(z, x, y); if (t && t.features.length) layers[k] = t; }
      // Open ocean is the background colour: no tile at all.
      if (!Object.keys(layers).length) continue;
      tiles.push({ z, x, y, data: fromGeojsonVt(layers, { version: 2, extent: 4096 }) });
    }
  }
}

const out = writePmtiles({
  tiles,
  gzip: true,
  minZoom: 0,
  maxZoom: MAXZ,
  bounds: [-180, -85.0511, 180, 85.0511],
  center: [0, 20, 1],
  metadata: {
    name: 'Strata world basemap',
    description: 'Land, lakes and country borders on land, z0–5, no labels.',
    attribution: 'Natural Earth',
    version: 'Natural Earth v5.1.2',
    vector_layers: ['earth', 'water', 'boundaries'].map((id) => ({ id, fields: {}, minzoom: 0, maxzoom: MAXZ })),
  },
});
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, out.buffer);
const perZoom = Array.from({ length: MAXZ + 1 }, (_, z) => tiles.filter((t) => t.z === z).length);
console.log(`world: ${out.tiles} tiles (${perZoom.join('/')} per zoom), ${out.unique} unique, ${out.entries} directory entries, ${out.buffer.length} bytes -> ${OUT}`);
