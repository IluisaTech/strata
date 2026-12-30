import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'DiagramCanvas',
  components: ['DiagramCanvas'],
  summary: 'An infinite whiteboard on a `DiagramScene`: sticky notes, shapes, text, sections, freehand and connectors that stay attached, with other people\'s cursors and selections. Its own entry, `@iluisa/strata/kit/canvas`; the scene is the document, so every edit goes through it.',
  variants: [
    { name: 'DiagramCanvas scene label', use: 'Default. A board people draw on together; it fits the content on open.' },
    { name: 'DiagramCanvas readOnly', use: 'View only: pan (a drag on the empty board, the wheel, Space-drag, the zoom buttons and keys), zoom and select; no edits, no tools bar. A double-click or Enter on a linked shape opens its link.' },
    { name: 'DiagramCanvas initialCamera', use: 'Open at a known place (a shared link\'s view) instead of fitting the content.' },
    { name: 'DiagramCanvas camera onCameraChange (follow)', use: 'Follow someone\'s view, as in a call where viewers follow the presenter: pass the presenter\'s camera as `camera` while following; the board eases there (240 ms, a jump under reduced motion). `onCameraChange(camera, source)` reports every move once an animation frame, `\'program\'` for a move to `camera` and the fit on open, `\'user\'` for the person\'s own pan, zoom, fit or key. Stop following on the first `\'user\'` ("You\'re browsing on your own · Back to presenter") and stop passing `camera`; Back to presenter passes it again. On the presenter\'s side, publish `onCameraChange` values from either source. The camera is the top-left world point and the zoom, so between screens of different sizes send the centre (`x + width / 2 / z`) and convert back.' },
    { name: 'DiagramCanvas peers onPresence', use: 'Others on the board: their cursors with names and their selections in their colour; yours goes to `onPresence` at most ten times a second.' },
  ],
  states: ['empty (the templates)', 'drawing with a tool', 'one shape selected (handles, the selection bar)', 'several selected (one box)', 'editing text', 'view only (no tools bar)', 'following (moved by `camera`)', 'others on the board (cursors, selections)'],
  do: [
    'Give the board a `label` (the diagram\'s title).',
    'Make the follower\'s board `readOnly` unless the presenter lets others edit; a follower can still roam.',
    'Stop following on the first `onCameraChange` with `\'user\'`, and offer a way back.',
  ],
  dont: [
    'Keep passing `camera` after the person has moved away; it pulls the board back under them.',
    'Treat a `\'program\'` move as the person roaming; it is the board answering `camera`.',
    'Write to the Yjs document behind the scene directly while the board is open; go through the scene.',
  ],
  a11y: [
    'The board is `role="application"` with `aria-roledescription="whiteboard"`, named by `label`; it takes the keys at once (V R O T S L X, Space-drag, Mod+Z, Shift+1 to fit, Mod+plus and Mod+minus to zoom, ? for the list).',
    'Selection and changes are said in a polite live region ("Selected …", "3 shapes selected").',
    'Zoom and fit have routes without a drag: the zoom buttons in the corner and the keys.',
    'A move to `camera` jumps under reduced motion (the system\'s setting or the app\'s `setKitMotion`).',
  ],
  guards: ['canvas.test.tsx'],
};
