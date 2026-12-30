/**
 * Starting templates. Each returns
 * shape inputs with temporary ids, placed around (0, 0); `insertTemplate` offsets them and creates them as one
 * undo step.
 */
import type { DiagramScene } from './scene';
import type { ShapeInput } from './schema';

export type TemplateId = 'whiteboard' | 'flowchart' | 'architecture' | 'retro';

export interface TemplateInfo { id: TemplateId; name: string }
export const TEMPLATES: TemplateInfo[] = [
  { id: 'whiteboard', name: 'Whiteboard' },
  { id: 'flowchart', name: 'Flowchart' },
  { id: 'architecture', name: 'Architecture' },
  { id: 'retro', name: 'Retro' },
];

const link = (id: string, from: string, to: string, text = ''): ShapeInput =>
  ({ id, type: 'connector', from: { shape: from, anchor: 'auto' }, to: { shape: to, anchor: 'auto' }, text });

function whiteboard(): ShapeInput[] {
  const cols: [string, ShapeInput['color']][] = [['Ideas', 'yellow'], ['Questions', 'blue'], ['Next steps', 'pink']];
  return cols.flatMap(([title, color], i) => {
    const f = `f${i}`;
    const x = -660 + i * 460;
    return [
      { id: f, type: 'frame', x, y: -160, w: 420, h: 312, color, text: title } as ShapeInput,
      { id: `s${i}`, type: 'sticky', parent: f, x: x + 24, y: -96, color, text: '' } as ShapeInput,
    ];
  });
}

function flowchart(): ShapeInput[] {
  return [
    { id: 'start', type: 'geo', kind: 'ellipse', x: -80, y: -330, w: 160, h: 72, text: 'Start', color: 'teal' },
    { id: 'input', type: 'geo', kind: 'rect', x: -100, y: -200, w: 200, h: 88, text: 'Receive request' },
    { id: 'check', type: 'geo', kind: 'diamond', x: -110, y: -50, w: 220, h: 130, text: 'Valid?', color: 'yellow' },
    { id: 'ok', type: 'geo', kind: 'rect', x: -100, y: 150, w: 200, h: 88, text: 'Process' },
    { id: 'no', type: 'geo', kind: 'rect', x: 220, y: -29, w: 200, h: 88, text: 'Return error', color: 'pink' },
    { id: 'end', type: 'geo', kind: 'ellipse', x: -80, y: 300, w: 160, h: 72, text: 'End', color: 'teal' },
    link('c1', 'start', 'input'), link('c2', 'input', 'check'), link('c3', 'check', 'ok', 'Yes'),
    link('c4', 'check', 'no', 'No'), link('c5', 'ok', 'end'),
  ];
}

function architecture(): ShapeInput[] {
  return [
    { id: 'frame', type: 'frame', x: -420, y: -260, w: 840, h: 520, text: 'Production' },
    { id: 'client', type: 'geo', kind: 'rect', x: -380, y: -40, w: 160, h: 80, text: 'Web app', color: 'blue', parent: 'frame' },
    { id: 'gw', type: 'geo', kind: 'hexagon', x: -160, y: -40, w: 160, h: 80, text: 'Gateway', color: 'violet', parent: 'frame' },
    { id: 'api', type: 'geo', kind: 'rect', x: 60, y: -180, w: 160, h: 80, text: 'API', parent: 'frame' },
    { id: 'worker', type: 'geo', kind: 'rect', x: 60, y: 100, w: 160, h: 80, text: 'Worker', parent: 'frame' },
    { id: 'db', type: 'geo', kind: 'cylinder', x: 270, y: -190, w: 120, h: 100, text: 'Database', color: 'teal', parent: 'frame' },
    { id: 'queue', type: 'geo', kind: 'parallelogram', x: 260, y: 100, w: 140, h: 80, text: 'Queue', color: 'orange', parent: 'frame' },
    link('l1', 'client', 'gw'), link('l2', 'gw', 'api'), link('l3', 'gw', 'worker'), link('l4', 'api', 'db'), link('l5', 'worker', 'queue'),
  ];
}

function retro(): ShapeInput[] {
  const cols: [string, ShapeInput['color']][] = [['Went well', 'teal'], ['To improve', 'orange'], ['Actions', 'violet']];
  return cols.flatMap(([title, color], i) => {
    const f = `f${i}`;
    const x = -660 + i * 460;
    return [
      // 64 px above the notes keeps the section chip clear of them at any zoom.
      { id: f, type: 'frame', x, y: -140, w: 420, h: 264, color, text: title } as ShapeInput,
      { id: `a${i}`, type: 'sticky', parent: f, x: x + 24, y: -76, w: 176, h: 176, color, text: '' } as ShapeInput,
      { id: `b${i}`, type: 'sticky', parent: f, x: x + 220, y: -76, w: 176, h: 176, color, text: '' } as ShapeInput,
    ];
  });
}

export function templateShapes(id: TemplateId): ShapeInput[] {
  switch (id) {
    case 'whiteboard': return whiteboard();
    case 'flowchart': return flowchart();
    case 'architecture': return architecture();
    case 'retro': return retro();
  }
  return [];
}

/** Insert a template centred on `at` (world); returns the new shape ids. */
export function insertTemplate(scene: DiagramScene, id: TemplateId, at: { x: number; y: number } = { x: 0, y: 0 }): string[] {
  const inputs = templateShapes(id).map((s) => (s.type === 'connector' ? s : { ...s, x: (s.x ?? 0) + at.x, y: (s.y ?? 0) + at.y }));
  scene.stopCapturing();
  const ids = scene.createMany(inputs);
  scene.stopCapturing();
  return inputs.map((s) => ids.get(s.id!)!).filter(Boolean);
}
