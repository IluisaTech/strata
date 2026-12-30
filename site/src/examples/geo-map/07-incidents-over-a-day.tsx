import { useMemo } from 'react';
import { GeoMap, worldBasemap, type GeoMapLayer } from '@iluisa/strata/kit/map';
import worldUrl from '@iluisa/strata/assets/basemap-world.pmtiles?url';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import '@iluisa/strata/css/geomap.css';

// A day of incidents as point events: each row has a time, and the time bar
// appears by itself. An incident shows from its moment for the window (here
// three hours), fading as it ages; the histogram on the bar shows when the
// day was busy. Press Play, or Page Up on the bar to move two hours at a time.
interface Incident { id: string; kind: string; at: number; lon: number; lat: number }

const DAY = Date.UTC(2026, 0, 15);
const MIN = 60_000;
const KINDS = ['Power cut', 'Road closed', 'Flood', 'Fire'];
const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
/** Busier in the morning and the evening: in a real app, your incident log. */
const INCIDENTS: Incident[] = Array.from({ length: 72 }, (_, i) => {
  const peak = i % 2 ? 8 : 18;
  const hour = Math.max(0, Math.min(23.9, peak + (rnd(i, 1) + rnd(i, 2) + rnd(i, 3) - 1.5) * 5));
  // One place each on a 9 by 8 grid, so the markers stay apart.
  const cell = (i * 37) % 72;
  const lon = -6 + ((cell % 9) + 0.5 + (rnd(i, 4) - 0.5) * 0.4) * (28 / 9);
  const lat = 41 + (Math.floor(cell / 9) + 0.5 + (rnd(i, 5) - 0.5) * 0.4) * (13 / 8);
  return { id: `i${i}`, kind: KINDS[(i >> 1) % 4], at: DAY + Math.floor(hour * 60) * MIN, lon, lat };
});

export default function IncidentsOverADay() {
  const layers = useMemo<GeoMapLayer[]>(() => [{
    id: 'incidents', kind: 'points', label: 'Incidents', data: INCIDENTS, rowKey: (r: Incident) => r.id,
    name: (r: Incident) => `${r.kind} ${r.id.slice(1)}`, time: (r: Incident) => r.at,
  }] as GeoMapLayer[], []);
  return (
    <GeoMap
      title="Incidents over one day"
      basemap={worldBasemap(worldUrl)}
      workerUrl={workerUrl}
      height="30rem"
      view={{ center: [7, 48], zoom: 3.8 }}
      layers={layers}
      defaultTimeAt={DAY + 9 * 60 * MIN}
      timeWindow={180 * MIN}
      timeZone="UTC"
    />
  );
}
