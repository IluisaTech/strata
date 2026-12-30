import { useMemo, useRef, useState } from 'react';
import { GeoMap, worldBasemap, type GeoMapPoint, type GeoSource } from '@iluisa/strata/kit/map';
import worldUrl from '@iluisa/strata/assets/basemap-world.pmtiles?url';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Switch } from '@iluisa/strata/kit';
import '@iluisa/strata/css/geomap.css';

// Loading for the view: the map asks for what it shows (a bounding box), a
// newer view cancels an older request, and the map says when it is slow,
// when it failed (Retry keeps the last rows), and when to zoom in.
const PLACES: GeoMapPoint[] = Array.from({ length: 2000 }, (_, i) => {
  const r = (k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  return { id: `p${i}`, name: `Sensor ${i + 1}`, lon: -10 + r(1) * 40, lat: 36 + r(2) * 22, state: r(3) > 0.9 ? 'failed' : 'healthy' };
});

/** A stand-in for your API: `GET /sensors?bbox=w,s,e,n`, slow, and down when asked. */
function fakeApi(down: () => boolean) {
  return ({ bbox: [w, s, e, n], signal }: { bbox: [number, number, number, number]; signal: AbortSignal }) =>
    new Promise<GeoMapPoint[]>((ok, fail) => {
      const t = setTimeout(() => {
        if (down()) fail(new Error('503'));
        else ok(PLACES.filter((p) => p.lon! >= w && p.lon! <= e && p.lat! >= s && p.lat! <= n));
      }, 600);
      signal.addEventListener('abort', () => { clearTimeout(t); fail(signal.reason); });
    });
}

export default function LoadingForTheView() {
  const [down, setDown] = useState(false);
  const downRef = useRef(false);
  downRef.current = down;
  const source = useMemo<GeoSource<GeoMapPoint>>(() => ({ load: fakeApi(() => downRef.current) }), [downRef]);
  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <Switch label="Make the API fail" checked={down} onChange={setDown} />
      <GeoMap
        title="Sensors"
        basemap={worldBasemap(worldUrl)}
        workerUrl={workerUrl}
        height="24rem"
        view={{ center: [5, 47], zoom: 3 }}
        layers={[{
          id: 'sensors', kind: 'points', label: 'Sensors', source, minZoom: 4,
          name: (p) => `${p.name}: ${p.state === 'failed' ? 'down' : 'reporting'}`, state: (p) => p.state,
        }]}
      />
    </div>
  );
}
