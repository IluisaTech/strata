import { useMemo, useState } from 'react';
import { Button, Switch } from '@iluisa/strata/kit';
import { GeoMap, inBBox, worldBasemap, type GeoMapLayer, type GeoMapSelection, type GeoSource } from '@iluisa/strata/kit/map';
import worldUrl from '@iluisa/strata/assets/basemap-world.pmtiles?url';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import '@iluisa/strata/css/geomap.css';

// A simulated tracker: 800 aircraft over North America and Europe, reported
// once a second. The map loads only the aircraft in view (as a real feed
// would); Find asks the "server" for the whole fleet, so a callsign over
// Europe is found from a view of the US, and the map flies to it. Choose an
// aircraft for its card (route, altitude, speed, Follow, its trail); Tilt to
// see the altitude (heights are drawn 20 times taller than they are).
interface Flight { id: string; call: string; reg: string; from: string; to: string; lon: number; lat: number; heading: number; speed: number; altitude: number; at: number }
interface Hub { id: string; name: string; lon: number; lat: number }
interface Route { id: string; from: string; to: string; state: string; seats: number }

const HUBS: Hub[] = [
  { id: 'sea', name: 'Seattle', lon: -122.3, lat: 47.45 }, { id: 'sfo', name: 'San Francisco', lon: -122.38, lat: 37.62 },
  { id: 'den', name: 'Denver', lon: -104.67, lat: 39.86 }, { id: 'ord', name: 'Chicago', lon: -87.9, lat: 41.98 },
  { id: 'jfk', name: 'New York', lon: -73.78, lat: 40.64 }, { id: 'atl', name: 'Atlanta', lon: -84.43, lat: 33.64 },
];
const ROUTES: Route[] = [
  { id: 'SEA–JFK', from: 'sea', to: 'jfk', state: 'healthy', seats: 4 }, { id: 'SFO–ORD', from: 'sfo', to: 'ord', state: 'degraded', seats: 2 },
  { id: 'DEN–ATL', from: 'den', to: 'atl', state: 'healthy', seats: 3 }, { id: 'ATL–JFK', from: 'atl', to: 'jfk', state: 'failed', seats: 5 },
];
const WORDS: Record<string, string> = { healthy: 'on time', degraded: 'delayed', failed: 'cancelled', unknown: 'not reporting' };
const US = ['Seattle', 'San Francisco', 'Denver', 'Chicago', 'New York', 'Atlanta', 'Dallas', 'Boston'];
const EU = ['London', 'Paris', 'Frankfurt', 'Madrid', 'Rome', 'Amsterdam', 'Vienna', 'Lisbon'];

const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const START = Date.now();
const FLEET = Array.from({ length: 800 }, (_, i) => {
  const eu = i >= 400;
  const cities = eu ? EU : US;
  const a = Math.floor(rnd(i, 6) * cities.length);
  return {
    id: `f${i}`, call: `${(eu ? ['EW', 'LX', 'AZ'] : ['IL', 'ST', 'OR'])[i % 3]}${100 + (i % 400)}`, reg: `${eu ? 'D-A' : 'N'}${7000 + i}${eu ? '' : 'Q'}`,
    from: cities[a], to: cities[(a + 1 + Math.floor(rnd(i, 7) * (cities.length - 1))) % cities.length],
    lon: eu ? -10 + rnd(i, 1) * 38 : -125 + rnd(i, 1) * 55, lat: eu ? 36 + rnd(i, 2) * 22 : 27 + rnd(i, 2) * 21,
    heading: Math.round(rnd(i, 3) * 359), speed: 180 + Math.round(rnd(i, 4) * 80), altitude: 3000 + Math.round(rnd(i, 5) * 8000),
  };
});
/** Where each aircraft is now: in a real app, your feed. */
function report(): Flight[] {
  const now = Date.now();
  return FLEET.map((f) => {
    const deg = (f.speed * (now - START)) / 1000 / 111_320; const r = (f.heading * Math.PI) / 180;
    const lat = f.lat + deg * Math.cos(r);
    return { ...f, lat, lon: f.lon + (deg * Math.sin(r)) / Math.cos((lat * Math.PI) / 180), at: now };
  });
}
/** The "server's" search over the whole fleet: a callsign or registration, answered after 300 ms. */
function searchFleet(q: string, signal: AbortSignal) {
  return new Promise<Flight[]>((resolve, reject) => {
    const t = setTimeout(() => {
      const w = q.toLowerCase();
      resolve(report().filter((f) => f.call.toLowerCase().includes(w) || f.reg.toLowerCase().includes(w)).slice(0, 20));
    }, 300);
    signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); });
  });
}

