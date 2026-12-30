/**
 * The key under a map, one list per layer that needs one:
 *  - areas (choropleth, extrusion): one row per class, a swatch in the
 *    class's fill **and its pattern**, and the class's range in words;
 *  - lines: one row per category, a swatch drawn with the category's dash;
 *  - heatmap: the lightness bar, "Fewer" to "More";
 *  - points with no signal: the hollow ring beside the filled dot (drawn in
 *    the muted ink: the key explains the shape, the names carry the state).
 * The swatches and the map read the same tokens and the same tables
 * (`PATTERNS`, `DASHES`), so the key and the map never disagree. Part of the
 * canvas chunk (it needs the resolved colours); it imports nothing from the kit.
 */
import { DASHES, NO_DATA_PATTERN, PATTERNS, type CanvasLayer, type PatternKind } from './model';
import { MARKER_SIZE, PATTERN_SIZE, heatRamp, inked, lineColours, patternInk, sequentialRamp, shadeRamp, type MapTokens } from './style';

export interface LegendClass {
  label: string;
  count: number;
}

export type LegendLayer =
  /** Areas by class; areas by id add their "No data" count and the rows that match no area. */
  | { id: string; label: string; kind: 'classes'; classes: LegendClass[]; extruded?: boolean; noData?: number; unmatched?: number }
  | { id: string; label: string; kind: 'lines'; categories: LegendClass[] }
  | { id: string; label: string; kind: 'heat' }
  | { id: string; label: string; kind: 'points'; filled: number; hollow: number }
  | { id: string; label: string; kind: 'links'; states: (LegendClass & { tone: string; dash: number })[]; missing: number }
  | { id: string; label: string; kind: 'moving'; capMs: number; hollow: number; filled: number }
  /** Points shaded by a value: one row per step, a dot in the step's colour and its range in words. */
  | { id: string; label: string; kind: 'shades'; title: string; steps: LegendClass[] };

/**
 * The key for how each points layer is drawn now. Density is lightness: the
 * density bar, with no markers or value shades. Dots and count bubbles draw no
 * heading arrows, so a moving layer keeps only its "not reporting" row there.
 */
export function keyForModes(legend: readonly LegendLayer[], modes: Readonly<Record<string, string | undefined>>): LegendLayer[] {
  return legend.flatMap((k): LegendLayer[] => {
    const mode = modes[k.id];
    if (mode === 'density' && ['points', 'moving', 'shades'].includes(k.kind)) return k.kind === 'shades' ? [] : [{ id: k.id, label: k.label, kind: 'heat' }];
    if ((mode === 'dot' || mode === 'cluster') && k.kind === 'moving') return k.hollow > 0 ? [{ id: k.id, label: k.label, kind: 'points', filled: k.filled, hollow: k.hollow }] : [];
    return [k];
  });
}

function Swatch({ fill, ink, pattern }: { fill: string; ink: string; pattern: PatternKind }) {
  const cells: string[] = [];
  for (let y = 0; y < PATTERN_SIZE; y++) for (let x = 0; x < PATTERN_SIZE; x++) if (inked(pattern, x, y)) cells.push(`M${x} ${y}h1v1h-1z`);
  return (
    <svg aria-hidden="true" focusable="false" width="16" height="16" viewBox={`0 0 ${PATTERN_SIZE} ${PATTERN_SIZE}`} shapeRendering="crispEdges" data-geomap-part="swatch" data-pattern={pattern}>
      <rect width={PATTERN_SIZE} height={PATTERN_SIZE} fill={fill} />
      {cells.length > 0 && <path d={cells.join('')} fill={ink} />}
    </svg>
  );
}

