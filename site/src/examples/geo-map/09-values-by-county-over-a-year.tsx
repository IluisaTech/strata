import { useEffect, useMemo, useState } from 'react';
import { GeoMap, type GeoMapAreaEntry, type GeoMapLayer, type GeoMapSelection } from '@iluisa/strata/kit/map';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import '@iluisa/strata/css/geomap.css';
import usArchive from './data/us-areas.pmtiles?url';
import usIndexUrl from './data/us-areas.json?url';

// A value per county per month, on the time slider: `value(row, step)` reads
// the step. The classes are made over the whole year, so a shade means the
// same in January and December, and a step changes only each county's class
// (feature-state): the shapes are never sent again. Below zoom 4.5 the map
// shows states; zoom in for counties. Press Play, or use the arrow keys on
// the slider.
interface Row { fips: string; monthly: number[] }
type Index = { counties: [string, string, string, number, number][]; states: [string, string, string, number, number][] };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
/** Synthetic monthly values by FIPS: in a real app, your own table keyed by the same code. */
const monthly = (i: number, base: number) => MONTHS.map((_, m) => Math.max(0, Math.round(base + 18 * Math.sin((m + rnd(i, 2) * 3) / 1.9))));

export default function ValuesByCountyOverAYear() {
  const [index, setIndex] = useState<{ counties: GeoMapAreaEntry[]; states: GeoMapAreaEntry[] } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<GeoMapSelection | null>(null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    fetch(usIndexUrl).then((r) => r.json()).then((ix: Index) => setIndex({
      counties: ix.counties.map(([id, name, st, lon, lat]) => ({ id, name: `${name}, ${st}`, at: [lon, lat], search: st })),
      states: ix.states.map(([id, name, ab, lon, lat]) => ({ id, name, at: [lon, lat], search: ab })),
    }), setError);
  }, []);
  const layers = useMemo<GeoMapLayer[]>(() => {
    if (!index) return [];
    const counties: Row[] = index.counties.map((c, i) => ({ fips: c.id, monthly: monthly(i, 10 + rnd(i, 1) * 70) }));
    const states: Row[] = index.states.map((s, i) => ({ fips: s.id, monthly: monthly(i + 5000, 30 + rnd(i, 3) * 30) }));
    const value = (r: Row, s = 0) => r.monthly[s];
    const archive = (sourceLayer: string, ix: GeoMapAreaEntry[]) => ({ pmtiles: usArchive, sourceLayer, idProperty: 'GEOID', index: ix });
    return [
      { kind: 'areas', id: 'state-values', label: 'Value by state', shapes: archive('states', index.states), data: states, rowId: (r: Row) => r.fips, value, classes: 5, maxZoom: 4.5 },
      { kind: 'areas', id: 'counties', label: 'Value by county', shapes: archive('counties', index.counties), data: counties, rowId: (r: Row) => r.fips, value, classes: 5, minZoom: 4.5 },
      { kind: 'areas', id: 'states', label: 'State lines', shapes: archive('states', index.states) },
    ] as GeoMapLayer[];
  }, [index]);
  return (
    <GeoMap
      title="Values by county over a year"
      workerUrl={workerUrl}
      height="30rem"
      view={{ center: [-96, 38.5], zoom: 3.1 }}
      loading={!index && !error}
      error={error}
      layers={layers}
      selected={selected}
      onSelect={setSelected}
      time={{ steps: MONTHS, value: step, onChange: setStep }}
    />
  );
}
