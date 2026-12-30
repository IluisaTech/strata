import { useMemo, useState } from 'react';
import { GeoMap, worldBasemap, type GeoMapLayer, type GeoMapSelection, type GeoMapTrackSample } from '@iluisa/strata/kit/map';
import worldUrl from '@iluisa/strata/assets/basemap-world.pmtiles?url';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import '@iluisa/strata/css/geomap.css';

// Where was BAW12 at 14:32? A day's recorded tracks: each flight is its
// samples (time, position, altitude), and the time bar along the bottom
// appears by itself. It opens at 14:32 with BAW12 chosen: between its 14:30
// and 15:00 samples its card says "Estimated at 14:32:00 UTC" with its
// position, altitude and heading. Drag the bar, use the arrow keys on it, or
// press Play. EW204 has 25 minutes with no samples: there it is dimmed and its
// card says "Position uncertain". In an app, bind the moment to the address
// with useUrlState (see the GeoMap docs), so a link opens at the same moment.
interface Flight { id: string; call: string; samples: GeoMapTrackSample[] }

const DAY = Date.UTC(2026, 0, 15);
const H = 3_600_000;
const MIN = 60_000;
const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

/** A minute-by-minute track across Europe: in a real app, your recorder's samples. */
function recorded(i: number): Flight {
  // Spread over a 6 by 5 grid of Europe, so the markers stay apart.
  const r = (k: number) => rnd(i + 58, k);
  const cell = (i * 7) % 30;
  const lon0 = -12 + ((cell % 6) + 0.5 + (r(1) - 0.5) * 0.4) * (44 / 6);
  const lat0 = 37 + (Math.floor(cell / 6) + 0.5 + (r(2) - 0.5) * 0.4) * (23 / 5);
  const hd = r(3) * 2 * Math.PI;
  const start = DAY + 13 * H + Math.floor(r(4) * 180) * MIN;
  const samples: GeoMapTrackSample[] = [];
  for (let k = 0; k < 90; k++) {
    if (i === 4 && k >= 30 && k < 55) continue; // a stretch with no reports
    const turn = Math.sin(k / 15 + i) * 0.3; const d = k * 0.05;
    const lat = lat0 + d * Math.cos(hd + turn);
    samples.push({ t: start + k * MIN, lat, lng: lon0 + (d * Math.sin(hd + turn)) / Math.cos((lat0 * Math.PI) / 180), alt: Math.min(11_000, 600 + k * 300) });
  }
  return { id: `f${i}`, call: `${['EW', 'LX', 'ST', 'AZ'][i % 4]}${200 + i}`, samples };
}
const FLIGHTS: Flight[] = [
  ...Array.from({ length: 30 }, (_, i) => recorded(i)),
  // London to New York, a sample every 30 minutes: between them it follows the great circle.
  { id: 'baw12', call: 'BAW12', samples: [
    { t: DAY + 13 * H, lng: -0.45, lat: 51.47, alt: 0 }, { t: DAY + 13.5 * H, lng: -9.5, lat: 53.6, alt: 11_000 },
    { t: DAY + 14 * H, lng: -20, lat: 55, alt: 11_000 }, { t: DAY + 14.5 * H, lng: -32, lat: 55.2, alt: 11_000 },
    { t: DAY + 15 * H, lng: -44, lat: 53.5, alt: 11_000 }, { t: DAY + 15.5 * H, lng: -55, lat: 49.5, alt: 11_000 },
    { t: DAY + 16 * H, lng: -64, lat: 45, alt: 11_000 }, { t: DAY + 16.5 * H, lng: -73.78, lat: 40.64, alt: 0 },
  ] },
];

export default function RecordedFlights() {
  const [selected, setSelected] = useState<GeoMapSelection | null>({ layer: 'flights', key: 'baw12' });
  const [at, setAt] = useState<number | null>(DAY + 14 * H + 32 * MIN);
  const layers = useMemo<GeoMapLayer[]>(() => [{
    id: 'flights', kind: 'points', label: 'Flights', data: FLIGHTS, rowKey: (f: Flight) => f.id, name: (f: Flight) => f.call,
    track: (f: Flight) => f.samples,
  }] as GeoMapLayer[], []);
  return (
    <GeoMap
      title="Recorded flights"
      basemap={worldBasemap(worldUrl)}
      workerUrl={workerUrl}
      height="30rem"
      view={{ center: [-10, 48], zoom: 2.6 }}
      layers={layers}
      selected={selected}
      onSelect={setSelected}
      timeAt={at}
      onTimeAtChange={setAt}
      timeZone="UTC"
    />
  );
}
