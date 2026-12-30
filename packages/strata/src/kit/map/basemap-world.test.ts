/**
 * The shipped world basemap (`assets/basemap-world.pmtiles`, built by
 * `fixtures/make-world-basemap.mjs` from Natural Earth). Read back with the
 * engine's own PMTiles reader and decoded as MVT, so a broken archive fails
 * here rather than as a blank map. `checkWorld` passes on the real file and
 * fails on planted copies (a guard that passes on both guards nothing).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { PbfReader } from 'pbf';
import { VectorTile } from '@mapbox/vector-tile';
import { PMTiles, type Source } from 'pmtiles';
import { describe, expect, it } from 'vitest';
import { WORLD_ATTRIBUTION, isSameOrigin, worldBasemap } from './model';

const FILE = resolve(__dirname, '../../../assets/basemap-world.pmtiles');
const LIMIT = 1.5 * 1024 * 1024;
const LAYERS = ['earth', 'water', 'boundaries'];

const source = (buf: Buffer): Source => ({
  getKey: () => 'world',
  getBytes: async (offset, length) => {
    const b = buf.subarray(offset, offset + length);
    return { data: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer };
  },
});
// Node's own gunzip: the archive's tiles are gzip (compression 2).
const archive = (buf: Buffer) => new PMTiles(source(buf), undefined, async (data, c) => (c === 2 ? new Uint8Array(gunzipSync(new Uint8Array(data))).buffer : data));

async function layersAt(p: PMTiles, z: number, x: number, y: number): Promise<Record<string, number> | null> {
  const t = await p.getZxy(z, x, y);
  if (!t) return null;
  const vt = new VectorTile(new PbfReader(new Uint8Array(t.data)));
  return Object.fromEntries(Object.entries(vt.layers).map(([k, l]) => [k, l.length]));
}

/** What is wrong with an archive, as sentences; empty when it is fit to ship. */
async function checkWorld(buf: Buffer): Promise<string[]> {
  const out: string[] = [];
  if (buf.length > LIMIT) out.push(`${buf.length} bytes, over ${LIMIT}`);
  const p = archive(buf);
  const h = await p.getHeader();
  if (h.specVersion !== 3) out.push(`spec version ${h.specVersion}`);
  if (h.minZoom !== 0 || h.maxZoom !== 5) out.push(`zooms ${h.minZoom}–${h.maxZoom}, not 0–5`);
  if (h.minLon > -179 || h.maxLon < 179) out.push('does not cover the world');
  const meta = (await p.getMetadata()) as { attribution?: string; vector_layers?: { id: string }[] };
  if (meta.attribution !== WORLD_ATTRIBUTION) out.push(`attribution ${meta.attribution}`);
  const ids = (meta.vector_layers ?? []).map((l) => l.id);
  if (ids.join() !== LAYERS.join()) out.push(`layers ${ids.join()}`);
  // Europe at z5 (around 10°E 50°N): land and borders.
  const europe = await layersAt(p, 5, 16, 10);
  if (!europe?.earth || !europe.boundaries) out.push(`Europe z5: ${JSON.stringify(europe)}`);
  // The whole world at z0: land, lakes and borders, nothing else.
  const world = await layersAt(p, 0, 0, 0);
  if (!world || LAYERS.some((l) => !world[l]) || Object.keys(world).some((l) => !LAYERS.includes(l))) out.push(`world z0: ${JSON.stringify(world)}`);
  // The Great Lakes at z3: lakes are water.
  const lakes = await layersAt(p, 3, 2, 2);
  if (!lakes?.water) out.push(`Great Lakes z3: ${JSON.stringify(lakes)}`);
  // Open North Pacific at z5: no tile (the background is the sea).
  if (await layersAt(p, 5, 3, 12)) out.push('open ocean has a tile');
  return out;
}

describe('the shipped world basemap', () => {
  const real = readFileSync(FILE);

  it('is a PMTiles v3 world archive, z0–5, earth/water/boundaries, credited, under 1.5 MB', async () => {
    expect(await checkWorld(real)).toEqual([]);
  });

  it('fails the check when its credit is dropped (planted)', async () => {
    // Same length, so every offset still holds: only the metadata's words change.
    const planted = Buffer.from(real.toString('latin1').replace('"attribution":"Natural Earth"', '"attribution":"Natural Eartx"'), 'latin1');
    expect(await checkWorld(planted)).toContain('attribution Natural Eartx');
  });

  it('fails the check when a layer is renamed away from the style (planted)', async () => {
    const planted = Buffer.from(real.toString('latin1').replace('{"id":"water"', '{"id":"lakes"'), 'latin1');
    expect((await checkWorld(planted)).some((s) => s.startsWith('layers '))).toBe(true);
  });

  it('fails the check when the archive is over budget (planted)', async () => {
    const planted = Buffer.concat([real, Buffer.alloc(LIMIT)]);
    expect((await checkWorld(planted)).some((s) => s.includes('over'))).toBe(true);
  });

  it('worldBasemap credits Natural Earth and keeps the off-origin refusal', () => {
    expect(worldBasemap('/assets/basemap-world-abc.pmtiles')).toEqual({ pmtiles: '/assets/basemap-world-abc.pmtiles', attribution: 'Natural Earth', maxZoom: 5 });
    expect(isSameOrigin(worldBasemap('/assets/basemap-world.pmtiles').pmtiles, 'https://app.example/')).toBe(true);
    expect(isSameOrigin(worldBasemap('https://cdn.example/basemap-world.pmtiles').pmtiles, 'https://app.example/')).toBe(false);
  });
});
