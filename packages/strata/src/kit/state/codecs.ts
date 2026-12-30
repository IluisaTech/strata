/**
 * How a value is written into the address and read back.
 *
 * A codec turns a value into the text of one query parameter and back. Reading
 * never throws and never rewrites the address: text that does not parse (a
 * hand-edited link, an old link after a column was renamed) is `undefined`,
 * and the hook shows the default instead. A value whose text equals the
 * default's is left out of the address, so a link carries only what differs.
 */
import type { TableSort } from '../DataTable';

export interface UrlCodec<T> {
  /** The parameter's text for `value`. */
  write: (value: T) => string;
  /** The value for the parameter's text, or `undefined` when it does not parse. */
  read: (text: string) => T | undefined;
}

/** A map's view in the address: centre and zoom, rounded so a link stays short. */
export interface MapViewValue {
  lng: number;
  lat: number;
  zoom: number;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function validIsoDate(text: string): boolean {
  const m = ISO_DATE.exec(text);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** An item inside an array parameter: `,` separates items, so it (and `%`) is escaped inside one. */
const escapeItem = (s: string) => s.replace(/%/g, '%25').replace(/,/g, '%2C');
const unescapeItem = (s: string) => s.replace(/%2C/gi, ',').replace(/%25/g, '%');

const round = (n: number, places: number) => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

/** The codecs. Each is a plain object, so a product can write its own beside them. */
export const url = {
  /** Text, as typed. */
  string: { write: (v: string) => v, read: (t: string) => t } as UrlCodec<string>,

  /** A finite number, optionally bounded or whole. Out of range reads as not parsing (the default shows). */
  number(opts: { min?: number; max?: number; integer?: boolean } = {}): UrlCodec<number> {
    return {
      write: (v) => String(v),
      read: (t) => {
        if (t.trim() === '') return undefined;
        const n = Number(t);
        if (!Number.isFinite(n)) return undefined;
        if (opts.integer && !Number.isInteger(n)) return undefined;
        if (opts.min != null && n < opts.min) return undefined;
        if (opts.max != null && n > opts.max) return undefined;
        return n;
      },
    };
  },

  /** A whole number of at least 1: a page of results. */
  page: {
    write: (v: number) => String(v),
    read: (t: string) => (/^[1-9]\d{0,8}$/.test(t) ? Number(t) : undefined),
  } as UrlCodec<number>,

  /** `true` or `false`. */
  boolean: {
    write: (v: boolean) => (v ? 'true' : 'false'),
    read: (t: string) => (t === 'true' ? true : t === 'false' ? false : undefined),
  } as UrlCodec<boolean>,

  /** One of a fixed set (a tab, a view). Anything else reads as not parsing. */
  enum<const V extends string>(values: readonly V[]): UrlCodec<V> {
    return { write: (v) => v, read: (t) => ((values as readonly string[]).includes(t) ? (t as V) : undefined) };
  },

  /** A list, comma-separated (`?status=open,failed`). An item that does not parse is dropped. */
  array<T>(item: UrlCodec<T>): UrlCodec<T[]> {
    return {
      write: (v) => v.map((x) => escapeItem(item.write(x))).join(','),
      read: (t) => {
        if (t === '') return [];
        const out: T[] = [];
        for (const part of t.split(',')) {
          const x = item.read(unescapeItem(part));
          if (x !== undefined) out.push(x);
        }
        return out;
      },
    };
  },

  /** A calendar date as `YYYY-MM-DD`, the form `DateInput` reads and writes. Not a real date reads as not parsing. */
  date: {
    write: (v: string) => v,
    read: (t: string) => (validIsoDate(t) ? t : undefined),
  } as UrlCodec<string>,

  /**
   * A table's sort as `key` (ascending) or `-key` (descending), the form most
   * APIs take. Only the given column keys read (without `keys`, any plain
   * word); `null` (no sort) is written as an empty value, so a default sort
   * can still be turned off in a link.
   */
  sort(keys?: readonly string[]): UrlCodec<TableSort | null> {
    return {
      write: (v) => (v ? `${v.dir === 'desc' ? '-' : ''}${v.key}` : ''),
      read: (t) => {
        if (t === '') return null;
        const desc = t.startsWith('-');
        const key = desc ? t.slice(1) : t;
        return (keys ? keys.includes(key) : /^[\w.-]+$/.test(key)) ? { key, dir: desc ? 'desc' : 'asc' } : undefined;
      },
    };
  },

  /** A map's centre and zoom as `lng,lat,zoom`, rounded to 5 places (about a metre) and 2 for zoom. */
  mapView: {
    write: (v: MapViewValue) => `${round(v.lng, 5)},${round(v.lat, 5)},${round(v.zoom, 2)}`,
    read: (t: string) => {
      const parts = t.split(',');
      if (parts.length !== 3 || parts.some((p) => p.trim() === '')) return undefined;
      const [lng, lat, zoom] = parts.map(Number);
      if (![lng, lat, zoom].every(Number.isFinite)) return undefined;
      if (lng < -180 || lng > 180 || lat < -90 || lat > 90 || zoom < 0 || zoom > 24) return undefined;
      return { lng, lat, zoom };
    },
  } as UrlCodec<MapViewValue>,
};

/* ------------------------------------------------------------------------ */
/* The query string.                                                         */

/**
 * Encodes one parameter's text: what a person can read in a link stays
 * readable (`,` `:` `/` `@`), a space is `+`, everything else is escaped.
 */
export function encodeQueryText(s: string): string {
  return encodeURIComponent(s)
    .replace(/%20/g, '+')
    .replace(/%2C/gi, ',')
    .replace(/%3A/gi, ':')
    .replace(/%2F/gi, '/')
    .replace(/%40/gi, '@');
}

function decodeQueryText(s: string): string {
  try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; }
}

/** The parameters, in order, as written (raw) and as text (decoded). */
export interface QueryPart { raw: string; key: string; value: string }

export function parseQuery(search: string): QueryPart[] {
  const q = search.startsWith('?') ? search.slice(1) : search;
  if (!q) return [];
  return q.split('&').filter(Boolean).map((raw) => {
    const i = raw.indexOf('=');
    const k = i < 0 ? raw : raw.slice(0, i);
    const v = i < 0 ? '' : raw.slice(i + 1);
    return { raw, key: decodeQueryText(k), value: decodeQueryText(v) };
  });
}

/** The text of `key`, or `null` when the address does not carry it. */
export function getParam(search: string, key: string): string | null {
  for (const p of parseQuery(search)) if (p.key === key) return p.value;
  return null;
}

/**
 * The query with `changes` applied (`null` removes the key). Parameters the
 * kit does not own are kept byte for byte and in place; a new one goes last.
 */
export function setParams(search: string, changes: Record<string, string | null>): string {
  const parts = parseQuery(search);
  const done = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    if (!(p.key in changes)) { out.push(p.raw); continue; }
    if (done.has(p.key)) continue; // a repeated key the kit owns collapses to one
    done.add(p.key);
    const v = changes[p.key];
    if (v != null) out.push(`${encodeQueryText(p.key)}=${encodeQueryText(v)}`);
  }
  for (const [k, v] of Object.entries(changes)) {
    if (done.has(k) || v == null) continue;
    out.push(`${encodeQueryText(k)}=${encodeQueryText(v)}`);
  }
  return out.length ? `?${out.join('&')}` : '';
}
