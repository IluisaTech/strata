/**
 * Copy and paste of shapes (and duplicate, alt-drag): a selection is serialised with frame contents and the
 * connectors between selected shapes; on paste every id is new and bindings and parents follow the copies.
 */
import { newShapeId, type DiagramScene } from './scene';
import { isBound, type Endpoint, type Shape, type ShapeInput } from './schema';

export const CLIP_MARK = 'iluisa-diagram/clip';
export interface Clip { format: typeof CLIP_MARK; v: 1; shapes: Shape[] }

export function serializeSelection(scene: DiagramScene, ids: Iterable<string>): Clip {
  const keep = new Set<string>();
  for (const id of ids) {
    const s = scene.get(id);
    if (!s) continue;
    keep.add(id);
    if (s.type === 'frame') for (const d of scene.descendants(id)) keep.add(d);
  }
  for (const s of scene.all()) {
    if (s.type === 'connector' && isBound(s.from) && isBound(s.to) && keep.has(s.from.shape) && keep.has(s.to.shape)) keep.add(s.id);
  }
  return { format: CLIP_MARK, v: 1, shapes: scene.all().filter((s) => keep.has(s.id)) };
}

export function clipToText(c: Clip): string { return JSON.stringify(c); }

export function parseClip(text: string): Clip | null {
  if (!text.includes(CLIP_MARK)) return null;
  try {
    const v = JSON.parse(text) as Clip;
    return v && v.format === CLIP_MARK && Array.isArray(v.shapes) ? v : null;
  } catch {
    return null;
  }
}

/** Paste a clip offset by (dx, dy); returns the new ids of the top-level pasted shapes (the new selection). */
export function pasteClip(scene: DiagramScene, clip: Clip, dx: number, dy: number): string[] {
  const inClip = new Set(clip.shapes.map((s) => s.id));
  const move = (e: Endpoint | undefined): Endpoint | undefined => {
    if (!e) return e;
    if (isBound(e)) return inClip.has(e.shape) ? e : undefined;
    return { x: e.x + dx, y: e.y + dy };
  };
  // A pasted copy is its own group, never a member of the original's (moving one would drag the other).
  const groups = new Map<string, string>();
  const regroup = (g: string | undefined) => {
    if (!g) return undefined;
    if (!groups.has(g)) groups.set(g, newShapeId());
    return groups.get(g);
  };
  const inputs: ShapeInput[] = clip.shapes.map((s) => {
    const { index: _i, page: _p, fallback, ...rest } = s;
    const parent = s.parent && inClip.has(s.parent) ? s.parent : null;
    const out: ShapeInput = { ...rest, parent, x: s.x + dx, y: s.y + dy, group: regroup(s.group) };
    if (s.type === 'connector') {
      out.from = move(s.from) ?? (fallback ? { x: fallback[0] + dx, y: fallback[1] + dy } : undefined);
      out.to = move(s.to) ?? (fallback ? { x: fallback[2] + dx, y: fallback[3] + dy } : undefined);
    }
    return out;
  });
  scene.stopCapturing();
  const ids = scene.createMany(inputs);
  scene.stopCapturing();
  return clip.shapes.filter((s) => !(s.parent && inClip.has(s.parent))).map((s) => ids.get(s.id)!).filter(Boolean);
}
