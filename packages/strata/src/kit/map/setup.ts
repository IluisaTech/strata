/**
 * The three things a `GeoMap` needs from the app, said loudly in development
 * when one is missing. Each was easy to miss while building a real app: the
 * map drew a blank box and nothing said why.
 *
 *  1. `workerUrl`: the engine's worker, served by the app's bundler. Without
 *     it MapLibre looks beside its own module, which a bundler that renames
 *     or pre-bundles the module does not serve, and the map stays blank.
 *  2. `@iluisa/strata/css/geomap.css`, imported once: the map's own sheet
 *     (the frame, the controls, the canvas box). Without it the parts stack
 *     unstyled under a zero-height canvas.
 *  3. `basemap`, given on purpose: `worldBasemap(url)` (the package's world
 *     archive), `{ pmtiles }` of your own, or `"none"` for the layers on a
 *     plain surface. Left out, the map draws no land or sea.
 */

export interface GeoMapSetupFacts {
  /** The app passed `basemap` (`"none"` counts: it is a choice). */
  basemapGiven: boolean;
  workerUrl?: string;
  /** `geomap.css` is applied: `true`, `false`, or `null` when it cannot be told (a document with no layout). */
  cssLoaded: boolean | null;
}

export interface GeoMapSetupProblem { level: 'error' | 'warn'; message: string }

/** The custom property `geomap.css` sets on the map's root; its absence means the sheet is not loaded. */
export const GEOMAP_CSS_PROBE = '--strata-geomap-css';

export function geoMapSetupProblems(f: GeoMapSetupFacts): GeoMapSetupProblem[] {
  const out: GeoMapSetupProblem[] = [];
  if (!f.workerUrl) {
    out.push({
      level: 'error',
      message: 'GeoMap setup: no `workerUrl`, so the map engine looks for its worker beside its own module, which most bundlers do not serve, and the map stays blank. With Vite: `import workerUrl from \'maplibre-gl/dist/maplibre-gl-worker.mjs?url\'` and pass `workerUrl={workerUrl}`.',
    });
  }
  if (f.cssLoaded === false) {
    out.push({
      level: 'error',
      message: 'GeoMap setup: the map\'s stylesheet is not loaded, so its controls and canvas are unstyled. Import it once, beside the map: `import \'@iluisa/strata/css/geomap.css\'`.',
    });
  }
  if (!f.basemapGiven) {
    out.push({
      level: 'warn',
      message: 'GeoMap setup: no `basemap`, so the layers draw on a plain surface with no land or sea. For the world map that ships with the package: `import worldUrl from \'@iluisa/strata/assets/basemap-world.pmtiles?url\'` and pass `basemap={worldBasemap(worldUrl)}`; pass `basemap="none"` to mean a plain surface.',
    });
  }
  return out;
}

/** Whether `geomap.css` applies to `root`; `null` where the document has no layout (a test DOM). */
export function geoMapCssLoaded(root: HTMLElement | null): boolean | null {
  if (!root || typeof getComputedStyle !== 'function' || root.getClientRects().length === 0) return null;
  return getComputedStyle(root).getPropertyValue(GEOMAP_CSS_PROBE).trim() !== '';
}

// Each problem once per page load: a page of maps says it once, not once per map or per render.
const said = new Set<string>();

/** Logs the setup problems in development. */
export function reportGeoMapSetup(f: GeoMapSetupFacts): void {
  if (!import.meta.env?.DEV) return;
  for (const p of geoMapSetupProblems(f)) {
    if (said.has(p.message)) continue;
    said.add(p.message);
    if (p.level === 'error') console.error(p.message); else console.warn(p.message);
  }
}
