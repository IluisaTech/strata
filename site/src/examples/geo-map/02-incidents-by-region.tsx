import { GeoMap, type GeoJsonCollection } from '@iluisa/strata/kit/map';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import '@iluisa/strata/css/geomap.css';

const box = (w: number, s: number, e: number, n: number) => ({
  type: 'Polygon' as const,
  coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]],
});
const REGIONS: GeoJsonCollection<{ region: string; open: number | null }> = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { region: 'North', open: 12 }, geometry: box(0, 10, 10, 20) },
    { type: 'Feature', properties: { region: 'East', open: 4 }, geometry: box(10, 0, 20, 10) },
    { type: 'Feature', properties: { region: 'South', open: 1 }, geometry: box(0, -10, 10, 0) },
    { type: 'Feature', properties: { region: 'West', open: null }, geometry: box(-10, 0, 0, 10) },
  ],
};

export default function IncidentsByRegion() {
  return (
    <GeoMap
      title="Open incidents by region"
      workerUrl={workerUrl}
      layers={[
        {
          id: 'regions',
          kind: 'choropleth',
          label: 'Open incidents by region',
          data: REGIONS,
          value: (f) => f.properties.open,
          classes: 3,
          name: (f) => `${f.properties.region}: ${f.properties.open ?? 'no data'}`,
        },
      ]}
    />
  );
}