export default function LiveFlights() {
  const [selected, setSelected] = useState<GeoMapSelection | null>(null);
  const [followId, setFollowId] = useState<string | null>(null);
  const [trail, setTrail] = useState(true);
  const source = useMemo<GeoSource<Flight>>(() => ({
    // Only what is in view, as a feed's bounding-box query would answer.
    load: ({ bbox }) => report().filter((f) => inBBox([f.lon, f.lat], bbox)),
    refreshMs: 1000,
    search: async (q, { signal }) => (await searchFleet(q, signal)).map((f) => ({ key: f.id, label: f.call, detail: `${f.from} to ${f.to}`, position: [f.lon, f.lat] })),
    locate: (key) => { const f = report().find((x) => x.id === key); return f ? [f.lon, f.lat] : null; },
  }), []);
  const layers = useMemo<GeoMapLayer[]>(() => [
    { id: 'hubs', kind: 'points', label: 'Airports', data: HUBS, name: (h: Hub) => h.name },
    {
      id: 'routes', kind: 'links', label: 'Routes', of: 'hubs', data: ROUTES, height: 400_000,
      name: (r: Route) => `${r.id}: ${WORDS[r.state]}`, state: (r: Route) => r.state, weight: (r: Route) => r.seats,
    },
    {
      id: 'flights', kind: 'points', label: 'Flights', source, rowKey: (f: Flight) => f.id, name: (f: Flight) => f.call,
      search: (f: Flight) => f.reg,
      motion: { heading: (f: Flight) => f.heading, speed: (f: Flight) => f.speed, at: (f: Flight) => f.at },
      altitude: (f: Flight) => f.altitude, altitudeScale: 20, ...(trail ? { trail: { last: 8 } } : {}),
      color: { value: (f: Flight) => f.altitude, label: 'Altitude', format: (n: number) => `${(n / 1000).toFixed(1)} km` },
    },
  ] as GeoMapLayer[], [source, trail]);
  return (
    <GeoMap
      title="Flights (heights ×20)"
      basemap={worldBasemap(worldUrl)}
      workerUrl={workerUrl}
      height="30rem"
      view={{ center: [-98, 39], zoom: 3.2 }}
      view3d
      layers={layers}
      selected={selected}
      onSelect={setSelected}
      followId={followId}
      onFollowChange={setFollowId}
      renderSelected={(f, { follow, isFollowing }) => {
        if (f.layer !== 'flights') {
          // Airports and routes: their name and values, as the kit's card has them.
          return (
            <>
              <p data-geomap-card="title">{f.name}</p>
              <p data-geomap-card="layer">{f.layerLabel}</p>
              {f.facts.length > 0 && <ul data-geomap-card="facts">{f.facts.map((x) => <li key={x}>{x}</li>)}</ul>}
            </>
          );
        }
        const fl = f.row as Flight;
        return (
          <>
            <p data-geomap-card="title">{fl.call}</p>
            <p data-geomap-card="layer">{`${fl.from} to ${fl.to} · ${fl.reg}`}</p>
            <ul data-geomap-card="facts">
              <li>{`Altitude ${(fl.altitude / 1000).toFixed(1)} km`}</li>
              <li>{`Speed ${Math.round(fl.speed * 3.6)} km/h`}</li>
              <li>{`Heading ${fl.heading}°`}</li>
            </ul>
            <div data-geomap-card="actions">
              {follow && <Button size="sm" variant="secondary" aria-pressed={isFollowing} onClick={follow}>{isFollowing ? 'Stop following' : 'Follow'}</Button>}
              <Switch label="Trail" checked={trail} onChange={setTrail} />
            </div>
          </>
        );
      }}
    />
  );
}
