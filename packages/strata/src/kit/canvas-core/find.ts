/**
 * Find on the board (Mod+F, as FigJam, Miro and Lucid have): which shapes' text matches, in reading order, so the
 * canvas can step through them and zoom to each. Headless, so an agent's search sees the same hits.
 */
import { shapeBounds, type ShapeLookup } from './geometry';
import type { Shape } from './schema';

const SEARCHABLE = new Set<Shape['type']>(['sticky', 'geo', 'text', 'connector', 'frame']);

/** Lower case without accents: "Résumé" matches "resume". */
export const foldText = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Ids of shapes whose text contains `query` (case and accent blind), top to bottom then left to right. Pass `get`
 * so a connector's label sorts where its line is (a connector's own x/y are not its position).
 */
export function findShapes(shapes: readonly Shape[], query: string, get?: ShapeLookup): string[] {
  const q = foldText(query.trim());
  if (!q) return [];
  return shapes
    .filter((s) => SEARCHABLE.has(s.type) && s.text && foldText(s.text).includes(q))
    .map((s) => {
      const b = s.type === 'connector' && get ? shapeBounds(s, get) : s;
      return { id: s.id, x: b.x + (s.type === 'connector' ? b.w / 2 : 0), y: b.y + (s.type === 'connector' ? b.h / 2 : 0) };
    })
    // Rows of 40 world px, as the outline reads, so shapes on one visual line go left to right.
    .sort((a, b) => Math.round(a.y / 40) - Math.round(b.y / 40) || a.x - b.x)
    .map((s) => s.id);
}
