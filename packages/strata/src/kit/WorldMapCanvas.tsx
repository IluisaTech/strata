/**
 * The drawn half of `WorldMap`, in its own lazy chunk.
 *
 * The land is a **dot matrix**: Equal Earth centred on 10° E, a dot per
 * 8-unit grid cell, cropped to latitudes −56°…80°, inside a plain bordered
 * frame. The dots are precomputed data (`worldMap/worldDots.ts`); nothing is
 * tested against land at runtime, and no atlas is bundled. The frame is a fixed `W × H` view
 * box scaled by CSS; `fit` narrows the view box to the places shown.
 *
 * The land is an `aria-hidden` SVG; the pins are real `<button>`s laid over it
 * at percentages, which is what makes them focusable, nameable and clickable
 * without inventing a role on an SVG group.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { MAP_LATITUDES, MAP_PROJECTION, fitBox, flatFrame, type ViewBox } from './worldMapFrame';
import { LAND_DOTS } from './worldMap/worldDots';
import type { Tone } from './Surfaces';

/** A latitude/longitude box whose land stays at full weight; the rest is dimmed. */
export interface MapArea { south: number; north: number; west: number; east: number }

/**
 * A pin as the wrapper hands it over: placed, with its tone and whether it
 * needs attention already worked out. This chunk imports nothing from the kit
 * on purpose, so loading it never re-partitions the kit's own chunks.
 */
export interface CanvasPin {
  id: string;
  name: string;
  lat: number;
  lon: number;
  weight: number;
  tone: Tone;
  /** A place nobody hears from: a dashed edge as well as the tone (`DASHED_STATES`). */
  dashed: boolean;
  /** The diameter in px at full pin scale, instead of the size from `weight`. */
  size?: number;
  /** Named on hover and focus, never chosen; drawn above choosable pins, the pointer passing through where it sits on one. */
  inert?: boolean;
  /** `cluster` (filled, sized by weight), `region` (a ring with a toned centre) or `control` (a small diamond). */
  kind?: 'cluster' | 'region' | 'control';
  /** A label drawn beside the pin while it is chosen (wide screens only). */
  chip?: string;
  /**
   * A nudge in px at full pin scale (it shrinks with the pins). A `control`
   * diamond that shares its place with another pin is nudged 15 px left by
   * default, so it never sits under the region's pin.
   */
  dx?: number;
  dy?: number;
  badge?: number;
  disabled?: boolean;
  /**
   * Shown dimmed and not choosable, but still focusable so its name — which
   * carries the reason — is read on focus and shown on hover.
   */
  unavailable?: boolean;
  state: string;
}

const { width: W, height: H } = flatFrame();

/** How far a control diamond steps left of a pin it shares a place with. */
export const CONTROL_NUDGE = -15;

/** Pins are drawn at full size from 820 px of map width and shrink to 55% below it. */
const pinScale = (px: number) => Math.max(0.55, Math.min(1, px / 820));

/**
 * A cluster disc's fill: its tone's tint with some of the tone mixed in, so a
 * light-mode disc never reads as an empty ring (`pinFill` in `WorldMap.tsx`
 * is the same, for the legend swatch).
 */
const fillOf = (tone: Tone) => `color-mix(in srgb, var(--tone-${tone}-fg) 16%, var(--tone-${tone}-bg))`;

/** A cluster pin's diameter at full scale: 20–34 px by the square root of its weight. */
export const clusterPinSize = (weight: number, maxWeight: number) => 20 + 14 * Math.sqrt(Math.max(0, weight) / Math.max(1, maxWeight));

/** Draw order: choosable pins, then inert ones, then the control diamond on top. */
const layer = (p: CanvasPin) => (p.kind === 'control' ? 2 : p.inert ? 1 : 0);

const inArea = (lat: number, lon: number, a: MapArea) =>
  lat >= a.south && lat <= a.north && (a.west <= a.east ? lon >= a.west && lon <= a.east : lon >= a.west || lon <= a.east);

