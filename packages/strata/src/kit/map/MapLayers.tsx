/**
 * The map's layers panel, at the bottom left of the frame: one panel that is
 * both the key and the switch for each layer (Google Maps' and Felt's layer
 * panels). With two or more layers each is a row with a checkbox (shown or
 * hidden), its name and its count in view, and its key under it while shown;
 * with one layer it is the key alone ("Key"). It folds to its button; the
 * frame decides when (small maps start folded).
 */
import type { ReactNode } from 'react';
import { MapKey, type LegendLayer } from './Legend';
import type { CanvasLayer } from './model';
import type { MapTokens } from './style';

export interface MapLayerRow {
  id: string;
  label: string;
  shown: boolean;
}

export interface MapLayersProps {
  /** The map's name ("Flights"): the panel is "<name>: layers" (or ": key"). */
  label: string;
  /** Every layer that can be switched, in the map's order. */
  rows: readonly MapLayerRow[];
  /** Each shown layer's count in view (missing: not counted yet). */
  counts: Readonly<Record<string, number>>;
  keyLayers: LegendLayer[];
  tokens: MapTokens | null;
  /** The layers drawn now (a hidden layer is not among them). */
  canvasLayers: CanvasLayer[];
  /** More under the key (the rows with no location). */
  foot?: ReactNode;
  open: boolean;
  onOpen: (open: boolean) => void;
  /** Show or hide a layer. Without it (or with one layer) there are no checkboxes. */
  onShow?: (id: string, shown: boolean) => void;
  bodyId: string;
}

/** Whether the panel switches layers (two or more, and someone to tell), or is a key only. */
export const switchesLayers = (rows: readonly MapLayerRow[], onShow?: unknown): boolean => rows.length > 1 && !!onShow;

export function MapLayers({ label, rows, counts, keyLayers, tokens, canvasLayers, foot, open, onOpen, onShow, bodyId }: MapLayersProps) {
  const switches = switchesLayers(rows, onShow);
  const name = switches ? 'Layers' : 'Key';
  return (
    <section data-geomap-part="key" aria-label={`${label}: ${name.toLowerCase()}`} data-geomap-key-open={open ? '' : undefined} data-geomap-layers={switches ? '' : undefined}>
      <button type="button" data-geomap-part="key-toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => onOpen(!open)}>
        <span>{name}</span>
        <svg aria-hidden="true" focusable="false" width="12" height="12" viewBox="0 0 16 16"><path d={open ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4'} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <div id={bodyId} data-geomap-part="key-body" hidden={!open}>
        {switches ? (
          <ul data-geomap-part="layer-list" aria-label={`${label}: layers`}>
            {rows.map((r) => (
              <li key={r.id} data-geomap-layer={r.id} data-geomap-layer-hidden={r.shown ? undefined : ''}>
                <label data-geomap-part="layer-row">
                  <input type="checkbox" checked={r.shown} onChange={(e) => onShow!(r.id, e.currentTarget.checked)} />
                  <span data-geomap-part="layer-name">{r.label}</span>
                  {r.shown && counts[r.id] !== undefined && <span data-geomap-part="count">{counts[r.id].toLocaleString('en-US')}</span>}
                </label>
                {r.shown && tokens && <MapKey layers={keyLayers.filter((k) => k.id === r.id)} tokens={tokens} canvasLayers={canvasLayers} inLayer />}
              </li>
            ))}
          </ul>
        ) : tokens && <MapKey layers={keyLayers} tokens={tokens} canvasLayers={canvasLayers} />}
        {foot}
      </div>
    </section>
  );
}
