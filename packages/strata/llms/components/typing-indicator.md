# TypingIndicator

> The quiet line under a message box that says who is typing; it holds its height, and can say a connection state when nobody types.

Import: `import { TypingIndicator } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Feedback and states.

## When to use it
- Under a message box, in its column.
- Use fallback for "Reconnecting…" while the socket is down.

## Use something else when
- For a page-level connection problem; that is a callout. → `Callout` ([card](callout.md))

## Variants
- `TypingIndicator names`: The display names of the people typing, never you.
- `TypingIndicator fallback`: What the line says when nobody types: a connection state ("Reconnecting…") or nothing.

## States
- Empty (holds its height)
- One person
- Two people
- Three or more
- Fallback text

## Do
- Drop a name a few seconds after its last typing signal.
- Use the fallback for the connection state, where the person is looking.
- Keep it under the message box, in the box's column.

## Don't
- Show your own name.
- Put it in the timeline as a fake message.
- Animate the dots when the person asks for reduced motion; they hold still then.

## Accessibility
- The line is `role="status"` and polite, so a change is read once without interrupting.
- The dots are hidden from assistive technology; the sentence carries it.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| TypingIndicator | `names` (required) | `string[]` |  | The names of the people (or agents) typing now, without you. |
| TypingIndicator | `fallback` | `ReactNode` |  | What the line says while nobody is typing ("Reconnecting…"). |
| TypingIndicator | `className` | `string` | `''` |  |

## Example

The code the site runs on its TypingIndicator page (`#/typing-indicator`).

```tsx
import { SegmentedControl, TypingIndicator } from '@iluisa/strata/kit';
import { useState } from 'react';

const CASES: Record<string, string[]> = { none: [], one: ['Ada Moss'], two: ['Ada Moss', 'Lee Wong'], many: ['Ada', 'Lee', 'Ines'] };

export default function UnderAMessageBox() {
  const [who, setWho] = useState('one');
  return (
    <div className="grid gap-3">
      <SegmentedControl label="Who is typing" value={who} onChange={setWho}
        segments={[{ value: 'none', label: 'Nobody' }, { value: 'one', label: 'One' }, { value: 'two', label: 'Two' }, { value: 'many', label: 'Three' }]} />
      <TypingIndicator names={CASES[who]} fallback={who === 'none' ? 'Reconnecting…' : undefined} />
    </div>
  );
}
```