export default function WorldMapCanvas({
  pins, label, selected, onSelect, onPickPoint, point, fit = false, emphasis, highlighted = null,
}: {
  pins: CanvasPin[];
  label: string;
  selected: string[];
  onSelect?: (id: string) => void;
  onPickPoint?: (p: { lat: number; lon: number }) => void;
  point: { lat: number; lon: number } | null;
  fit?: boolean;
  emphasis?: MapArea[];
  highlighted?: string | null;
}) {
  const projection = useMemo(() => flatFrame().projection, []);
  const boxRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const pickRef = useRef(onPickPoint);
  pickRef.current = onPickPoint;
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const measure = () => setScale(pinScale(el.clientWidth || 820));
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const placed = pins
    .map((p) => ({ pin: p, xy: projection([p.lon, p.lat]) }))
    .filter((p): p is { pin: CanvasPin; xy: [number, number] } => !!p.xy && Number.isFinite(p.xy[0]))
    // The crop: a place beyond the frame's latitudes is listed, not drawn.
    .filter(({ pin }) => pin.lat >= MAP_LATITUDES[0] && pin.lat <= MAP_LATITUDES[1])
    // Small pins on top of big ones, so a big region never hides a small one;
    // inert pins (existing clusters on a picker) and the control diamond on top of all.
    .sort((a, b) => layer(a.pin) - layer(b.pin) || b.pin.weight - a.pin.weight);
  const marker = point ? projection([point.lon, point.lat]) : null;
  // A control diamond on another pin's spot steps aside (`CONTROL_NUDGE`).
  const nudge = (pin: CanvasPin, xy: [number, number]): [number, number] => {
    if (pin.dx !== undefined || pin.dy !== undefined) return [pin.dx ?? 0, pin.dy ?? 0];
    if (pin.kind !== 'control') return [0, 0];
    const shared = placed.filter((o) => o.pin.id !== pin.id && o.pin.kind !== 'control'
      && Math.abs(o.xy[0] - xy[0]) < 6 && Math.abs(o.xy[1] - xy[1]) < 6);
    if (!shared.length) return [0, 0];
    // Clear the widest pin it shares with (pins run to 34 px),
    // so the diamond never covers the region's pin or takes its pointer.
    const widest = Math.max(...shared.map((o) => baseOf(o.pin)));
    return [Math.min(CONTROL_NUDGE, -Math.ceil(widest / 2 + baseOf(pin) / 2 + 2)), 0];
  };

  // An inert pin on a choosable one lets the pointer through to it.
  const passes = (pin: CanvasPin, xy: [number, number]) => !!pin.inert && placed.some((o) => !o.pin.inert && o.pin.kind !== 'control'
    && Math.abs(o.xy[0] - xy[0]) < 8 && Math.abs(o.xy[1] - xy[1]) < 8);

  const fitKey = fit ? placed.map(({ xy }) => `${xy[0].toFixed(0)},${xy[1].toFixed(0)}`).join(';') + (marker ? `;${marker.join(',')}` : '') : '';
  const vb: ViewBox = useMemo(() => {
    if (!fit) return [0, 0, W, H];
    const pts = placed.map(({ xy }) => xy as readonly [number, number]);
    if (marker) pts.push(marker as [number, number]);
    return fitBox(pts);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the placed points
  }, [fit, fitKey]);

  // Emphasis splits the precomputed dots into kept and dimmed by reading each
  // dot's place back once; with no emphasis the dots are drawn as generated.
  const emphasisKey = emphasis ? JSON.stringify(emphasis) : '';
  const land = useMemo(() => {
    if (!emphasis || emphasis.length === 0) return { on: LAND_DOTS, dim: '' };
    let on = '';
    let dim = '';
    for (const m of LAND_DOTS.matchAll(/M(\d+) (\d+)h0/g)) {
      const ll = projection.invert?.([Number(m[1]), Number(m[2])]);
      const keep = !!ll && emphasis.some((a) => inArea(ll[1], ll[0], a));
      if (keep) on += m[0]; else dim += m[0];
    }
    return { on, dim };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on the serialised areas
  }, [projection, emphasisKey]);

  // A point on the map, for a new site. A pointer convenience with a keyboard
  // path beside it (the latitude and longitude fields), so it is attached as a
  // listener rather than dressing the SVG up as a control.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !onPickPoint) return undefined;
    const onClick = (e: MouseEvent) => {
      const box = svg.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x = vb[0] + ((e.clientX - box.left) / box.width) * vb[2];
      const y = vb[1] + ((e.clientY - box.top) / box.height) * vb[3];
      const ll = projection.invert?.([x, y]);
      if (!ll || !Number.isFinite(ll[0]) || !Number.isFinite(ll[1])) return;
      if (ll[1] < MAP_LATITUDES[0] || ll[1] > MAP_LATITUDES[1]) return;
      pickRef.current?.({ lat: Math.round(ll[1] * 100) / 100, lon: Math.round(ll[0] * 100) / 100 });
    };
    svg.addEventListener('click', onClick);
    return () => svg.removeEventListener('click', onClick);
  }, [projection, onPickPoint, vb]);

  const maxWeight = Math.max(1, ...pins.map((p) => p.weight));
  /** A pin's size in px at full scale, before the map's pin scale. */
  function baseOf(p: CanvasPin): number {
    const k = p.kind ?? 'cluster';
    return p.size ?? (k === 'region' ? 20 : k === 'control' ? 11 : clusterPinSize(p.weight, maxWeight));
  }
  const px = (x: number) => ((x - vb[0]) / vb[2]) * 100;
  const py = (y: number) => ((y - vb[1]) / vb[3]) * 100;

  return (
    <div
      ref={boxRef}
      className="relative w-full select-none overflow-hidden rounded-lg border border-edge bg-panel"
      style={{ aspectRatio: `${vb[2]} / ${vb[3]}` }}
      data-world-map-canvas
      data-projection={MAP_PROJECTION}
      data-fit={fit || undefined}
    >
      <svg
        ref={svgRef}
        viewBox={vb.join(' ')}
        className={`absolute inset-0 block h-full w-full ${onPickPoint ? 'cursor-crosshair' : ''}`}
        aria-hidden
        focusable="false"
      >
        <g data-land style={{ fill: 'none', strokeWidth: 4.4, strokeLinecap: 'round' }}>
          <path data-land-dots="on" d={land.on} style={{ stroke: 'var(--fill-strong)' }} />
          {land.dim && <path data-land-dots="dim" d={land.dim} style={{ stroke: 'var(--border-subtle)' }} />}
        </g>
        {marker && (
          <g transform={`translate(${marker[0]},${marker[1]})`} data-point>
            <circle r={7} style={{ fill: 'none', stroke: 'var(--accent)', strokeWidth: 2 }} />
            <circle r={2} style={{ fill: 'var(--accent)' }} />
          </g>
        )}
      </svg>
      <ul aria-label={label} className="absolute inset-0 m-0 list-none p-0">
        {placed.map(({ pin, xy }) => {
          const { tone, dashed, state, unavailable, inert } = pin;
          const kind = pin.kind ?? 'cluster';
          const chosen = selected.includes(pin.id);
          const base = baseOf(pin);
          const size = Math.max(kind === 'control' ? 7 : 9, Math.round(base * scale));
          const left = px(xy[0]);
          const top = py(xy[1]);
          const [ndx, ndy] = nudge(pin, xy);
          const ring = kind === 'region'
            ? { background: 'var(--bg-surface)', borderColor: chosen ? 'var(--fg)' : 'var(--fg-muted)', borderWidth: chosen ? 3 : 2 }
            : kind === 'control'
              ? { background: 'var(--fg)', borderColor: 'var(--bg-surface)', borderWidth: 2 }
              : { background: fillOf(tone), color: `var(--tone-${tone}-fg)`, borderColor: chosen ? 'var(--accent)' : `var(--tone-${tone}-fg)`, borderWidth: chosen ? 3 : 2 };
          // The name opens away from the frame's
          // nearest edges, so the frame's `overflow-hidden` never clips it.
          const tipX = left < 30 ? 'left-0' : left > 70 ? 'right-0' : 'left-1/2 -translate-x-1/2';
          const tipY = top > 55 ? 'bottom-full mb-1.5' : 'top-full mt-1.5';
          return (
            <li
              key={pin.id}
              className="absolute"
              data-nudged={ndx || ndy ? `${ndx},${ndy}` : undefined}
              style={{
                left: ndx ? `calc(${left}% + ${Math.round(ndx * scale)}px)` : `${left}%`,
                top: ndy ? `calc(${top}% + ${Math.round(ndy * scale)}px)` : `${top}%`,
                transform: 'translate(-50%, -50%)',
              }}
            >
              <button
                  type="button"
                  aria-label={pin.name}
                  aria-pressed={onSelect && !unavailable && !inert && kind !== 'control' ? chosen : undefined}
                  aria-disabled={unavailable || undefined}
                  disabled={pin.disabled}
                  onClick={() => { if (!unavailable && !inert) onSelect?.(pin.id); }}
                  data-pin={pin.id}
                  data-kind={kind}
                  data-state={state}
                  data-unavailable={unavailable || undefined}
                  data-inert={inert || undefined}
                  data-dashed={dashed || undefined}
                  data-highlighted={highlighted === pin.id || undefined}
                  className={`peer relative flex items-center justify-center border-solid text-xs font-semibold leading-none tabular-nums
                    transition-[box-shadow,opacity] before:absolute before:-inset-2 before:content-[''] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2
                    disabled:opacity-50 ${kind === 'control' ? 'rotate-45 rounded-[3px]' : 'rounded-full'} ${dashed ? 'border-dashed' : ''} ${unavailable ? 'opacity-40 cursor-not-allowed' : ''} ${inert ? 'cursor-default' : ''}`}
                  style={{
                    width: size,
                    height: size,
                    ...ring,
                    pointerEvents: passes(pin, xy) ? 'none' : undefined,
                    boxShadow: highlighted === pin.id ? '0 0 0 5px color-mix(in srgb, var(--fg) 16%, transparent)' : undefined,
                  }}
                >
                  {kind === 'region' && (
                    <i aria-hidden className="block h-1.5 w-1.5 rounded-full" style={{ background: `var(--tone-${tone}-fg)` }} />
                  )}
                  {kind === 'cluster' && pin.badge !== undefined && pin.badge > 1 && scale > 0.7 ? <span aria-hidden>{pin.badge}</span> : null}
                </button>
                <span
                  aria-hidden
                  data-pin-tip
                  className={`pointer-events-none absolute z-10 hidden w-max max-w-[min(15rem,calc(100vw-3rem))] whitespace-normal rounded-md border border-edge bg-panel px-2 py-1 text-xs text-ink shadow-raised peer-hover:block peer-focus-visible:block ${tipX} ${tipY}`}
                >
                  {pin.name}
                </span>
                {chosen && pin.chip && (
                  <span
                    aria-hidden
                    data-pin-chip
                    className={`pointer-events-none absolute top-1/2 hidden -translate-y-1/2 whitespace-nowrap rounded-full border border-edge-strong bg-panel px-2 py-px text-xs font-semibold text-ink md:block ${left > 70 ? 'right-full mr-2' : 'left-full ml-2'}`}
                  >
                    {pin.chip}
                  </span>
                )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
