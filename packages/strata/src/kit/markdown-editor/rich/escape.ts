/**
 * Escape from inside the rich editor. ProseMirror cancels every Escape it
 * sees (its key handling ends in preventDefault for Enter and Esc), so a
 * cancelled Escape does not mean the editor used it. The engine marks the
 * ones nothing in it took ("free"); a box holding an editor (a popover, a
 * reply) closes on a free Escape and takes it, so the box around it does not
 * close too.
 */
const free = new WeakSet<Event>();

/** The engine: no picker or keymap of its own took this Escape. */
export const markEscapeFree = (e: Event) => { free.add(e); };

/** Whether an Escape is still there to act on (no menu, picker or inner box took it). */
export function escapeOpen(e: { key: string; defaultPrevented: boolean; nativeEvent: Event }) {
  return e.key === 'Escape' && (!e.defaultPrevented || free.has(e.nativeEvent));
}

/** Act on an Escape: no box around this one acts on it again. */
export function takeEscape(e: { preventDefault(): void; nativeEvent: Event }) {
  e.preventDefault();
  free.delete(e.nativeEvent);
}
