# CallGrid

> Everyone in a call laid out to fit: a grid, a gallery of up to 49, or a share on the stage with the people in a strip.

Import: `import { CallGrid } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Layout and containers.

## When to use it
- The main stage of a huddle or a meeting.
- Pass screen to put a share on the stage; pinnedId and spotlightIds lead the order.
- Use waiting for the line shown while you are alone.

## Use something else when
- For a shared file's live content; that is the share stage. → `ShareStage` ([card](share-stage.md))

## It replaces
- a CSS grid of video elements: leaves empty cells, crops shares and has no page past the gallery size.

## Variants
- `layout="grid"`: The default: 1, 2, 3 or 4 columns by how many are in the call.
- `layout="gallery"`: Large gallery: up to 49 tiles a page.
- `spotlightIds`: Spotlighted for everyone: first in the grid and the strip, with a Spotlight tag.
- `layout="speaker"`: The speaker (or the pinned person) on the stage and everyone else in the strip.
- `screen`: A share on the stage and the people in the strip; your own share shows a small preview and Stop sharing instead of a hall of mirrors.
- `waiting`: Alone in the call: your tile beside a line such as "Waiting for others" with Copy link.

## States
- Alone (waiting)
- Two people
- Many, with a "+N" tile and a pager
- Screen share with a filmstrip
- Your own share
- Pinned
- Spotlighted
- Large gallery (up to 49 a page)
- Reconnecting (the tiles dim under a status line)

## Do
- Order by your own rule and pass `speakerId`; the grid keeps the pinned person first and the speaker on the first page.
- Keep `pageSize` at 9 or 16 so tiles stay big enough to read a face; use the large gallery for big meetings.
- Pass `onStopShare` with a local share so the stage offers Stop sharing.

## Don't
- Show your own share full size to yourself.
- Reflow the grid every time someone speaks; only the strip and the stage follow the speaker.
- Put more than one stage tile on the page.

## Accessibility
- A region named by `label` ("Huddle in #infra"); the filmstrip is a list named "Everyone else".
- The "+N" tile is a button that moves to the next page; the pager says where you are ("1 of 3") politely.
- Reconnecting is a polite status, not only a dimmed picture.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| CallGrid | `participants` (required) | `CallParticipant[]` |  | Everyone in the call, cameras only; pass a share as `screen`. |
| CallGrid | `label` (required) | `string` |  | The region's name ("Huddle in #infra"). |
| CallGrid | `screen` | `CallParticipant \| null` |  | A screen share: the main tile, with everyone else in the strip. |
| CallGrid | `layout` | `'grid' \| 'gallery' \| 'speaker'` | `'grid'` | `grid` (default, 9 a page), `gallery` (up to 49 a page) or `speaker` (the spotlighted, pinned or speaking person large, the rest in the strip). |
| CallGrid | `spotlightIds` | `string[]` | `[]` | Spotlighted for everyone by the host, in order: first in the grid, the main tile in the speaker layout, each tagged "Spotlight". |
| CallGrid | `pinnedId` | `string \| null` |  | The pinned participant's id: first in the grid, the main tile in the speaker layout. |
| CallGrid | `onPin` | `((id: string \| null) => void)` |  | Shows a pin button on each tile. Called with the id, or null to unpin. |
| CallGrid | `speakerId` | `string \| null` |  | Whoever speaks now: the first slot after the pinned one. |
| CallGrid | `pageSize` | `number` |  | Tiles per page in the grid: 2 to 49. Default 9, or 49 in the gallery. |
| CallGrid | `stripSize` | `number` | `6` | Tiles in the strip before "+N". Default 6. |
| CallGrid | `waiting` | `ReactNode` |  | Drawn beside your tile while you are alone ("Waiting for others", Copy link). |
| CallGrid | `reconnecting` | `boolean` | `false` | Dims the tiles under "Reconnecting…" (audio goes on where it can). |
| CallGrid | `onStopShare` | `(() => void)` |  | On your own share's tile: the stop control. |
| CallGrid | `tileMenu` | `((p: CallParticipant) => MenuEntry[] \| undefined)` |  | Each tile's own menu (Pin, Spotlight for everyone, Mute). With it, Pin moves into the menu: one control per tile. |
| CallGrid | `className` | `string` | `''` |  |

## Example

The code the site runs on its CallGrid page (`#/call-grid`).

```tsx
import { CallGrid, type CallParticipant } from '@iluisa/strata/kit';
import { useState } from 'react';

// Pass each person's stream as `media` (or an `attach` callback); without one the tile draws the avatar.
const PEOPLE: CallParticipant[] = [
  { id: 'me', name: 'Lin Park', isLocal: true, cameraOff: true },
  { id: 'p1', name: 'Ada Moss', cameraOff: true, level: 0.5 },
  { id: 'p2', name: 'Sam Okafor', cameraOff: true, muted: true },
  { id: 'p3', name: 'Notes agent', kind: 'agent', forPerson: { id: 'p2', name: 'Sam Okafor' }, cameraOff: true, muted: true },
];

export default function AHuddleOfFour() {
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  return (
    <div className="h-80">
      <CallGrid label="Huddle in #infra" participants={PEOPLE} speakerId="p1" pinnedId={pinnedId} onPin={setPinnedId} />
    </div>
  );
}
```
