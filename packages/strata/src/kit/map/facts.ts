/**
 * `GeoMap`'s words for screen readers, with no table on screen:
 *  - `rowFacts`: one feature's values as a sentence ("Heading 357°, speed
 *    252 m/s, altitude 11,280 m"), said when it is chosen (on the map, from
 *    Find or from the click chooser);
 *  - `inViewWords`: what the view holds, per layer, and the names nearest
 *    its centre, kept in a visually hidden summary and said politely once
 *    the map settles (while focus is in it).
 * Pure, and free of kit imports (the canvas chunk reads it too), so the
 * shell, the canvas and the tests read the same words.
 */
import type { PreparedLayer, TableRow } from './model';

/** How many names nearest the centre the in-view summary says. */
export const SUMMARY_NAMES = 5;

const km = (n: number) => `${n >= 100 ? Math.round(n).toLocaleString('en-US') : Math.round(n * 10) / 10} km`;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * One feature's values, in the order the layer's kind reads them, then its own
 * columns; empty values are left out. `names`: a link's ends by key;
 * `stateLabel`: a link state's words (the shell passes the kit's status labels).
 */
export function rowFacts(p: PreparedLayer, r: TableRow, names?: ReadonlyMap<string, string>, stateLabel: (s: string) => string = (s) => s): string {
  const s = rowFactList(p, r, names, stateLabel).join(', ');
  return s ? s[0].toUpperCase() + s.slice(1) : '';
}

/** The same values one by one, in lower case ("heading 92°", "speed 231 m/s"): the default card's list. */
export function rowFactList(p: PreparedLayer, r: TableRow, names?: ReadonlyMap<string, string>, stateLabel: (s: string) => string = (s) => s): string[] {
  const stateWords = (s: unknown) => (s === null || s === undefined ? 'none' : stateLabel(String(s)));
  const out: string[] = [];
  const c = r.cells;
  const l = p.layer;
  if (l.kind === 'links') {
    const end = (v: unknown) => (v === null || v === undefined ? 'none' : names?.get(String(v)) ?? `${String(v)} (not on the map)`);
    out.push(`from ${end(c.from)} to ${end(c.to)}`);
    if (l.state && c.state !== undefined) out.push(stateWords(c.state));
    if (l.weight && isNum(c.weight)) out.push(`weight ${l.format ? l.format(c.weight) : String(c.weight)}`);
    if (isNum(c.length)) out.push(km(c.length));
  } else if (l.kind === 'lines') {
    const fmt = l.format ?? ((n: number) => String(n));
    if (l.category && c.category) out.push(String(c.category));
    if (l.value && isNum(c.value)) out.push(`value ${fmt(c.value)}`);
    if (r.located && isNum(c.length)) out.push(km(c.length));
  } else if (l.kind === 'heatmap') {
    if (isNum(c.weight)) out.push(`weight ${c.weight}`);
  } else if (l.kind === 'areas') {
    const fmt = l.format ?? ((n: number) => String(n));
    if (l.value) {
      out.push(isNum(c.value) ? `value ${fmt(c.value)}` : 'no data');
      if (r.classLabel && isNum(c.value)) out.push(`class ${r.classLabel}`);
    }
  } else if (l.kind === 'choropleth' || l.kind === 'extrusion') {
    const fmt = l.format ?? ((n: number) => String(n));
    out.push(isNum(c.value) ? `value ${fmt(c.value)}` : 'no data');
    if (r.classLabel) out.push(`class ${r.classLabel}`);
  } else if (l.kind === 'points') {
    if (isNum(c.heading)) out.push(`heading ${c.heading}°`);
    if (isNum(c.speed)) out.push(`speed ${Math.round(c.speed)} m/s`);
    if (l.color && isNum(c.shade)) out.push(`${l.color.label.toLowerCase()} ${(l.color.format ?? ((n: number) => String(Math.round(n * 100) / 100)))(c.shade)}`);
    if (l.altitude && isNum(c.altitude)) out.push(`altitude ${Math.round(c.altitude).toLocaleString('en-US')} m`);
  }
  if (l.kind !== 'tiles') {
    for (const col of l.columns ?? []) {
      const v = c[col.key];
      if (v === null || v === undefined || v === '') continue;
      out.push(`${col.header.toLowerCase()} ${String(v)}`);
    }
  }
  if (!r.located) out.push('no location');
  return out;
}

/** What the view holds: each layer's count in view (layers with none left out), and the names nearest the centre. */
export interface InView {
  counts: { label: string; count: number }[];
  nearest: string[];
}

/** The summary in words: "In view: Flights 212, Airports 14. Nearest the centre: DLH4, BAW12." */
export function inViewWords(v: InView): string {
  const total = v.counts.reduce((n, c) => n + c.count, 0);
  if (!total) return 'Nothing in view.';
  const counts = v.counts.filter((c) => c.count > 0).map((c) => `${c.label} ${c.count.toLocaleString('en-US')}`).join(', ');
  return `In view: ${counts}.${v.nearest.length ? ` Nearest the centre: ${v.nearest.join(', ')}.` : ''}`;
}

/**
 * The `n` nearest the centre, by a flat distance on the ground (longitude
 * scaled by the cosine of the latitude): one pass, a short sorted list kept.
 */
export class Nearest {
  private list: { name: string; d: number }[] = [];
  private readonly cos: number;
  constructor(private readonly centre: readonly [number, number], private readonly n = SUMMARY_NAMES) {
    this.cos = Math.cos((centre[1] * Math.PI) / 180);
  }
  add(name: string, p: readonly [number, number]) {
    let dx = Math.abs(p[0] - this.centre[0]);
    if (dx > 180) dx = 360 - dx;
    dx *= this.cos;
    const dy = p[1] - this.centre[1];
    const d = dx * dx + dy * dy;
    if (this.list.length >= this.n && d >= this.list[this.list.length - 1].d) return;
    let i = this.list.length;
    while (i > 0 && this.list[i - 1].d > d) i--;
    this.list.splice(i, 0, { name, d });
    if (this.list.length > this.n) this.list.pop();
  }
  names(): string[] { return this.list.map((x) => x.name); }
}
