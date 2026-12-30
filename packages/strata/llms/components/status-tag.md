# StatusTag

> What state a thing is in: a dot and a word, both from the one status map.

Import: `import { StatusTag, StatusDot } from '@iluisa/strata/kit';` · Core component. · Category: Status.

## When to use it
- Show a state (running, failed, pending) anywhere: a row, a heading, a sentence.
- Pass a state from status.ts; the word and the tone come with it. A new word goes into status.ts, never into a screen.
- Use StatusDot alone only where the word is already beside it.

## Use something else when
- For what a thing is (a kind, a protocol), not its state. → `TypeTag` ([card](type-tag.md))
- For a set counted by state. → `StatusBar` ([card](status-bar.md))
- For every unit of a set, each in its state. → `UnitGrid` ([card](unit-grid.md))
- For how much of a limit is used. → `Meter` ([card](meter.md))

## It replaces
- TONE_TEXT / TONE_DOT: tone by hand; read statusOf() and draw StatusTag.
- Local *Badge / *Chip / *Pill functions: a state is StatusTag, a kind is TypeTag.
- Local tone or dot maps: the one map is the kit's STATUS.

## Variants
- `StatusTag (ink word, toned dot)`: The word is ink at the body weight and the dot alone carries the tone, so a column of states reads as text, not as a column of colours.
- `StatusTag state`: A state from `STATUS`; a server string goes through `statusOf()` first, which answers `unknown` for anything unseen.
- `StatusTag label`: Better words for this one place ("2 of 3 running"); the tone stays the state's.
- `StatusTag spinning`: A halo pings out from the dot while the state is in motion; the dot itself stays at full strength, so a still frame never catches it pale.
- `StatusDot state | tone`: The dot alone: a legend key or a row that says the state in words beside it. `state` takes the state's tone; `tone` is for a legend whose keys are tones. `label` names it when nothing beside it does; `inline` centres it in running text; `size="md"` is 8 px.

## States
- success
- info (in motion)
- warning (needs a person)
- danger (broke)
- neutral (a state, not a failure: disabled, archived, off)
- spinning

## Do
- Pass a state, and let the map choose the word and the tone.
- Run a server string through `statusOf()` before it reaches `state`.
- Use `TypeTag` for a kind and `StatusTag` for a condition, never the other way round.

## Don't
- Draw a status as a filled pill, a ring or uppercase text; `count` in `@iluisa/strata/rails` counts badge markup.
- Pick a tone for a word; "Disabled" is neutral everywhere. One colour per state word: Running is info in a header, a lens and a replica grid alike.
- Draw a tinted capsule for a run's state; `RunHeader` draws the same dot and word.
- Draw a local dot span from `TONE_DOT`; `StatusDot` is the dot on its own.
- Hand-roll a bare "×" beside a tag; pass `onRemove` and `removeLabel`.

## Accessibility
- The state is in the word, never in colour alone; the dot is `aria-hidden`.
- `StatusDot` is `aria-hidden` unless `label` names it (`role="img"`); give it a label only when no word beside it says the state.
- `title` on either is a mouse-only hint; do not put information there that is not also in the text.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| StatusTag | `state` (required) | `'disabled' \| 'info' \| 'required' \| 'ready' \| 'error' \| 'default' \| 'off' \| 'none' \| 'on' \| 'active' \| 'enabled' \| 'ok' \| 'healthy' \| 'succeeded' \| 'complete'…` |  | The kit state. It picks both the word and the dot's tone; pass a server string through `statusOf()` first. |
| StatusTag | `label` | `ReactNode` |  | Better words than the map's, for this one place. The tone is the state's. |
| StatusTag | `spinning` | `boolean` | `false` | Draws a halo pinging out from the dot, for a state that is in motion. The dot itself stays at full strength. No animation under reduced motion. |
| StatusTag | `title` | `string` |  | The native tooltip on the tag, such as the full time or reason behind the state. |
| StatusTag | `className` | `string` | `''` |  |
| StatusTag | `inline` | `boolean` | `false` | The tag as running text inside a sentence: no box and no size of its own, so the word takes the line's type and sits on its baseline. The default tag is an `inline-flex` box at `text-xs`, which reads small and high inside a line of body text. The word keeps its capital, since an inline tag often starts its phrase ("Overdue", "Needs attention · …"). |
| StatusTag | `midSentence` | `boolean` | `false` | With `inline`, the tag sits mid-sentence, so the state's own word is lowercased ("is running on 3 nodes"). A `label` is kept as given. |
| StatusTag | `hollow` | `boolean` | `false` | For a thing that has not begun yet: the dot is an outline in the state's tone, so "Not started" never reads as the same grey dot as an ending ("Finished", "Stopped"). |
| StatusDot | `state` | `'disabled' \| 'info' \| 'required' \| 'ready' \| 'error' \| 'default' \| 'off' \| 'none' \| 'on' \| 'active' \| 'enabled' \| 'ok' \| 'healthy' \| 'succeeded' \| 'complete'…` |  | A kit state; the dot takes its tone. |
| StatusDot | `tone` | `'danger' \| 'success' \| 'warning' \| 'info' \| 'neutral' \| 'violet'` |  | A tone, when there is no state (a legend key). `state` wins. |
| StatusDot | `label` | `string` |  | Names the dot (`role="img"`) when no word beside it says the state. |
| StatusDot | `size` | `'sm' \| 'md'` | `'sm'` | `sm` 6 px (beside 12–13 px text), `md` 8 px (beside a heading or a 14 px line). |
| StatusDot | `inline` | `boolean` | `false` | Sits in running text: nudged up 1 px so it centres on the x-height. |
| StatusDot | `className` | `string` | `''` |  |

## Taste rules that name it
- T-02 Green means status, and only status: The accent is neutral: ink on light, silver on dark. Green appears only on a status (healthy, success, ok, ready). A button, a link, a heading, a kind tag or decoration is never green. Branding greens are neutralised. Category colours in charts are allowed (T-48).
- T-04 A status takes its colour from the one map: States are shown with `StatusTag state="…"`, which reads `STATUS` and `statusOf()`. A screen never picks a tone for a state, and never keeps a local tone map. A new word goes into `status.ts`, never into a screen.
- T-15 No hand-built chrome: A bordered box is a `Surface`. A tag or badge is a `StatusTag` (a state) or a `TypeTag` (a kind). Never define a local `*Badge`, `*Chip` or `*Pill` that draws its own chrome.
- T-40 Mark example data once: Mark example or sample data once per panel with a tag, not in every sentence.

## Example

The code the site runs on its StatusTag page (`#/status-tag`), which has 3 more.

```tsx
import { StatusTag } from '@iluisa/strata/kit';

export default function WorkingAndCustomLabel() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <StatusTag state="running" spinning />
      <StatusTag state="degraded" label="2 of 3 running" />
      <StatusTag state="queued" hollow />
    </div>
  );
}
```
