import { useEffect, useMemo, useState } from 'react';
import { GeoMap, type GeoMapAreaEntry, type GeoMapLayer, type GeoMapSelection } from '@iluisa/strata/kit/map';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import '@iluisa/strata/css/geomap.css';
import usArchive from './data/us-areas.pmtiles?url';
import usIndexUrl from './data/us-areas.json?url';

// Areas joined to your rows by id: the 3,222 US counties (Census 2024,
// 1:20m, public domain) from one PMTiles archive, each row keyed by its
// county FIPS code. A county with no row draws as "No data"; a row whose code
// matches no county is counted in the key. The state lines are a second areas
// layer with no value: outlines only, over the counties. Point at a county,
// click it or search for it by name ("Cook County").
interface Row { fips: string; value: number }
type Index = { counties: [string, string, string, number, number][]; states: [string, string, string, number, number][] };

const rnd = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
/** Synthetic values by FIPS: in a real app, your own table keyed by the same code. */
const rowsFor = (counties: GeoMapAreaEntry[]): Row[] => [
  ...counties.filter((_, i) => i % 61 !== 7).map((c, i) => ({ fips: c.id, value: Math.round(10 + rnd(i) * 70 + (Number(c.id.slice(0, 2)) % 7) * 4) })),
  { fips: '99001', value: 5 }, { fips: '99002', value: 5 },
];

export default function UsCountiesByValue() {
  const [index, setIndex] = useState<{ counties: GeoMapAreaEntry[]; states: GeoMapAreaEntry[] } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<GeoMapSelection | null>(null);
  useEffect(() => {
    // The index (every shape's id, name and anchor) is what Find, the key and the buttons read.
    fetch(usIndexUrl).then((r) => r.json()).then((ix: Index) => setIndex({
      counties: ix.counties.map(([id, name, st, lon, lat]) => ({ id, name: `${name}, ${st}`, at: [lon, lat], search: st })),
      states: ix.states.map(([id, name, ab, lon, lat]) => ({ id, name, at: [lon, lat], search: ab })),
    }), setError);
  }, []);
  const layers = useMemo<GeoMapLayer[]>(() => (index ? [
    {
      kind: 'areas', id: 'counties', label: 'Value by county', data: rowsFor(index.counties), rowId: (r: Row) => r.fips, value: (r: Row) => r.value, classes: 5,
      shapes: { pmtiles: usArchive, sourceLayer: 'counties', idProperty: 'GEOID', index: index.counties },
    },
    { kind: 'areas', id: 'states', label: 'State lines', shapes: { pmtiles: usArchive, sourceLayer: 'states', idProperty: 'GEOID', index: index.states } },
  ] as GeoMapLayer[] : []), [index]);
  return (
    <GeoMap
      title="US counties by value"
      workerUrl={workerUrl}
      height="30rem"
      view={{ center: [-96, 38.5], zoom: 3.1 }}
      loading={!index && !error}
      error={error}
      layers={layers}
      selected={selected}
      onSelect={setSelected}
    />
  );
}
