# InlineError

> The error surface at the size of a form, a card footer or a dashboard panel.

Import: `import { InlineError } from '@iluisa/strata/kit';` · Core component. · Category: Feedback and states.

## When to use it
- A save or a small read failed inside a form or a tight panel.
- Pass the thrown value; add onRetry for a small text action beside the message.

## Use something else when
- For a page or a whole region that failed to load. → `ErrorState` ([card](error-state.md))
- For a field's own validation message; use Field's error. → `Field` ([card](field.md))
- For a note that is not a failure. → `Callout` ([card](callout.md))

## Variants
- `InlineError onRetry`: A small text action beside the message.
- `InlineError className`: Takes the type scale and spacing of the layout it sits in; it has no box of its own.

## States
- message (mapped from the thrown value)
- with Retry
- Details closed
- Details open (status, code, trace id, request id, route, time, one Copy details button)

## Do
- Pass the thrown value: `setError(err)`, not `setError(err.message)`.
- Use `ErrorState` for a failed load and `InlineError` inside a form or a tight panel.
- Offer `onRetry` whenever reading again could help.

## Don't
- Draw your own line of red text.
- Put a status, a code or a trace id beside the sentence; they live in Details.

## Accessibility
- Both render `role="alert"`, so the sentence is announced when it appears.
- Details is a native `<details>` whose summary is named "Details of this failure"; the copy buttons inside are kit buttons with their own names.
- Retry in `ErrorState` is a kit button; in `InlineError` it is a native button with an accent focus ring. Glyphs are `aria-hidden`.
- Each surface claims its thrown value, so the same failure is not also read out from a toast.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| InlineError | `error` (required) | `unknown` |  | The failure to explain, usually a caught error or a failed response. The kit maps it to a sentence and a next step. |
| InlineError | `details` | `boolean` | `true` | Compact action refusals already carry their full cause. |
| InlineError | `className` | `string` | `''` | Type scale and spacing from the surrounding layout. |
| InlineError | `onRetry` | `(() => void)` |  | Rendered as a small text action beside the message when given. |
| InlineError | `retryLabel` | `string` |  | The retry button's label. Defaults to the kit's `strings.retry`. |
| InlineError | `note` | `string` |  | The caller's own word on what waits for the next step ("These files are kept until you sign in again."), said before its action. |

## Taste rules that name it
- T-18 Errors show the thrown value; no browser dialogs: Pass the caught value to `ErrorState` / `StateMessage kind="error"`. The trace id is on the error. A message literal is never the error. Never call `alert()`, `confirm()` or `prompt()` (see TASTE.md).

## Example

The code the site runs on its InlineError page (`#/inline-error`), which has 1 more.

```tsx
import { Button, Field, Input, InlineError } from '@iluisa/strata/kit';

export default function InAForm() {
  return (
    <form className="page-content-read space-y-3" onSubmit={(e) => e.preventDefault()}>
      <Field label="Bucket name" htmlFor="bucket-name">
        <Input id="bucket-name" defaultValue="payments" />
      </Field>
      <InlineError error={new Error('A bucket with that name already exists.')} />
      <Button variant="primary" type="submit">Create bucket</Button>
    </form>
  );
}
```
