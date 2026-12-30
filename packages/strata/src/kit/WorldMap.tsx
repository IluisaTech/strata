/**
 * `WorldMap`: places on a world map, as buttons, with a list
 * beside it that says the same thing.
 *
 * Generic on purpose: a fleet page puts regions on it (sized by services,
 * toned by health), a launch form picks one region, a placement editor picks
 * several, and a location field picks a point for a new site. What a page
 * means by a place lives in the page, not here.
 *
 * Rules it keeps:
 *  - **Offline.** The land is precomputed dot data in the canvas chunk (made
 *    by `worldMap/gen-dots.mjs`), bundled; there is no tile server and no
 *    runtime fetch (CSP and sovereignty).
 *  - **Lazy.** This file is light and safe in the kit barrel; `d3-geo` and the
 *    dots are in `WorldMapCanvas`, a chunk of its own that loads only when a
 *    map is drawn, so the first paint does not grow.
 *  - **Every pin is a button with a name** ("South Carolina: 1 cluster, 17
 *    services"), reachable by Tab, and the **List** view lists the same
 *    buttons for anyone who would rather not read a map.
 *  - **Flat, dotted**: a dot matrix in the Equal Earth projection, cropped to latitudes
 *    −56°…80°, land as precomputed dots in a plain bordered frame, no globe
 *    outline. A place outside the crop is listed under the map, never dropped.
 *  - **Fit and emphasis.** `fit` narrows the frame to the places shown ("Fitted
 *    to the places shown"); `emphasis` keeps some land at full weight and dims
 *    the rest (a Keep-in rule); `highlighted` rings one pin (a hovered row).
 *  - **Unavailable places** (`unavailable`) are dimmed and cannot be chosen,
 *    but stay focusable, so the reason in their name is read on focus and
 *    shown on hover.
 *  - **Colour never carries meaning alone.** A pin's tone comes from a kit
 *    state and its name says the state in words. A place nobody hears from
 *    (`DASHED_STATES`: not reporting, disconnected) also draws a dashed edge;
 *    a legend swatch for those
 *    states is dashed too, so the key and the pin never disagree.
 *  - **Filled.** A cluster pin is a disc tinted with its tone (`pinFill`), so
 *    in light mode it never reads as an empty ring; its legend swatch uses the
 *    same fill.
 */
import { lazy, Suspense, useState, type CSSProperties, type ReactNode } from 'react';
import { SegmentedControl } from './SegmentedControl';
import { StatusTag } from './StatusTag';
import { STATUS, type StatusState } from './status';
import type { CanvasPin, MapArea } from './WorldMapCanvas';

export type { MapArea };

export interface WorldMapPin {
  id: string;
  /** The short label (a region or site name). */
  label: string;
  /** The accessible name: the label plus the facts ("South Carolina: 1 cluster, 17 services"). */
  name: string;
  /** `null` when the place has no coordinates: it is listed, not drawn. */
  lat: number | null;
  lon: number | null;
  /** Relative size (services, say). Pins are scaled by its square root. */
  weight?: number;
  /** Tone, from a kit state. Defaults to `none`. */
  state?: StatusState;
  /** Words for the state in the list (`Healthy`, `2 not reporting`). */
  stateLabel?: string;
  /** A small number drawn on the pin (a cluster count). */
  badge?: number;
  /**
   * How the pin is drawn: `cluster` (the default: filled with the state's tone,
   * sized by `weight`, badge inside), `region` (a ring with a toned centre, all
   * one size: a place you can choose) or `control` (a small diamond: the control
   * plane, never choosable).
   */
  kind?: 'cluster' | 'region' | 'control';
  /** A short label drawn beside the pin while it is chosen (wide screens only; the name says it for everyone). */
  chip?: string;
  /**
   * Nudge the pin by px at full pin scale. A
   * `control` diamond that shares a place with another pin steps 15 px left
   * on its own; pass this only to place it differently.
   */
  offset?: { dx?: number; dy?: number };
  /**
   * The pin's diameter in px at full
   * pin scale, instead of the size from `weight`.
   */
  size?: number;
  /**
   * Named on hover and focus, never chosen — for example, existing clusters
   * drawn on a region picker. Drawn above the choosable pins; where
   * it sits on one, the pointer passes through to it.
   */
  inert?: boolean;
  /** One more line in the list view. */
  detail?: ReactNode;
  disabled?: boolean;
  /** Dimmed and not choosable; say why in `name` (and `detail` for the list). */
  unavailable?: boolean;
}

/**
 * The latitudes the flat map draws (kept in step with `WorldMapCanvas`'s
 * `MAP_LATITUDES` in `worldMapFrame.ts`; a test pins the two together — this file must not import
 * the canvas chunk).
 */
