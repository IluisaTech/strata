# ShareStage

> A presenter's screen or a live file on the stage, named for who shares it, with follow, let-others-edit and the people in a strip.

Import: `import { ShareStage } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Layout and containers.

## When to use it
- Someone shares a screen or a document, diagram or board in a call.
- Draw the file's live content in content; the stage frames it.
- Offer onShareWithThem when some people cannot open the file.

## Use something else when
- For a call with no share; that is the call grid. → `CallGrid` ([card](call-grid.md))

## Variants
- `screen`: A shared screen, drawn whole. "Sam is presenting"; your own share says "You're presenting" with Stop sharing and a small preview.
- `content + file`: A live file: the bar names it ("Q3 plan · Doc · Shared by Sam"). Viewers follow or look around; the presenter lets others edit, sees who cannot open it, and stops sharing.
- `pinnedId`: A person on the stage instead; the share becomes the first filmstrip slot, a button that swaps back. A live file stays mounted while hidden.

## States
- Someone else presenting a screen
- You presenting a screen
- Live file, viewer following
- Live file, viewer looking around (Back to Sam)
- Live file, presenter with Let others edit
- Presenter with people who cannot open the file
- A person pinned over the share
- Rail at 1100px and wider, strip below
- More people than the strip holds (+N)

## Do
- Mount the real editor in `content` for a live file, one per viewer, and sync the follow position yourself.
- Keep the share mounted while a person is pinned; the stage hides it, so the editor keeps its place.
- Pass `noAccessCount` and `onShareWithThem` so the presenter can fix access without leaving the call.

## Don't
- Stream a picture of a file that everyone could open live.
- Show your own screen full size to yourself.
- Hide the follow control; a viewer must always find the way back to the presenter.

## Accessibility
- A region named by `label`; the filmstrip is a list named "Everyone in the call".
- Following, Stop following, Back to Sam, Let others edit and Stop sharing are named buttons and a switch, in the bar's reading order.
- The swap back is a button named for what it shows ("Show Q3 plan", "Show Sam's screen").

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| ShareStage | `label` (required) | `string` |  | The region's name ("Weekly infra review, presenting"). |
| ShareStage | `presenter` (required) | `Pick<CallParticipant, 'name' \| 'id' \| 'isLocal'>` |  | Who shares. `isLocal` makes it your own share (the presenter's bar). |
| ShareStage | `participants` (required) | `CallParticipant[]` |  | Everyone else in the call, for the filmstrip. |
| ShareStage | `screen` | `CallParticipant \| null` |  | A shared screen (`isScreen`). Pass this or `content`. |
| ShareStage | `content` | `ReactNode` |  | A live Iluisa file: the editor the app mounts. Pass with `file`. |
| ShareStage | `file` | `SharedFile` |  | The live file's kind, name and place. |
| ShareStage | `pinnedId` | `string \| null` |  | A person pinned onto the stage in place of the share; null puts the share back. |
| ShareStage | `onPin` | `((id: string \| null) => void)` |  | Shows a pin button on each filmstrip tile, and the swap back. Called with the id, or null. |
| ShareStage | `speakerId` | `string \| null` |  | Whoever speaks now: first in the filmstrip after the spotlighted. |
| ShareStage | `spotlightIds` | `string[]` | `[]` | Spotlighted for everyone, first in the filmstrip. |
| ShareStage | `onStop` | `(() => void)` |  | Your own share: Stop sharing (a screen or a file; one word for both). |
| ShareStage | `following` | `boolean` | `true` | A viewer of a live file: whether their view follows the presenter's. |
| ShareStage | `onFollowChange` | `((following: boolean) => void)` |  | A viewer: follows the presenter again, or stops following. Without it there is no follow control. |
| ShareStage | `othersCanEdit` | `boolean` | `false` | The presenter of a live file: whether others can edit it, not only watch. |
| ShareStage | `onOthersCanEditChange` | `((on: boolean) => void)` |  | The presenter: turns editing for others on or off. Without it there is no switch. |
| ShareStage | `noAccessCount` | `number` | `0` | The presenter: how many in the call cannot open the file. |
| ShareStage | `onShareWithThem` | `(() => void)` |  | The presenter: shares the file with them. |
| ShareStage | `stripSize` | `number` | `6` | Tiles in the filmstrip before "+N" at the bottom. Default 6; the rail scrolls. |
| ShareStage | `className` | `string` | `''` |  |

## Example

The code the site runs on its ShareStage page (`#/share-stage`).

```tsx
import { ShareStage, type CallParticipant } from '@iluisa/strata/kit';
import { useState } from 'react';

const PEOPLE: CallParticipant[] = [
  { id: 'p1', name: 'Ada Moss', cameraOff: true },
  { id: 'p2', name: 'Sam Okafor', cameraOff: true, muted: true },
  { id: 'p3', name: 'Lin Park', cameraOff: true },
];

// The shared file's live content is yours to draw (`content`); the stage frames it, names the presenter and keeps the people in a strip.
export default function SharingADocument() {
  const [following, setFollowing] = useState(true);
  return (
    <div className="h-96">
      <ShareStage
        label="Huddle in #infra"
        presenter={{ id: 'p1', name: 'Ada Moss' }}
        participants={PEOPLE}
        file={{ id: 'f1', name: 'Rollout plan', kind: 'doc' }}
        following={following}
        onFollowChange={setFollowing}
        content={(
          <div className="space-y-2 p-6 text-sm text-ink">
            <p className="font-semibold">Rollout plan</p>
            <p className="text-ink-muted">Ingress change to 50% of regions, then all after an hour of flat errors.</p>
          </div>
        )}
      />
    </div>
  );
}
```
