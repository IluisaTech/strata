# Progress

> How far along a piece of work is: a bar or a spinner, determinate with a value, with time left.

Import: `import { Progress } from '@iluisa/strata/kit';` · Core component. · Category: Feedback and states.

## When to use it
- A build, an import, a migration: work that can say how far it is.
- shape="spinner" in a control's own place, where a bar does not fit.

## Use something else when
- For data loading; pass the component state="loading". → `AsyncRegion` ([card](async-region.md))
- For an amount of a limit. → `Meter` ([card](meter.md))

## It replaces
- `TransferProgress`: folded in 0.2.0: value and eta (kept for uploads until Progress draws the storage phase).
- Local spinners: one motion, off under reduced motion.

## Variants
- `value`: Percent done (0–100); absent, the bar is indeterminate.
- `shape="bar"`: A region or a row: a build, a migration, an import.
- `shape="spinner"`: A control's own place, where a bar does not fit.
- `eta`: Time left as words ("about 2 min left").

## States
- determinate
- indeterminate
- with label and eta
- reduced motion (no animation)

## Do
- Name the work with `label`; it is the progressbar's name.
- Show a value when the work can say how far it is.
- Let a loading region draw its placeholder; the clock adds Progress after three seconds.

## Don't
- Draw a spinner where data is loading; pass the component `state="loading"`.
- Use it for an amount of a limit; that is a `Meter`.

## Accessibility
- `role="progressbar"` with `aria-valuenow`/`aria-valuetext` when determinate, and only a name when not.
- Under `prefers-reduced-motion` the bar and spinner do not move.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Progress | `value` | `number` |  | Percent done, 0–100. Absent: indeterminate. |
| Progress | `shape` | `'bar' \| 'spinner'` | `'bar'` | `bar` (default) for a region or a row; `spinner` for a control's own place. |
| Progress | `label` | `string` |  | What is under way, for assistive technology and (on a bar) above it: "Building image". |
| Progress | `eta` | `string` |  | Time left, as words ("about 2 min left"), set after the label. |
| Progress | `hideLabel` | `boolean` | `false` | Hide the label above a bar (it still names the progressbar). |
| Progress | `className` | `string` | `''` |  |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-39 The kit draws loading, on the kit clock: Nothing is shown for the first second of a load. A placeholder, once shown, is held for at least 400 ms. After 3 s, progress appears. After 10 s, the load moves to the background. A refetch never shows skeletons. Never write a hand spinner or `animate-pulse`; use `Progress`, `Button busy` or the component's `state`.

## Example

The code the site runs on its Progress page (`#/progress`).

```tsx
import { Progress } from '@iluisa/strata/kit';

export default function BarAndSpinner() {
  return (
    <div className="page-content-read grid grid-cols-2 gap-x-10 gap-y-6">
      <Progress label="Importing repository" value={42} eta="about 2 min left" />
      <Progress label="Waiting for a node" />
      <Progress label="Pulling image" shape="spinner" />
      <Progress label="Uploading weights" value={88} shape="spinner" />
    </div>
  );
}
```
