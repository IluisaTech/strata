/**
 * `@iluisa/strata/kit/map`: the map entry. A page that never draws a map never
 * resolves it, and the engine (`maplibre-gl`, `pmtiles`, optional peers) loads
 * only when a map is shown.
 */
export { GeoMap, geoMapCsv, inBBox, type GeoMapProps, type GeoMapView, type GeoMapTime, type GeoMapChosen, type GeoMapCardActions, type GeoMapContextAt, type View3d } from './GeoMap';
export {
  classify, classOf, classLabel, isSameOrigin, worldBasemap, WORLD_ATTRIBUTION,
  type GeoMapLayer, type GeoMapPointsLayer, type GeoMapChoroplethLayer, type GeoMapExtrusionLayer, type GeoMapLinesLayer, type GeoMapHeatmapLayer, type GeoMapPoint, type GeoMapColumn,
  type GeoMapSelection, type ChoroplethScale, type GeoJsonFeature, type GeoJsonCollection, type GeoJsonGeometry, type LonLat,
  type GeoMapLinksLayer, type GeoMapTilesLayer, type GeoMapAreasLayer, type GeoMapAreaEntry, type GeoMapAreaGeoJson, type GeoMapAreaTiles, type GeoMapMotion, type GeoMapLink, type PointStrategy, type PointColor,
} from './model';
export type { Basemap, Projection } from './style';
export type {
  GeoSource, GeoSearchHit, GeoView, GeoTile, GeoLoadArgs, GeoLoadResult, GeoUpdate, TrailOptions,
} from './source-store';
export type { BBox } from './geodesy';
export type { GeoMapTrackSample } from './timeline';
