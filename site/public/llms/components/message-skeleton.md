# MessageSkeleton

> Placeholder messages the shape of real ones, for the first load of a conversation.

Import: `import { MessageSkeleton } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Feedback and states.

## When to use it
- The first load of a channel or a thread, in place of the message list.
- Fewer rows in a narrow panel.

## Use something else when
- For a table or a list; that is a skeleton. → `skeleton` ([card](skeleton.md))

## Variants
- `MessageSkeleton`: The first load of a conversation, in place of the `MessageList`.
- `MessageSkeleton rows`: Fewer rows in a thread panel or a search result (2–3).

## States
- Loading (busy, announced once; the bars pulse, still under reduced motion)

## Do
- Show it only for the first load; later loads keep the messages and show progress at the edge.
- Match the rows to the space: four in a channel, two in a thread.
- Replace it with the list in one step when the messages arrive.

## Don't
- Show it for a few hundred milliseconds of a fast load; a quick load can show nothing.
- Keep it up after a failure; show the error with a retry.

## Accessibility
- The region is `aria-busy` with one visually hidden status ("Loading messages…"); the shapes are hidden from assistive technology.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| MessageSkeleton | `rows` | `number` | `4` | How many placeholder messages to draw. Defaults to 4. |
| MessageSkeleton | `label` | `string` | `'Loading messages…'` | What a screen reader hears. Defaults to "Loading messages…". |
| MessageSkeleton | `className` | `string` | `''` |  |

## Example

The code the site runs on its MessageSkeleton page (`#/message-skeleton`).

```tsx
import { MessageSkeleton } from '@iluisa/strata/kit';

export default function FirstLoad() {
  return <div className="-mx-6"><MessageSkeleton rows={3} /></div>;
}
```