function LineSwatch({ colour, dash }: { colour: string; dash: readonly number[] | null }) {
  // The engine's dash is in line widths; the swatch's line is 2.5 wide.
  return (
    <svg aria-hidden="true" focusable="false" width="28" height="12" viewBox="0 0 28 12" data-geomap-part="line-swatch" data-dash={dash ? dash.join(' ') : 'solid'}>
      <line x1="1" y1="6" x2="27" y2="6" stroke={colour} strokeWidth="2.5" strokeLinecap={dash ? 'butt' : 'round'} strokeDasharray={dash ? dash.map((d) => d * 2.5).join(' ') : undefined} />
    </svg>
  );
}

function Dot({ fill, stroke, width }: { fill: string; stroke: string; width: number }) {
  return (
    <svg aria-hidden="true" focusable="false" width="14" height="14" viewBox="0 0 14 14" data-geomap-part="dot-swatch">
      <circle cx="7" cy="7" r={5.5 - width / 2} fill={fill} stroke={stroke} strokeWidth={width} />
    </svg>
  );
}

function Arrow({ fill, stroke, faded = false }: { fill: string; stroke: string; faded?: boolean }) {
  // The same shape as the map's arrow marker (north up, 6 px half-width).
  const c = MARKER_SIZE / 2;
  return (
    <svg aria-hidden="true" focusable="false" width="14" height="14" viewBox={`${c - 8} ${c - 10} 16 18`} data-geomap-part="dot-swatch" opacity={faded ? 0.35 : 1}>
      <path d={`M${c} ${c - 9}L${c + 6} ${c + 6}L${c} ${c + 3}L${c - 6} ${c + 6}Z`} fill={fill} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function MapKey({ layers, tokens, canvasLayers, inLayer = false }: { layers: LegendLayer[]; tokens: MapTokens; canvasLayers: CanvasLayer[]; inLayer?: boolean }) {
  const shown = layers.filter((l) => canvasLayers.some((c) => c.id === l.id));
  if (!shown.length) return null;
  // With more than one key, each starts with its layer's name; under its own layer row (`inLayer`) it does not repeat it.
  const named = shown.length > 1 && !inLayer;
  const title = (l: LegendLayer) => (named ? <li data-legend-title="">{l.label}</li> : null);
  return (
    <div data-geomap-part="legend">
      {shown.map((l) => {
        if (l.kind === 'shades') {
          const ramp = shadeRamp(tokens);
          // Always titled: the colour means the value, and the key says which.
          return (
            <ul key={`${l.id}-shades`} aria-label={`${l.label}: ${l.title}, key`} data-geomap-legend={`${l.id}-shades`}>
              <li data-legend-title="">{named ? `${l.label}: ${l.title}` : l.title}</li>
              {l.steps.map((c, i) => (
                <li key={i} data-legend-class={i}>
                  <Dot fill={tokens.forced ? tokens.ink : ramp[i]} stroke={tokens.forced ? tokens.canvas : ramp[ramp.length - 1]} width={1.5} />
                  <span>{c.label}</span>
                  <span data-geomap-part="count">{c.count}</span>
                </li>
              ))}
            </ul>
          );
        }
        if (l.kind === 'classes') {
          const ramp = sequentialRamp(tokens, l.classes.length);
          return (
            <ul key={l.id} aria-label={`${l.label}: key`} data-geomap-legend={l.id}>
              {title(l)}
              {l.classes.map((c, i) => (
                <li key={i} data-legend-class={i}>
                  <Swatch fill={ramp[i]} ink={patternInk(tokens, ramp[i])} pattern={PATTERNS[i]} />
                  <span>{c.label}</span>
                  <span data-geomap-part="count">{c.count.toLocaleString('en-US')}</span>
                </li>
              ))}
              {l.noData !== undefined && (
                <li data-legend-class="none">
                  <Swatch fill={tokens.surface} ink={tokens.forced ? tokens.ink : tokens.inkMuted} pattern={NO_DATA_PATTERN} />
                  <span>No data</span>
                  <span data-geomap-part="count">{l.noData.toLocaleString('en-US')}</span>
                </li>
              )}
              {l.unmatched ? <li data-legend-note="unmatched">{`${l.unmatched.toLocaleString('en-US')} ${l.unmatched === 1 ? 'row matches' : 'rows match'} no area`}</li> : null}
              {l.extruded && <li data-legend-note="height">Height follows the value</li>}
            </ul>
          );
        }
        if (l.kind === 'lines') {
          const colours = lineColours(tokens, l.categories.length);
          return (
            <ul key={l.id} aria-label={`${l.label}: key`} data-geomap-legend={l.id}>
              {title(l)}
              {l.categories.map((c, i) => (
                <li key={i} data-legend-category={i}>
                  <LineSwatch colour={colours[i]} dash={DASHES[i]} />
                  <span>{c.label}</span>
                  <span data-geomap-part="count">{c.count}</span>
                </li>
              ))}
            </ul>
          );
        }
        if (l.kind === 'heat') {
          const ramp = heatRamp(tokens);
          return (
            <ul key={l.id} aria-label={`${l.label}: key`} data-geomap-legend={l.id}>
              {title(l)}
              <li data-legend-heat="">
                <span>Fewer</span>
                <svg aria-hidden="true" focusable="false" width="80" height="10" viewBox="0 0 80 10" data-geomap-part="heat-swatch">
                  {ramp.map((c, i) => <rect key={i} x={i * 16} width="16" height="10" fill={c} />)}
                </svg>
                <span>More</span>
              </li>
              {/* A heatmap layer names its points from zoom 8; points drawn as density go back to markers as the count falls. */}
              {canvasLayers.find((c) => c.id === l.id)?.kind !== 'points' && <li data-legend-note="zoom">Points named from zoom 8</li>}
            </ul>
          );
        }
        if (l.kind === 'links') {
          return (
            <ul key={l.id} aria-label={`${l.label}: key`} data-geomap-legend={l.id}>
              {title(l)}
              {l.states.map((c) => (
                <li key={c.label} data-legend-state={c.label}>
                  <LineSwatch colour={tokens.forced ? tokens.ink : tokens.tones[c.tone] ?? tokens.series[0]} dash={DASHES[c.dash]} />
                  <span>{c.label}</span>
                  <span data-geomap-part="count">{c.count}</span>
                </li>
              ))}
              {l.missing > 0 && <li data-legend-note="missing">{`Not drawn (an end is not on the map)`}<span data-geomap-part="count">{l.missing}</span></li>}
            </ul>
          );
        }
        const ink = tokens.forced ? tokens.ink : tokens.inkMuted;
        const ground = tokens.forced ? tokens.canvas : tokens.surface;
        if (l.kind === 'moving') {
          const secs = Math.round(l.capMs / 1000);
          return (
            <ul key={l.id} aria-label={`${l.label}: key`} data-geomap-legend={l.id}>
              {title(l)}
              <li data-legend-point="arrow"><Arrow fill={ink} stroke={ground} /><span>Heading</span></li>
              <li data-legend-point="held"><Arrow fill={ink} stroke={ground} faded /><span>{`No update for ${secs} s: held, dimmed`}</span></li>
              {l.hollow > 0 && <li data-legend-point="hollow"><Dot fill={ground} stroke={ink} width={3} /><span>Not reporting or unknown</span><span data-geomap-part="count">{l.hollow}</span></li>}
            </ul>
          );
        }
        return (
          <ul key={l.id} aria-label={`${l.label}: key`} data-geomap-legend={l.id}>
            {title(l)}
            <li data-legend-point="filled"><Dot fill={ink} stroke={ground} width={1.5} /><span>Reporting</span><span data-geomap-part="count">{l.filled}</span></li>
            <li data-legend-point="hollow"><Dot fill={ground} stroke={ink} width={3} /><span>Not reporting or unknown</span><span data-geomap-part="count">{l.hollow}</span></li>
          </ul>
        );
      })}
    </div>
  );
}
