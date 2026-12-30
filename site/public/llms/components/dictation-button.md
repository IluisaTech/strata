# DictationButton

> The microphone beside a text box: start, the take running with its level and time, then stop or cancel while the words are written.

Import: `import { DictationButton, InsertedSpanChip, useDictation, useDictationShortcut, micProblemText } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Actions.

## When to use it
- In an editor's or a message box's toolbar, driven by useDictation.
- Say why the microphone cannot be used with disabledReason, and offer the fix with reasonAction.

## Use something else when
- For a call's microphone; that is the call controls. → `CallControls` ([card](call-controls.md))

## It replaces
- a toggle button over MediaRecorder: misses the permission ask, the take limit, the processing state and the cancel.

## Variants
- `state`: `idle` (the mic), `requesting` (Allow microphone…), `listening` (red dot, level, clock, Stop), `processing` (Transcribing…), `waiting` (offline, sent when back), `error` (the sentence and its actions).
- `disabledReason`: Off here (the organization, the spend limit, another box dictating, a view-only text): the mic stays, disabled, the reason in its tip.
- `reasonAction`: With `disabledReason`: the mic opens a small panel with the reason and what to do (an owner’s settings link, Ask for more).
- `onModeChange`: A mode menu beside the mic: Clean up (default) and As said; `cleanDisabledReason` turns Clean up off with why.
- `size`: `md` beside 32 px toolbar glyphs, `sm` in a composer bar.

## States
- Ready
- Off for a reason
- Off, with an action
- Asking for the microphone
- Listening
- Listening, near the cap (amber clock)
- Push-to-talk (Release to finish)
- Transcribing
- Waiting for connection
- Failed, with Retry and Discard
- Microphone blocked, with Try again

## Do
- Drive it from `useDictation` and `useDictationShortcut`, and put the words in through the editor’s `anchor()` and `insertAt()`.
- Keep the clip on a failure and offer Retry; a dictation is never lost.
- Pass the composer’s own reason when the box cannot be written in.
- Put it at the toolbar’s end (`toolbarEnd`) or just left of Send.

## Don't
- Send a message when dictation ends: the words land in the draft to read first.
- Hide the mic for a reason the person or an owner can fix; hide it only when dictation is not deployed.
- Draw the listening state in any colour but the red dot; amber only for the clock near the cap.

## Accessibility
- One toggle named Dictate in every state (`aria-pressed` while listening), so focus and its name stay put.
- Listening, Transcribing and failures are said through the kit’s announcer (a failure assertively); the clock is a timer, not said each second.
- The key is Mod+Shift+Space, in the tip and the editor’s shortcuts; Escape cancels.
- Cancel and Dismiss are named glyph buttons.

## Functions
- `useDictation(options?: UseDictationOptions): Dictation`
- `useDictationShortcut(options: DictationShortcutOptions): void`: Listens for the dictation key on the page, for one box.
- `micProblemText(p: MicProblem): string`: The sentence for a microphone that would not start, with what to do where there is something.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| DictationButton | `state` (required) | `DictationButtonState` |  |  |
| DictationButton | `onStart` (required) | `() => void` |  |  |
| DictationButton | `onStop` (required) | `() => void` |  |  |
| DictationButton | `onCancel` (required) | `() => void` |  |  |
| DictationButton | `disabledReason` | `string` |  | Why dictation cannot start here. The mic stays, disabled, with this in its tip. |
| DictationButton | `reasonAction` | `DictationAction` |  | What the person can do about `disabledReason` (an owner's settings, Ask for more): the mic then opens a panel with both. |
| DictationButton | `level` | `number` | `0` | The input level while listening, 0–1. |
| DictationButton | `elapsed` | `number` | `0` | Seconds recorded. |
| DictationButton | `warnSeconds` | `number` | `165` | When the clock turns amber, in seconds. Default 165 (15 s before a 3:00 cap). |
| DictationButton | `processingLabel` | `string` | `'Transcribing…'` | The pill's words while the take is with the server. Default "Transcribing…". |
| DictationButton | `error` | `string` |  | `state: 'error'`: what went wrong, in a sentence. |
| DictationButton | `errorActions` | `DictationAction[]` | `[]` | `state: 'error'`: what can be done (Try again; Retry and Discard; Copy text). |
| DictationButton | `onDismiss` | `(() => void)` |  | Closes the failure pill (back to the mic). |
| DictationButton | `mode` | `'clean' \| 'raw'` | `'clean'` | The mode. With `onModeChange`, a menu beside the mic offers Clean up and As said. |
| DictationButton | `onModeChange` | `((mode: DictationMode) => void)` |  |  |
| DictationButton | `cleanDisabledReason` | `string` |  | Why Clean up is off (the organization's AI settings); As said still works. |
| DictationButton | `preparingLabel` | `string` | `'Getting speech ready on this device…'` | `state: 'preparing'`: its words. Default "Getting speech ready on this device…". |
| DictationButton | `device` | `{ checked: boolean; onChange: (on: boolean) => void; disabledReason?: string \| undefined; }` |  | Transcribing on the device instead of the server: a checked item in the menu ("Transcribe on this device"), off with `disabledReason` where the device can't, or fixed on with it where the organization keeps it there. |
| DictationButton | `onDevice` | `boolean` | `false` | The take is transcribed on the device: its pill carries a small device glyph ("On this device"). |
| DictationButton | `holding` | `boolean` | `false` | The key is held for push-to-talk: the tip says "Release to finish". |
| DictationButton | `size` | `'md' \| 'sm'` | `'md'` | `md` (default, 32 px) or `sm` (28 px), to sit with the bar's other glyph buttons. |
| DictationButton | `className` | `string` | `''` |  |
| InsertedSpanChip | `refined` (required) | `boolean` |  | The words in place are the cleaned-up ones. |
| InsertedSpanChip | `onAsSaid` (required) | `() => void` |  | Swaps in the words as spoken. |
| InsertedSpanChip | `onCleanUp` (required) | `() => void` |  | Swaps in the cleaned-up words (fetching them when there are none yet). |
| InsertedSpanChip | `onUndo` (required) | `() => void` |  | Removes the insertion. |
| InsertedSpanChip | `onClose` (required) | `() => void` |  | Called once it closes, for any reason. |
| InsertedSpanChip | `rect` (required) | `() => { left: number; top: number; bottom: number; colLeft?: number \| undefined; colRight?: number \| undefined; } \| null` |  | Where the inserted words end, in the viewport; null hides the chip. Read again on scroll and resize. |
| InsertedSpanChip | `cleanDisabledReason` | `string` |  | Why Clean up cannot run; it is then disabled with this. |
| InsertedSpanChip | `busy` | `boolean` | `false` | A swap is under way: the chip's buttons wait. |
| InsertedSpanChip | `side` | `'below' \| 'above'` | `'below'` | `below` (default) or `above` the words. |
| InsertedSpanChip | `timeout` | `number` | `8000` | How long it stays, in ms. Default 8000. |
| useDictation() | `phase` | `'error' \| 'stopped' \| 'idle' \| 'requesting' \| 'listening'` |  |  |
| useDictation() | `level` | `number` |  | The input level, 0–1, while listening. |
| useDictation() | `elapsed` | `number` |  | Seconds recorded so far. |
| useDictation() | `problem` | `MicProblem \| null` |  | Why the microphone did not start (`phase: 'error'`). |
| useDictation() | `take` | `DictationTake \| null` |  | The last take, kept until `release()`. |
| useDictation() | `others` | `boolean` |  | Another box on the page is recording. |
| useDictation() | `supported` | `boolean` |  | Whether this browser can record at all. |
| useDictation() | `recognized` | `RecognizedText` |  | The live recognizer's words for this take so far (empty without one). |
| useDictation() | `recognizerError` | `string \| null` |  | The live recognizer failed (its code); the take goes on without it. |
| useDictation() | `start` | `() => Promise<void>` |  |  |
| useDictation() | `stop` | `() => void` |  |  |
| useDictation() | `cancel` | `() => void` |  |  |
| useDictation() | `release` | `() => void` |  | Lets the kept take go (it landed, or the person discarded it). Back to idle. |
| useDictationShortcut() | `box` (required) | `RefObject<HTMLElement \| null>` |  | The box (an editor's frame, a composer). |
| useDictationShortcut() | `busy` (required) | `boolean` |  | A take is under way here (requesting or listening). |
| useDictationShortcut() | `onStart` (required) | `() => void` |  |  |
| useDictationShortcut() | `onStop` (required) | `() => void` |  |  |
| useDictationShortcut() | `onCancel` (required) | `() => void` |  |  |
| useDictationShortcut() | `enabled` | `boolean` |  | Off while dictation cannot start here (a reason is showing). Escape still cancels a take. |
| useDictationShortcut() | `onHold` | `((held: boolean) => void)` |  | Called with true while the key is held for push-to-talk (the tip then says "Release to finish"). |
| useDictationShortcut() | `holdMs` | `number` |  |  |

## Example

The code the site runs on its DictationButton page (`#/dictation-button`).

```tsx
import { DictationButton, type DictationButtonState } from '@iluisa/strata/kit';
import { useEffect, useState } from 'react';

// `useDictation` drives the state from the microphone; here a timer stands in for it, so no device is opened.
export default function StartAndStop() {
  const [state, setState] = useState<DictationButtonState>('idle');
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (state !== 'listening') return undefined;
    const id = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [state]);
  useEffect(() => {
    if (state !== 'processing') return undefined;
    const id = window.setTimeout(() => setState('idle'), 1200);
    return () => window.clearTimeout(id);
  }, [state]);
  return (
    <div className="flex items-center gap-3">
      <DictationButton
        state={state}
        elapsed={elapsed}
        level={state === 'listening' ? 0.4 : 0}
        onStart={() => { setElapsed(0); setState('listening'); }}
        onStop={() => setState('processing')}
        onCancel={() => setState('idle')}
      />
      <DictationButton state="idle" onStart={() => {}} onStop={() => {}} onCancel={() => {}} disabledReason="Allow the microphone in the browser to dictate" />
    </div>
  );
}
```
