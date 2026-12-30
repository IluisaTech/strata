/**
 * The map's right-click menu, as rows (the kit `ContextMenu` draws them). A
 * right-click, a long press, or Shift+F10 / the context-menu key on the map
 * opens it: first what is under the pointer (each opens its card; a moving one
 * can be followed), then the app's own rows (`contextActions`), then the map's:
 * Centre here, Zoom in here, Zoom out, Copy coordinates, Layers ›, Reset view.
 * Its heading is the point's coordinates (Google Maps' "What's here?").
 */
import type { MenuEntry } from '../Menu';
import type { LonLat } from './model';

/** A feature under the pointer, as the menu lists it. */
export interface MapMenuFeature {
  layer: string;
  key: string;
  name: string;
  layerLabel: string;
  /** A moving point that can be followed. */
  moving?: boolean;
}

/** The most features the menu lists before "Zoom in here" stands for the rest. */
export const MENU_FEATURES_MAX = 8;

/** A longitude back into -180..180 (a flat map's copies of the world unproject past it). */
export const wrapLon = (lon: number): number => ((((lon + 180) % 360) + 360) % 360) - 180;

/** One coordinate as people read it: three decimals (about 100 m) and its hemisphere ("32.828° W"). */
const half = (v: number, pos: string, neg: string) => { const r = Number(v.toFixed(3)); return `${Math.abs(r).toFixed(3)}° ${r < 0 ? neg : pos}`; };

/** A position as the card and the menu show it: "55.124° N, 32.828° W" (Copy coordinates still copies `coordsText`). */
export const positionText = ([lon, lat]: LonLat): string => `${half(lat, 'N', 'S')}, ${half(wrapLon(lon), 'E', 'W')}`;

/** "lat, lng" to 5 decimals (about a metre), the order every maps app pastes and reads. */
export const coordsText = ([lon, lat]: LonLat): string => `${lat.toFixed(5)}, ${wrapLon(lon).toFixed(5)}`;

export interface MapMenuInput {
  lngLat: LonLat;
  found: readonly MapMenuFeature[];
  /** The app's rows for this point, drawn as their own group above the map's. */
  app: readonly MenuEntry[];
  /** Each switchable layer (two or more make a Layers submenu). */
  layers: readonly { id: string; label: string; shown: boolean }[];
  choose?: (f: MapMenuFeature) => void;
  follow?: (f: MapMenuFeature) => void;
  centre: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  copy: () => void;
  showLayer?: (id: string, shown: boolean) => void;
  reset: () => void;
}

export function mapMenuItems(m: MapMenuInput): MenuEntry[] {
  const groups: MenuEntry[][] = [];
  if (m.choose && m.found.length) {
    const choose = m.choose;
    const listed = m.found.slice(0, MENU_FEATURES_MAX);
    const one = m.found.length === 1;
    const rows: MenuEntry[] = listed.flatMap((f): MenuEntry[] => {
      const canFollow = !!m.follow && !!f.moving;
      // One feature: its row and a Follow row beside it. Several: a moving one's row opens Details and Follow.
      if (canFollow && !one) {
        return [{ label: f.name, onSelect: () => choose(f), items: [{ label: 'Details', onSelect: () => choose(f) }, { label: 'Follow', onSelect: () => m.follow!(f) }] }];
      }
      return [{ label: f.name, onSelect: () => choose(f) }, ...(canFollow ? [{ label: `Follow ${f.name}`, onSelect: () => m.follow!(f) }] : [])];
    });
    if (m.found.length > listed.length) rows.push({ label: `Zoom in here (${m.found.length - listed.length} more)`, onSelect: m.zoomIn });
    groups.push(rows);
  }
  if (m.app.length) groups.push([...m.app]);
  const map: MenuEntry[] = [
    { label: 'Centre here', onSelect: m.centre },
    { label: 'Zoom in here', onSelect: m.zoomIn },
    { label: 'Zoom out', onSelect: m.zoomOut },
    { label: 'Copy coordinates', onSelect: m.copy },
  ];
  if (m.showLayer && m.layers.length > 1) {
    const show = m.showLayer;
    map.push({ label: 'Layers', onSelect: () => {}, items: m.layers.map((l) => ({ label: l.label, checked: l.shown, onSelect: () => show(l.id, !l.shown) })) });
  }
  map.push({ label: 'Reset view', onSelect: m.reset });
  groups.push(map);
  return groups.flatMap((g, i) => (i ? ['separator' as const, ...g] : g));
}

/** The menu's heading: what is here, and where. */
export const mapMenuHeading = (lngLat: LonLat, found: number): string => `${found ? `${found} here · ` : ''}${positionText(lngLat)}`;
