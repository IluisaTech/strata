/**
 * The canvas's keyboard map, as data: what FigJam, Miro, Excalidraw and tldraw
 * users already press. Pure, so the map is tested without a DOM and listed in
 * the help sheet.
 */
export type CanvasTool = 'select' | 'hand' | 'sticky' | 'rect' | 'ellipse' | 'diamond' | 'text' | 'line' | 'elbow' | 'draw' | 'frame';

export type CanvasAction =
  | { kind: 'tool'; tool: CanvasTool }
  | { kind: 'undo' } | { kind: 'redo' }
  | { kind: 'delete' } | { kind: 'escape' } | { kind: 'edit' }
  | { kind: 'selectAll' } | { kind: 'duplicate' } | { kind: 'frameSelection' } | { kind: 'nextSticky' }
  | { kind: 'order'; how: 'front' | 'back' | 'forward' | 'backward' }
  | { kind: 'nudge'; dx: number; dy: number }
  | { kind: 'zoomFit' } | { kind: 'zoomSelection' } | { kind: 'zoomReset' } | { kind: 'zoomIn' } | { kind: 'zoomOut' }
  | { kind: 'help' }
  | { kind: 'group' } | { kind: 'ungroup' } | { kind: 'lock' } | { kind: 'find' } | { kind: 'minimap' }
  | { kind: 'align'; how: 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom' }
  | { kind: 'distribute'; axis: 'x' | 'y' } | { kind: 'tidy' };

export interface KeyLike { key: string; code?: string; metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean }

export const TOOL_KEYS: Record<string, CanvasTool> = {
  v: 'select', h: 'hand', s: 'sticky', n: 'sticky', r: 'rect', o: 'ellipse', d: 'diamond', t: 'text', l: 'line', x: 'elbow', p: 'draw', f: 'frame',
};

/** What each tool is called, with its key (the toolbar's labels and the help sheet). */
export const TOOL_LABELS: Record<CanvasTool, { label: string; key: string }> = {
  select: { label: 'Select', key: 'V' },
  hand: { label: 'Hand', key: 'H' },
  sticky: { label: 'Sticky note', key: 'S' },
  rect: { label: 'Rectangle', key: 'R' },
  ellipse: { label: 'Ellipse', key: 'O' },
  diamond: { label: 'Diamond', key: 'D' },
  text: { label: 'Text', key: 'T' },
  line: { label: 'Straight connector', key: 'L' },
  elbow: { label: 'Elbow connector', key: 'X' },
  draw: { label: 'Draw', key: 'P' },
  frame: { label: 'Section', key: 'F' },
};

export function resolveShortcut(e: KeyLike, mac: boolean): CanvasAction | null {
  const mod = mac ? !!e.metaKey : !!e.ctrlKey;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (mod) {
    if (key === 'z') return e.shiftKey ? { kind: 'redo' } : { kind: 'undo' };
    if (key === 'y') return { kind: 'redo' };
    if (key === 'a') return { kind: 'selectAll' };
    if (key === 'd') return { kind: 'duplicate' };
    if (key === 'g' && e.altKey) return { kind: 'frameSelection' };
    // Figma and FigJam: Mod+G groups, Mod+Shift+G ungroups, Mod+Shift+L locks and unlocks, Mod+F finds on the board.
    if (key === 'g') return e.shiftKey ? { kind: 'ungroup' } : { kind: 'group' };
    if (key === 'l' && e.shiftKey) return { kind: 'lock' };
    if (key === 'f' && !e.shiftKey) return { kind: 'find' };
    if (key === ']') return { kind: 'order', how: 'forward' };
    if (key === '[') return { kind: 'order', how: 'backward' };
    if (key === '0') return { kind: 'zoomReset' };
    if (key === '=' || key === '+') return { kind: 'zoomIn' };
    if (key === '-' || key === '_') return { kind: 'zoomOut' };
    if (key === 'Enter') return { kind: 'nextSticky' };
    return null;
  }
  if (e.altKey) {
    // Figma's arrange keys. Read by physical key: on a Mac, Option turns `e.key` into a symbol (Option+A is "å").
    const code = e.code ?? '';
    if (e.shiftKey) {
      if (code === 'KeyH') return { kind: 'distribute', axis: 'x' };
      if (code === 'KeyV') return { kind: 'distribute', axis: 'y' };
      if (code === 'KeyT') return { kind: 'tidy' };
      return null;
    }
    const how = ({ KeyA: 'left', KeyH: 'hcenter', KeyD: 'right', KeyW: 'top', KeyV: 'vcenter', KeyS: 'bottom' } as const)[code as 'KeyA'];
    return how ? { kind: 'align', how } : null;
  }
  if (e.shiftKey) {
    if (e.code === 'Digit1' || key === '!') return { kind: 'zoomFit' };
    if (e.code === 'Digit2' || key === '@') return { kind: 'zoomSelection' };
    if (key === '?') return { kind: 'help' };
    if (key === 'm') return { kind: 'minimap' };
  }
  switch (key) {
    case 'Delete': case 'Backspace': return { kind: 'delete' };
    case 'Escape': return { kind: 'escape' };
    case 'Enter': return { kind: 'edit' };
    case ']': return { kind: 'order', how: 'front' };
    case '[': return { kind: 'order', how: 'back' };
    case 'ArrowLeft': return { kind: 'nudge', dx: e.shiftKey ? -10 : -1, dy: 0 };
    case 'ArrowRight': return { kind: 'nudge', dx: e.shiftKey ? 10 : 1, dy: 0 };
    case 'ArrowUp': return { kind: 'nudge', dx: 0, dy: e.shiftKey ? -10 : -1 };
    case 'ArrowDown': return { kind: 'nudge', dx: 0, dy: e.shiftKey ? 10 : 1 };
  }
  if (!e.shiftKey && TOOL_KEYS[key]) return { kind: 'tool', tool: TOOL_KEYS[key] };
  return null;
}

/** The help sheet's rows. */
export const SHORTCUT_ROWS: [string, string][] = [
  ...Object.values(TOOL_LABELS).map(({ label, key }) => [label, key] as [string, string]),
  ['Pan', 'Space + drag'], ['Zoom', 'Ctrl + scroll'], ['Undo', 'Mod+Z'], ['Redo', 'Mod+Shift+Z'],
  ['Copy, cut, paste', 'Mod+C, X, V'], ['Duplicate', 'Mod+D'], ['Select all', 'Mod+A'], ['Edit text', 'Enter'],
  ['Next sticky', 'Mod+Enter'], ['Open link', 'Alt+Enter'], ['Frame selection', 'Mod+Alt+G'], ['Bring to front', ']'], ['Send to back', '['],
  ['Zoom to fit', 'Shift+1'], ['Zoom to selection', 'Shift+2'], ['Zoom to 100%', 'Mod+0'], ['Nudge', 'Arrows (Shift: 10)'],
  ['Group, ungroup', 'Mod+G, Mod+Shift+G'], ['Lock, unlock', 'Mod+Shift+L'], ['Find on the board', 'Mod+F'], ['Minimap', 'Shift+M'],
  ['Align left, centre, right', 'Alt+A, H, D'], ['Align top, middle, bottom', 'Alt+W, V, S'],
  ['Distribute across, down', 'Alt+Shift+H, V'], ['Tidy up', 'Alt+Shift+T'], ['Move without snapping', 'Hold Mod while dragging'],
  ['Paste Mermaid', 'Mod+V a flowchart'],
];
