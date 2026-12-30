import { useState } from 'react';
import { DataTable, StatusTag } from '@iluisa/strata/kit';
import { GeoMap, worldBasemap, type GeoMapSelection } from '@iluisa/strata/kit/map';
import worldUrl from '@iluisa/strata/assets/basemap-world.pmtiles?url';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import '@iluisa/strata/css/geomap.css';

// A list beside the map is a composition, not a mode: one selection, shared.
// A row click chooses the site on the map; a click on the map chooses the row.
interface Site { id: string; name: string; lat: number; lon: number; state: 'ready' | 'pending' | 'failed' }
const SITES: Site[] = [
  { id: 's1', name: 'Lisbon', lat: 38.72, lon: -9.14, state: 'ready' },
  { id: 's2', name: 'Madrid', lat: 40.42, lon: -3.7, state: 'ready' },
  { id: 's3', name: 'Paris', lat: 48.86, lon: 2.35, state: 'pending' },
  { id: 's4', name: 'Frankfurt', lat: 50.11, lon: 8.68, state: 'ready' },
  { id: 's5', name: 'Warsaw', lat: 52.23, lon: 21.01, state: 'failed' },
];
const TONE = { ready: 'healthy', pending: 'degraded', failed: 'failed' } as const;

export default function ListBesideTheMap() {
  const [selected, setSelected] = useState<GeoMapSelection | null>(null);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(16rem, 1fr) 2fr', gap: '1rem', alignItems: 'start' }}>
      <DataTable<Site>
        caption="Sites"
        rows={SITES}
        rowKey={(s) => s.id}
        selectedKey={selected?.layer === 'sites' ? selected.key : null}
        onRowClick={(s) => setSelected({ layer: 'sites', key: s.id })}
        columns={[
          { key: 'name', header: 'Name', flex: true, render: (s) => s.name },
          { key: 'state', header: 'State', width: '8rem', render: (s) => <StatusTag state={s.state} /> },
        ]}
      />
      <GeoMap
        title="Sites"
        hideTitle
        search={false}
        basemap={worldBasemap(worldUrl)}
        workerUrl={workerUrl}
        height="20rem"
        selected={selected}
        onSelect={setSelected}
        layers={[{
          id: 'sites', kind: 'points', label: 'Sites', data: SITES,
          rowKey: (s: Site) => s.id, name: (s: Site) => `${s.name}: ${s.state}`, state: (s: Site) => TONE[s.state],
        }]}
      />
    </div>
  );
}
