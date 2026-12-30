/**
 * `@iluisa/strata/kit/canvas`: the diagram canvas. React on `kit/canvas-core`'s
 * scene.
 */
export { DiagramCanvas, peerColor, peerTagY, type DiagramCanvasProps, type CanvasPeer, type CanvasPresence, type Camera } from './Canvas';
export { resolveShortcut, TOOL_KEYS, TOOL_LABELS, SHORTCUT_ROWS, type CanvasTool, type CanvasAction, type KeyLike } from './shortcuts';
export { CanvasNotice, type CanvasNoticeProps } from './CanvasNotice';
export * from './export';
