# Callout

> One sentence about the whole surface, in a tone, on an evenly framed panel with a light tint.

Import: `import { Callout } from '@iluisa/strata/kit';` · Core component. · Category: Feedback and states.

## When to use it
- A fact the reader should know before acting on the page: a limit, a consequence, a change.
- Choose the tone for what the reader should make of it.
- One per page, one sentence; put more behind a disclosure.

## Use something else when
- For a feature the reader cannot use here. → `StateMessage` ([card](state-message.md))
- For a failed load or a failed action. → `InlineError` ([card](inline-error.md))
- For a state of one thing. → `StatusTag` ([card](status-tag.md))

## Variants
- `variant="rule"`: Deprecated: draws the same panel as `box`. Leave `variant` out.
- `tone="neutral"`: The rule is the faint ink, visible on both themes' panels.
- `tone`: success, warning, danger, info or neutral (the default): what the reader should make of the sentence.
- `icon`: A leading glyph in the tone's ink.
- `onDismiss`: A note the reader may close; draws a ghost icon button named "Dismiss".

## States
- neutral
- info
- success
- warning
- danger
- dismissible

## Do
- Keep it to one sentence about the whole surface.
- Choose the tone for what the reader should do, as a status does.
- Put a limitation or detail behind a `Disclosure` instead of a second sentence.

## Don't
- Use it for a failed load or a failed action; those are `ErrorState` and a toast.
- Stack several callouts on one page.
- Tint the whole background; the tone is on one edge.

## Accessibility
- It has no live-region role; it is read in document order, so a callout that appears later is not announced.
- The dismiss is a kit icon button with `aria-label="Dismiss"`.
- The `icon` is not hidden automatically; pass an `aria-hidden` glyph.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Callout | `children` (required) | `ReactNode` |  | The message, in muted body text under the title. |
| Callout | `tone` | `'danger' \| 'success' \| 'warning' \| 'info' \| 'neutral' \| 'violet'` | `'neutral'` | The colour of the icon or dot: `success`, `danger`, `warning`, `info`, `violet` or `neutral` (default, no dot). |
| Callout | `variant` | `'box' \| 'rule'` |  | `rule` is deprecated and draws the same panel as `box`; the value stays so callers keep compiling. |
| Callout | `icon` | `ReactNode` |  | A leading glyph, drawn in the tone's colour. |
| Callout | `title` | `ReactNode` |  | A short bold first line: what happened, before why. |
| Callout | `onDismiss` | `(() => void)` |  | Shows a Dismiss icon button at the top right, which calls this. Omit it for a callout that stays. |
| Callout | `className` | `string` | `''` |  |

## Taste rules that name it
- T-38 Empty states teach the next step: An empty region renders `StateMessage` (or the component's `state="empty"`) inside its frame. It says what is missing, why, who can fix it, and offers one action. A filtered empty offers "Clear filters". A can't-use-this-here state is `kind="denied" | "unconfigured" | "off"`, never a `Callout`.

## Example

The code the site runs on its Callout page (`#/callout`), which has 2 more.

```tsx
import { Callout } from '@iluisa/strata/kit';

export default function Tones() {
  return (
    <div className="page-content-read space-y-2">
      <Callout>Changes apply to new runs only.</Callout>
      <Callout tone="info">This environment sleeps after 30 minutes without requests.</Callout>
      <Callout tone="warning">The certificate expires in 6 days.</Callout>
      <Callout tone="danger">Deleting the organization removes every repository in it.</Callout>
      <Callout tone="success">The domain is verified.</Callout>
    </div>
  );
}
```
