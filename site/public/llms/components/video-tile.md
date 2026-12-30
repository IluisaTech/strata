# VideoTile

> One person in a call: their camera, their screen or their avatar, with a name plate that carries the level meter or the muted glyph.

Import: `import { VideoTile } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- A cell of a call grid, the stage, the filmstrip under a share or the docked bar's spotlight.
- Pass the stream, a track or an attach callback; play the audio elsewhere.
- Put tile actions in overlay or menu; they show on hover or focus.

## Use something else when
- For a person outside a call; that is an avatar. → `Avatar` ([card](avatar.md))
- For a whole call's layout; that is the call grid. → `CallGrid` ([card](call-grid.md))

## It replaces
- `<video>` with a name label over it: misses the camera-off avatar, the meter, the raised hand and the words a screen reader needs.

## Variants
- `size="grid"`: A cell of `CallGrid`; the default.
- `size="stage"`: The one big tile: a share, or a pinned person.
- `size="strip"`: The filmstrip under a share; the tag drops so the name keeps its room.
- `size="spotlight"`: The 160×90 tile in the docked bar.
- `spotlight`: Spotlighted for everyone by the host: a Spotlight tag, and said in the name.
- `isScreen`: A shared screen: drawn whole (contain), never cropped, and named "Sam's screen".

## States
- Camera on
- Camera off (avatar)
- Speaking (the tile edge darkens and the meter lights)
- Muted (glyph instead of the meter)
- Poor or lost connection (amber or red glyph)
- Pinned (the pin control stays shown, a pin glyph on the plate)
- Spotlighted
- Hand raised with its place in line
- Reaction burst
- Muted by the host (a lock on the muted glyph)
- Guest and AI agent tags (the guest tag stays in the strip)

## Do
- Pass the stream or an attach callback, and play the audio elsewhere; the tile's video is always muted.
- Mirror only your own camera, and only in your own view.
- Feed `level` from the media client's audio level, between 0 and 1.
- Give each reaction a new `key` so the same emoji twice bursts twice.

## Don't
- Draw a coloured ring for the speaker; the edge tone and the meter say it.
- Crop a shared screen to fill the tile.
- Put buttons on the plate; tile actions go in `overlay` and show on hover or focus.

## Accessibility
- A `figure` with `role="group"` named in words: "Ada Moss, muted", "Sam Okafor, speaking, poor connection".
- The pin control is a named button ("Pin Ada Moss") that shows on hover and on keyboard focus.
- Speaking, muted, muted by the host, the raised hand and its place, and connection are in the name, not only in the glyphs.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| VideoTile | `participant` (required) | `CallParticipant` |  | Who the tile shows, their media and their state. |
| VideoTile | `size` | `'grid' \| 'stage' \| 'strip' \| 'spotlight'` | `'grid'` | `grid` (default): a tile in the grid, with a large avatar. `stage`: the main tile of a screen share or the speaker layout. `strip`: a small tile in the strip under it. `spotlight`: the 160×90 tile in the docked bar. |
| VideoTile | `pinned` | `boolean` | `false` | Pinned to the first slot; the pin button then unpins. |
| VideoTile | `onPin` | `((pinned: boolean) => void)` |  | Shows a pin button on hover and focus, called with the new pinned state. |
| VideoTile | `spotlight` | `boolean` | `false` | The host spotlights them for everyone: a "Spotlight" tag in the plate. |
| VideoTile | `qualityHoldMs` | `number` | `3000` | How long a poor connection lasts before its glyph shows, and a good one before it goes (ms). Default 3000; 0 shows it at once. |
| VideoTile | `mirror` | `boolean` |  | Mirrors the picture. Defaults to on for your own camera, off for everything else. |
| VideoTile | `overlay` | `ReactNode` |  | Something drawn over the picture's top corner (a "Stop sharing" button on your own share). |
| VideoTile | `menu` | `MenuEntry[]` |  | The tile's own actions (Pin, Spotlight for everyone, Mute): a ⋯ on hover and focus, "Options for <name>". |
| VideoTile | `className` | `string` | `''` |  |

## Example

The code the site runs on its VideoTile page (`#/video-tile`).

```tsx
import { VideoTile, type CallParticipant } from '@iluisa/strata/kit';
import { useState } from 'react';

// No camera is opened here: with `media` unset each tile draws the person's avatar, as a camera that is off does.
const PEOPLE: CallParticipant[] = [
  { id: 'p1', name: 'Ada Moss', level: 0.6 },
  { id: 'p2', name: 'Sam Okafor', muted: true, hand: 1 },
  { id: 'p3', name: 'Lin Park', quality: 'poor', kind: 'guest' },
];

export default function CameraOffSpeakingAndMuted() {
  const [pinned, setPinned] = useState<string | null>(null);
  return (
    <div className="grid grid-cols-3 gap-2">
      {PEOPLE.map((p) => (
        // The tile fills its cell; the cell gives it the picture's shape.
        <div key={p.id} className="aspect-video">
          <VideoTile participant={{ ...p, cameraOff: true }} qualityHoldMs={0} pinned={pinned === p.id} onPin={(on) => setPinned(on ? p.id : null)} />
        </div>
      ))}
    </div>
  );
}
```
