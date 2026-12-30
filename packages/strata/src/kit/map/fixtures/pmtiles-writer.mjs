/**
 * A minimal PMTiles v3 writer (from the spec): one root directory, tiles in
 * tile-id order, identical tiles stored once. Used by `make-fixtures.mjs`
 * (the test basemap) and `make-world-basemap.mjs` (the shipped world map).
 *
 *   writePmtiles({ tiles: [{ z, x, y, data }], gzip, minZoom, maxZoom, bounds, center, metadata })
 *   -> Buffer
 */
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

// Tile id order (PMTiles v3): z0 first, then a Hilbert curve per zoom.
function hilbertD(n, x, y) {
  let d = 0;
  for (let s = n / 2; s >= 1; s /= 2) {
    const rx = (x & s) > 0 ? 1 : 0; const ry = (y & s) > 0 ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (ry === 0) { if (rx === 1) { x = s - 1 - x; y = s - 1 - y; } const t = x; x = y; y = t; }
  }
  return d;
}
export const tileId = (z, x, y) => { let acc = 0; for (let i = 0; i < z; i++) acc += 4 ** i; return acc + hilbertD(2 ** z, x, y); };

const varint = (out, n) => { while (n >= 0x80) { out.push((n & 0x7f) | 0x80); n = Math.floor(n / 128); } out.push(n); };

export function writePmtiles({ tiles, gzip = false, minZoom, maxZoom, bounds, center, metadata }) {
  const sorted = tiles.map((t) => ({ id: tileId(t.z, t.x, t.y), data: gzip ? gzipSync(t.data, { level: 9 }) : Buffer.from(t.data) })).sort((a, b) => a.id - b.id);
  const seen = new Map();
  const blobs = [];
  let offset = 0;
  const entries = [];
  for (const t of sorted) {
    const key = createHash('sha256').update(t.data).digest('hex');
    let at = seen.get(key);
    if (!at) { at = { offset, length: t.data.length }; seen.set(key, at); blobs.push(t.data); offset += t.data.length; }
    const prev = entries.at(-1);
    // Consecutive ids with the same bytes become one run.
    if (prev && prev.id + prev.run === t.id && prev.offset === at.offset) prev.run += 1;
    else entries.push({ id: t.id, run: 1, offset: at.offset, length: at.length });
  }
  const dir = [];
  varint(dir, entries.length);
  let last = 0;
  for (const e of entries) { varint(dir, e.id - last); last = e.id; }
  for (const e of entries) varint(dir, e.run);
  for (const e of entries) varint(dir, e.length);
  entries.forEach((e, i) => varint(dir, i > 0 && e.offset === entries[i - 1].offset + entries[i - 1].length ? 0 : e.offset + 1));
  const dirBuf = Buffer.from(dir);
  if (127 + dirBuf.length > 16384) throw new Error(`pmtiles: root directory ${dirBuf.length} bytes does not fit the first 16 KiB`);
  const meta = Buffer.from(JSON.stringify(metadata));
  const data = Buffer.concat(blobs);

  const H = Buffer.alloc(127);
  H.write('PMTiles', 0, 'ascii'); H.writeUInt8(3, 7);
  const u64 = (o, v) => H.writeBigUInt64LE(BigInt(v), o);
  const rootOff = 127; const metaOff = rootOff + dirBuf.length; const dataOff = metaOff + meta.length;
  u64(8, rootOff); u64(16, dirBuf.length); u64(24, metaOff); u64(32, meta.length);
  u64(40, dataOff + data.length); u64(48, 0); u64(56, dataOff); u64(64, data.length);
  u64(72, sorted.length); u64(80, entries.length); u64(88, blobs.length);
  H.writeUInt8(1, 96); // clustered
  H.writeUInt8(1, 97); // internal compression: none
  H.writeUInt8(gzip ? 2 : 1, 98); // tile compression: gzip or none
  H.writeUInt8(1, 99); // tile type: mvt
  H.writeUInt8(minZoom, 100); H.writeUInt8(maxZoom, 101);
  const e7 = (o, v) => H.writeInt32LE(Math.round(v * 1e7), o);
  e7(102, bounds[0]); e7(106, bounds[1]); e7(110, bounds[2]); e7(114, bounds[3]);
  H.writeUInt8(center[2], 118); e7(119, center[0]); e7(123, center[1]);
  return { buffer: Buffer.concat([H, dirBuf, meta, data]), tiles: sorted.length, entries: entries.length, unique: blobs.length };
}