const DRAWN_LATITUDES: readonly [number, number] = [-56, 80];

const drawable = (p: WorldMapPin) =>
  p.lat !== null && p.lon !== null && p.lat >= DRAWN_LATITUDES[0] && p.lat <= DRAWN_LATITUDES[1];

export interface WorldMapProps {
  pins: WorldMapPin[];
  /** What the map shows, for assistive technology ("Regions with clusters"). */
  label: string;
  /** Pin ids drawn as chosen (`aria-pressed`). */
  selected?: string[];
  /** Choosing a pin. Without it pins still have names but act as plain buttons that do nothing. */
  onSelect?: (id: string) => void;
  /** A point chosen on the map's land or sea (creating a site). Pointer only; give a keyboard path beside it. */
  onPickPoint?: (point: { lat: number; lon: number }) => void;
  /** A picked point to mark. */
  point?: { lat: number; lon: number } | null;
  defaultView?: 'map' | 'list';
  /** Off when the page already lists the same places next to the map. */
  viewSwitch?: boolean;
  /** Nothing to show yet. */
  emptyMessage?: string;
  /** Frame only the places shown (and the picked point), not the whole world. */
  fit?: boolean;
  /** Land inside these boxes stays at full weight; the rest is dimmed (a Keep-in rule). */
  emphasis?: MapArea[];
  /** A pin to ring, e.g. the one whose row the pointer is on. */
  highlighted?: string | null;
  /**
   * The keys under the map, each a swatch drawn like its pins, a word and a
   * count. Shown with the map, not the list (the list says it in words).
   */
  legend?: MapLegendItem[];
  /** A quiet note at the legend's end: "Size follows vCPU", "Fitted to the places shown". */
  legendNote?: ReactNode;
  className?: string;
}

/** One key of a map legend. */
export interface MapLegendItem {
  key: string;
  label: string;
  /** Drawn after the word ("Healthy 3"). */
  count?: number;
  /**
   * The swatch, drawn as the pins are: `cluster` a tinted disc with a toned
   * edge (dashed for a state that needs a person); `solid` a disc in the
   * state's colour; `region` a ring (a place you can choose); `control` the
   * ink diamond; `area` a square in the edge colour (land outside a rule).
   */
  swatch?: 'cluster' | 'solid' | 'region' | 'control' | 'area';
  /** The state whose tone the swatch takes (`cluster`, `solid`). */
  state?: StatusState;
}

const SWATCH = 'inline-block h-2.5 w-2.5 shrink-0 border border-solid';

/** The keys under a map: a swatch drawn like the pins, the word, the count. */
export function MapLegend({
  items, note, label = 'Map key', className = '',
}: { items: MapLegendItem[]; note?: ReactNode; label?: string; className?: string }) {
  return (
    <ul aria-label={label} data-map-legend className={`m-0 mt-2.5 flex list-none flex-wrap items-center gap-x-3.5 gap-y-1.5 p-0 text-xs text-ink-muted ${className}`}>
      {items.map((it) => {
        const tone = STATUS[it.state ?? 'none']?.tone ?? 'neutral';
        const swatch = it.swatch ?? 'cluster';
        const style: CSSProperties = swatch === 'cluster'
          ? { background: pinFill(tone), borderColor: `var(--tone-${tone}-fg)`, borderStyle: DASHED_STATES.has(it.state ?? 'none') ? 'dashed' : 'solid' }
          : swatch === 'solid'
            ? { background: `var(--tone-${tone}-fg)`, borderColor: `var(--tone-${tone}-fg)` }
            : swatch === 'region'
              ? { background: 'var(--bg-surface)', borderColor: 'var(--fg-muted)', borderWidth: 2 }
              : swatch === 'control'
                ? { background: 'var(--fg)', borderColor: 'var(--fg)' }
                : { background: 'var(--fill-strong)', borderColor: 'var(--fill-strong)' };
        return (
          <li key={it.key} data-legend-key={it.key} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden
              data-swatch={swatch}
              className={`${SWATCH} ${swatch === 'control' ? 'rotate-45 rounded-sm' : swatch === 'area' ? 'rounded-sm' : 'rounded-full'}`}
              style={style}
            />
            <span>
              {it.label}
              {it.count !== undefined && <>{' '}<span className="tabular-nums font-medium text-ink">{it.count}</span></>}
            </span>
          </li>
        );
      })}
      {note && <li className="text-ink-faint" data-legend-note>{note}</li>}
    </ul>
  );
}

const Canvas = lazy(() => import('./WorldMapCanvas'));

/**
 * Places nobody hears from: drawn with a dashed edge as well as a tone. Every other state
 * is a solid edge, and its words are in the pin's name.
 */
export const DASHED_STATES: ReadonlySet<StatusState> = new Set<StatusState>(['not-reporting', 'disconnected']);

