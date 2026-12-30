# CallTranscriptPanel

> The live transcript beside a call: lines grouped by speaker run, following the newest unless you scroll back.

Import: `import { CallTranscriptPanel } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- A Transcript panel beside the stage while notes or captions run.
- Say off, paused, starting or unavailable with state and reason.

## Use something else when
- For two or three lines over the video; that is the captions overlay. → `CaptionsOverlay` ([card](captions-overlay.md))
- For a machine's output; that is a log view. → `LogView` ([card](log-view.md))

## Variants
- `state`: `on`, `starting`, `paused` (the lines so far, then Paused), `off` (with the reason and an optional start `action`), `unavailable` (with the reason).
- `note`: One line at the foot: what the live lines leave out.
- `actions`: Header buttons beside Close.

## States
- On with lines
- On, nobody spoken yet
- Starting
- Paused
- Off
- Unavailable
- Scrolled up (Jump to latest)

## Do
- Mark a line `final` once the speech service settles it.
- Give `speakerId` so two people with one name stay apart.
- Say what the live lines leave out in `note`, once.

## Don't
- Pull the reader back to the end while they read earlier lines.
- Present live lines as the record; the saved transcript is.
- Put the chat in the same panel.

## Accessibility
- A complementary landmark named "Transcript" with a named close button.
- Lines are a plain list; captions, not this panel, announce speech.
- Starting, off, unavailable and Paused are statuses.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| CallTranscriptPanel | `lines` | `TranscriptLine[]` | `[]` |  |
| CallTranscriptPanel | `state` | `'off' \| 'on' \| 'starting' \| 'unavailable' \| 'paused'` | `'on'` | Default `on`. |
| CallTranscriptPanel | `reason` | `string` |  | `off` or `unavailable`: why. |
| CallTranscriptPanel | `action` | `ReactNode` |  | `off`: a button that starts transcription, when you may. |
| CallTranscriptPanel | `note` | `ReactNode` |  | A line at the foot. |
| CallTranscriptPanel | `actions` | `ReactNode` |  | Header actions (a download, a menu). |
| CallTranscriptPanel | `onClose` | `(() => void)` |  |  |
| CallTranscriptPanel | `title` | `string` | `'Transcript'` | Default "Transcript". |
| CallTranscriptPanel | `className` | `string` | `''` |  |

## Example

The code the site runs on its CallTranscriptPanel page (`#/call-transcript-panel`).

```tsx
import { CallTranscriptPanel, type TranscriptLine } from '@iluisa/strata/kit';

const LINES: TranscriptLine[] = [
  { id: '1', speaker: 'Ada Moss', at: '10:02', text: 'The ingress change is at fifty percent.', final: true },
  { id: '2', speaker: 'Ada Moss', at: '10:02', text: 'Errors are flat so far.', final: true },
  { id: '3', speaker: 'Sam Okafor', at: '10:03', text: 'Good. Let us give it an hour, then roll the rest.', final: true },
  { id: '4', speaker: 'Lin Park', at: '10:04', text: 'I will watch the p99 graph while', final: false },
];

export default function ALiveTranscript() {
  return (
    <div className="h-96 w-80">
      <CallTranscriptPanel lines={LINES} />
    </div>
  );
}
```
