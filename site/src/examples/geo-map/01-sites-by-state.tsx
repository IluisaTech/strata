import { GeoMap, worldBasemap, type GeoMapPoint } from '@iluisa/strata/kit/map';
import worldUrl from '@iluisa/strata/assets/basemap-world.pmtiles?url';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import '@iluisa/strata/css/geomap.css';

const SITES: GeoMapPoint[] = [
  { id: 's1', name: 'Lisbon', lat: 38.72, lon: -9.14, state: 'healthy' },
  { id: 's2', name: 'Madrid', lat: 40.42, lon: -3.7, state: 'healthy' },
  { id: 's3', name: 'Paris', lat: 48.86, lon: 2.35, state: 'degraded' },
  { id: 's4', name: 'Frankfurt', lat: 50.11, lon: 8.68, state: 'healthy' },
  { id: 's5', name: 'Warsaw', lat: 52.23, lon: 21.01, state: 'failed' },
  { id: 's6', name: 'Edge box 7', lat: null, lon: null, state: 'unknown' },
];
const WORDS: Record<string, string> = { healthy: 'healthy', degraded: 'degraded', failed: 'down', unknown: 'not reporting' };

export default function SitesByState() {
  return (
    <GeoMap
      title="Sites"
      basemap={worldBasemap(worldUrl)}
      workerUrl={workerUrl}
      height="20rem"
      // Five places: a title and a map. No search box (the names are on the map); the key holds the one with no location.
      search={false}
      layers={[
        {
          id: 'sites',
          kind: 'points',
          label: 'Sites',
          data: SITES,
          name: (s) => `${s.name}: ${WORDS[s.state ?? 'unknown']}`,
          state: (s) => s.state,
        },
      ]}
    />
  );
}