/**
 * A cluster pin's fill: its tone's tint with a little of the tone mixed in,
 * so a light-mode disc reads as filled, not as an empty ring. Shared with the
 * legend swatch (`WorldMapCanvas` keeps its own copy: it imports nothing from
 * the kit).
 */
export function pinFill(tone: string): string {
  return `color-mix(in srgb, var(--tone-${tone}-fg) 16%, var(--tone-${tone}-bg))`;
}

export function WorldMap({
  pins, label, selected = [], onSelect, onPickPoint, point = null, defaultView = 'map', viewSwitch = true, emptyMessage, className = '',
  fit = false, emphasis, highlighted = null, legend, legendNote,
}: WorldMapProps) {
  const [view, setView] = useState<'map' | 'list'>(defaultView);
  const placed: CanvasPin[] = pins.filter(drawable).map((p) => {
    const state = p.state ?? 'none';
    return {
      id: p.id, name: p.name, lat: p.lat as number, lon: p.lon as number, weight: p.weight ?? 0,
      tone: STATUS[state]?.tone ?? 'neutral', dashed: DASHED_STATES.has(state), badge: p.badge, disabled: p.disabled, unavailable: p.unavailable, state,
      kind: p.kind, chip: p.chip, dx: p.offset?.dx, dy: p.offset?.dy, size: p.size, inert: p.inert,
    };
  });
  const unplaced = pins.filter((p) => !drawable(p));
  return (
    <section aria-label={label} className={`min-w-0 ${className}`} data-world-map>
      {viewSwitch && (
        <div className="mb-2 flex items-center justify-end">
          <SegmentedControl
            label={`${label}: view as`}
            value={view}
            onChange={setView}
            segments={[{ value: 'map', label: 'Map' }, { value: 'list', label: 'List' }]}
          />
        </div>
      )}
      {pins.length === 0 && !onPickPoint ? (
        <p className="py-3 text-sm text-ink-muted">{emptyMessage ?? 'Nothing to show on the map yet.'}</p>
      ) : view === 'map' ? (
        <>
          <Suspense fallback={<div className="w-full rounded-lg border border-edge bg-panel" style={{ aspectRatio: '960 / 412' }} aria-busy="true" />}>
            <Canvas
              pins={placed}
              label={label}
              selected={selected}
              onSelect={onSelect}
              onPickPoint={onPickPoint}
              point={point}
              fit={fit}
              emphasis={emphasis}
              highlighted={highlighted}
            />
          </Suspense>
          {(legend?.length || legendNote) && <MapLegend items={legend ?? []} note={legendNote} label={`${label}: key`} />}
          {unplaced.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span>Not on the map:</span>
              {unplaced.map((p) => (
                <PinButton key={p.id} pin={p} selected={selected.includes(p.id)} onSelect={onSelect} compact />
              ))}
            </div>
          )}
        </>
      ) : (
        <PinList pins={pins} selected={selected} onSelect={onSelect} />
      )}
    </section>
  );
}

/** The list alternative: the same pins, the same names, as a list of buttons. */
export function PinList({
  pins, selected, onSelect,
}: { pins: WorldMapPin[]; selected: string[]; onSelect?: (id: string) => void }) {
  return (
    <ul className="divide-y divide-edge" data-world-map-list>
      {pins.map((p) => (
        <li key={p.id} className="py-1">
          <PinButton pin={p} selected={selected.includes(p.id)} onSelect={onSelect} />
        </li>
      ))}
    </ul>
  );
}

function PinButton({
  pin, selected, onSelect, compact = false,
}: { pin: WorldMapPin; selected: boolean; onSelect?: (id: string) => void; compact?: boolean }) {
  const state = pin.state ?? 'none';
  return (
    <button
      type="button"
      aria-label={pin.name}
      aria-pressed={onSelect && !pin.unavailable ? selected : undefined}
      aria-disabled={pin.unavailable || undefined}
      disabled={pin.disabled}
      onClick={() => { if (!pin.unavailable) onSelect?.(pin.id); }}
      data-unavailable={pin.unavailable || undefined}
      className={`flex w-full min-w-0 items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition-colors
        hover:bg-sunken focus:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50
        ${pin.unavailable ? 'opacity-50 cursor-not-allowed' : ''}
        ${selected ? 'bg-accent-weak' : ''} ${compact ? 'w-auto border border-edge' : ''}`}
    >
      <span className="min-w-0">
        <span className="block truncate text-sm text-ink">{pin.label}</span>
        {!compact && pin.detail && <span className="block truncate text-xs text-ink-muted">{pin.detail}</span>}
      </span>
      {!compact && pin.state && <StatusTag state={state} label={pin.stateLabel} />}
    </button>
  );
}
