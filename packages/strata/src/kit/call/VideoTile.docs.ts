import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'VideoTile',
  components: ['VideoTile'],
  summary: 'One person in a call: their camera, their screen, or their avatar while the camera is off, with a name plate that carries a level meter or the muted glyph, the raised hand with its place in line, and a connection glyph only once it has stayed poor (`qualityHoldMs`). Reactions rise from the plate and fade. Takes a `MediaStream`, a `MediaStreamTrack` or an `attach(el)` callback, so any media client can drive it.',
  variants: [
    { name: 'size="grid"', use: 'A cell of `CallGrid`; the default.' },
    { name: 'size="stage"', use: 'The one big tile: a share, or a pinned person.' },
    { name: 'size="strip"', use: 'The filmstrip under a share; the tag drops so the name keeps its room.' },
    { name: 'size="spotlight"', use: 'The 160×90 tile in the docked bar.' },
    { name: 'spotlight', use: 'Spotlighted for everyone by the host: a Spotlight tag, and said in the name.' },
    { name: 'isScreen', use: 'A shared screen: drawn whole (contain), never cropped, and named "Sam\'s screen".' },
  ],
  states: ['Camera on', 'Camera off (avatar)', 'Speaking (the tile edge darkens and the meter lights)', 'Muted (glyph instead of the meter)', 'Poor or lost connection (amber or red glyph)', 'Pinned (the pin control stays shown, a pin glyph on the plate)', 'Spotlighted', 'Hand raised with its place in line', 'Reaction burst', 'Muted by the host (a lock on the muted glyph)', 'Guest and AI agent tags (the guest tag stays in the strip)'],
  do: [
    'Pass the stream or an attach callback, and play the audio elsewhere; the tile\'s video is always muted.',
    'Mirror only your own camera, and only in your own view.',
    'Feed `level` from the media client\'s audio level, between 0 and 1.',
    'Give each reaction a new `key` so the same emoji twice bursts twice.',
  ],
  dont: [
    'Draw a coloured ring for the speaker; the edge tone and the meter say it.',
    'Crop a shared screen to fill the tile.',
    'Put buttons on the plate; tile actions go in `overlay` and show on hover or focus.',
  ],
  a11y: [
    'A `figure` with `role="group"` named in words: "Ada Moss, muted", "Sam Okafor, speaking, poor connection".',
    'The pin control is a named button ("Pin Ada Moss") that shows on hover and on keyboard focus.',
    'Speaking, muted, muted by the host, the raised hand and its place, and connection are in the name, not only in the glyphs.',
  ],
  guards: ['call/call.test.tsx', 'call/call.plainCss.test.ts'],
};
