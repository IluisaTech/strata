# CaptionsOverlay

> Live captions along the foot of the stage: the last few lines, each with its speaker, the line still being said drawn lighter.

Import: `import { CaptionsOverlay } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Feedback and states.

## When to use it
- Over the call stage while captions are on.
- Say starting, unavailable or error with state, and offer onRetry.

## Use something else when
- For the whole conversation to read back; that is the transcript panel. → `CallTranscriptPanel` ([card](call-transcript-panel.md))

## Variants
- `state`: `on`, `starting`, `unavailable` (with the reason), `error` (with Try again).
- `max`: How many lines show; 3 by default.

## States
- On with lines
- On, nobody speaking yet
- Starting
- Unavailable
- Error

## Do
- Mark a line `final` once the speech service settles it.
- Place it over the stage's foot, clear of the name plates.
- Let each person turn captions on for themselves.

## Don't
- Announce partial words to screen readers.
- Cover the controls or a shared screen's middle.
- Keep more than a few lines; the transcript belongs elsewhere.

## Accessibility
- Settled lines go to a polite log named "Captions", one at a time.
- The drawn lines are hidden from screen readers, so nothing is said twice.
- Starting and unavailable are statuses; an error is an alert.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| CaptionsOverlay | `state` | `'error' \| 'on' \| 'starting' \| 'unavailable'` | `'on'` | Default `on`. |
| CaptionsOverlay | `lines` | `CaptionLine[]` | `[]` | The lines, oldest first. Only the last `max` show. |
| CaptionsOverlay | `max` | `number` | `3` | How many lines show. Default 3. |
| CaptionsOverlay | `reason` | `string` |  | `unavailable` or `error`: why. |
| CaptionsOverlay | `onRetry` | `(() => void)` |  | `error`: starts captions again. |
| CaptionsOverlay | `className` | `string` | `''` |  |

## Example

The code the site runs on its CaptionsOverlay page (`#/captions-overlay`).

```tsx
import { CaptionsOverlay, type CaptionLine } from '@iluisa/strata/kit';

const LINES: CaptionLine[] = [
  { id: '1', speaker: 'Ada Moss', text: 'Errors are flat at fifty percent.', final: true },
  { id: '2', speaker: 'Sam Okafor', text: 'Then let us take it to every region after', final: false },
];

// The overlay places nothing itself: put it along the foot of your positioned stage.
export default function LiveCaptionsOverTheStage() {
  return (
    <div className="relative h-56 rounded-lg bg-sunken">
      <div className="absolute inset-x-0 bottom-3">
        <CaptionsOverlay lines={LINES} />
      </div>
    </div>
  );
}
```
