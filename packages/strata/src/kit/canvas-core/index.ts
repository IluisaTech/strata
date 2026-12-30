/**
 * `@iluisa/strata/kit/canvas-core`: the diagram canvas without the canvas. No
 * DOM and no React, so the browser, the docs-engine, an agent's tool and export
 * read and judge exactly the same scene:
 *  - The schema (v1) on Yjs: keyed shape maps, fractional z-order, connector
 *    bindings;
 *  - `DiagramScene`: snapshots, writes, reorder, reparent, undo/redo scoped to
 *    your own edits;
 *  - Geometry, hit-testing, connector routing and alignment snapping;
 *  - The validator the engine runs before persisting (`DiagramCandidate`,
 *    `validateDiagramDoc`);
 *  - Checkpoint outputs: `.iluisa-diagram.json`, the outline (text, refs,
 *    frames) and a standalone SVG;
 *  - Align, distribute and tidy up; find on the board; Mermaid flowcharts in
 *    and out; exports that carry the diagram (SVG metadata, a PNG text chunk);
 *  - Templates, clipboard, and an in-memory room for demos and tests.
 */
export { DIGITS, keyBetween, keysBetween, jitteredKeyBetween, isOrderKey, compareOrder } from './fractional';
export {
  SCHEMA_VERSION, ROOTS, SHAPE_TYPES, GEO_KINDS, COLORS, STICKY_COLORS, SIZES, FONT_PX, ALIGNS, ROUTES, ARROWS, DASHES, LIMITS,
  SHAPE_KEYS, DEFAULTS, DEFAULT_PAGE, isBound, isAllowedRef, encodePoints, decodePoints,
  type RootName, type ShapeType, type GeoKind, type ColorName, type SizeName, type Align, type Route, type ArrowHead, type Dash,
  type Endpoint, type Shape, type ShapeInput,
} from './schema';
export {
  vec, center, rotate, corners, boundsOfPoints, unionBoxes, intersects, contains, normalizeBox, distToSegment, distToPolyline,
  boundaryPoint, anchorPoint, connectorPath, elbow, shapeBounds, hitShape, geoPath, polylinePath, curvePath, strokePath, FRAME_TITLE,
  type Vec, type Box, type Side, type ConnectorPath, type ShapeLookup,
} from './geometry';
export { DiagramScene, newShapeId, readShape, type SceneOptions } from './scene';
export { snapBox, snapEdge, snapGrid, type Guide, type SnapResult } from './snap';
export {
  DiagramCandidate, validateDiagramDoc, validateShape, validateMeta, validatePage, rootsOfUpdate,
  type DiagramValidation, type DiagramInvalidReason,
} from './validate';
export {
  DIAGRAM_FORMAT, diagramToJSON, diagramFromJSON, diagramMirror, diagramOutline, diagramToSvg, describeShape,
  diagramFromSvg, pngWithDiagram, diagramFromPng, insertDiagramJSON,
  type DiagramJSON, type DiagramOutline, type OutlineFrame, type OutlineShape, type SvgExportOptions,
} from './checkpoint';
export { alignBoxes, distributeBoxes, tidyBoxes, type AlignHow, type ArrangeItem, type ArrangeMoves } from './arrange';
export { findShapes, foldText } from './find';
export {
  isMermaidFlowchart, parseMermaid, layoutMermaid, insertMermaid, diagramToMermaid,
  type MermaidGraph, type MermaidNode, type MermaidEdge, type MermaidSubgraph, type MermaidDirection,
} from './mermaid';
export { TEMPLATES, templateShapes, insertTemplate, type TemplateId, type TemplateInfo } from './templates';
export { CLIP_MARK, serializeSelection, clipToText, parseClip, pasteClip, type Clip } from './clipboard';
export { createLocalCanvasRoom, type LocalCanvasPeer, type LocalCanvasRoom } from './room';
