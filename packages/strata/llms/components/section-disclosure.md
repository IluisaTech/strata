# SectionDisclosure

> Optional detail behind a titled toggle; closed content is unmounted, so its reads start when it opens.

Import: `import { SectionDisclosure, DisclosureToggle } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Layout and containers.

## When to use it
- Diagnostics, history or occasional management, after the task and its next action.
- Title it with what is inside: "Build diagnostics", "Advanced settings".
- Use DisclosureToggle for content you place yourself ("2 more settings").

## Use something else when
- Never hide required inputs or a known failure inside it. → `Callout` ([card](callout.md))
- For views of one object. → `Tabs` ([card](tabs.md))
- For the paragraph behind a page's one sentence, with no section around it. → `Disclosure` ([card](disclosure.md))

## It replaces
- `DisclosureToggle`: the same toggle without the section; shown above.
- `DisclosureChevron`: the chevron alone, for a <summary> nothing else can serve.
- A hand-built toggle with a trailing "⌄": reads as a dropdown next to selects.

## Variants

### SectionDisclosure
- `defaultOpen`: Starts open, uncontrolled.
- `open + onOpenChange`: Controlled, when the open state lives in the URL or a parent.
- `DisclosureToggle`: The toggle alone (controlled `open`), for content the caller places: "2 more settings" in a form, a picker under a "Where" row. Pass `aria-controls`.
- `DisclosureToggle dense`: No 36px minimum height, for a summary row inside a dense list (a tool-call row, an activity line).

### DisclosureChevron
- `DisclosureChevron + DISCLOSURE_LABEL`: For a `<summary>` none of the components can serve; without `open` the chevron follows its own `<details>`.

## States
- closed (content unmounted)
- open (content mounted)
- focus-visible (accent ring)

## Do
- Put diagnostics, history or occasional management after the outcome and its next action.
- Title it with what is inside: "Delivery attempts", "Advanced settings".
- Let the content fetch on mount, so a closed section costs nothing.
- Use these for every disclosure, so the chevron leads in the same place everywhere.

## Don't
- Hide required inputs or a known failure inside it.
- Hide the page's destructive management behind it as its only home without a heading that says so.
- Expect state inside it to survive closing; closing unmounts it.
- Hand-build a toggle with a trailing "⌄": next to selects it reads as a dropdown.

## Accessibility
- The toggle is a native button with `aria-expanded` and `aria-controls` pointing at the content region, which is `hidden` while closed.
- The chevron is `aria-hidden`; its turn animates only under `motion-safe`.
- It is a `<section>` but carries no accessible name of its own; the button text is the title.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| SectionDisclosure | `title` (required) | `string` |  | The toggle's label. |
| SectionDisclosure | `children` (required) | `ReactNode` |  | The content shown when open. It is not mounted while closed, so its reads do not start. |
| SectionDisclosure | `hang` | `boolean` |  | No effect: the chevron's ink sits on the content edge at every width. Accepted so callers that pass it compile. |
| SectionDisclosure | `open` | `boolean` |  | Controls the open state. Leave unset to let the section keep its own state from `defaultOpen`. |
| SectionDisclosure | `onOpenChange` | `((open: boolean) => void)` |  | Called with the next value whenever the toggle is clicked, controlled or not. |
| SectionDisclosure | `defaultOpen` | `boolean` | `false` | Whether an uncontrolled section starts open. Default `false`. |
| SectionDisclosure | `className` | `string` | `''` |  |
| DisclosureToggle | `open` (required) | `boolean` |  | Whether the content is open; sets `aria-expanded` and turns the chevron. The toggle is always controlled. |
| DisclosureToggle | `children` (required) | `ReactNode` |  | The label, drawn after the chevron. |
| DisclosureToggle | `onOpenChange` | `((open: boolean) => void)` |  | Called with the next value on click, unless an `onClick` handler called `preventDefault()`. |
| DisclosureToggle | `quiet` | `boolean` | `false` | Draws the quiet label (regular weight, muted, on the row's baseline) for a toggle that sits in an action row ("Logs" beside Redeploy), so it never outweighs the actions beside it. Default: the section-head label. |
| DisclosureToggle | `dense` | `boolean` | `false` | No 36px minimum height: the toggle is as tall as its label, for a summary row inside a dense list (a tool-call row, an activity line). Default `false`. |

## Taste rules that name it
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).

## Example

The code the site runs on its SectionDisclosure page (`#/section-disclosure`), which has 2 more.

```tsx
import { KeyValue, KeyValues, SectionDisclosure } from '@iluisa/strata/kit';

export default function ClosedUntilRequested() {
  return (
    <SectionDisclosure title="Build diagnostics">
      <KeyValues>
        <KeyValue label="Runner">Shared runner</KeyValue>
        <KeyValue label="Queue time">12 seconds</KeyValue>
      </KeyValues>
    </SectionDisclosure>
  );
}
```
