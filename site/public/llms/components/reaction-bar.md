# ReactionBar

> The emoji counts under a message, each a toggle for your own, with an add-reaction menu.

Import: `import { ReactionBar, ReactionPicker } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Actions.

## When to use it
- Under a message or a comment that takes reactions.
- Put a ReactionPicker in the message toolbar so a first reaction is one click.
- Apply toggleReaction on click before the server answers.

## Use something else when
- For a choice that changes state ("Approve"); that is a button. → `Button` ([card](button.md))

## Variants
- `ReactionBar`: The counts under a message, in the order they were first added, with an add button at the end.
- `ReactionBar choices`: An add menu at the end with these emoji; unset, no menu (the toolbar's `ReactionPicker` opens the full `EmojiPicker`).
- `ReactionPicker`: The add-reaction button alone, for a message toolbar.

## States
- None (nothing renders but the picker where you place it)
- Counts (yours pressed)
- Disabled (read-only or not a member)

## Do
- Apply `toggleReaction` on click and reconcile with the server's answer.
- Pass `who` so the count says whose reactions it holds.
- Put a `ReactionPicker` in the message tools as well, so a first reaction is one click.

## Don't
- Show a count of zero.
- Colour your own reactions in the accent; the pressed state is the neutral fill.
- Let a reaction toggle with no keyboard path.

## Accessibility
- The bar is a `role="group"` named "Reactions"; each count is a button with `aria-pressed` and a name like "👍 3: Ada, Lin (you)".
- The picker is the `EmojiPicker` panel in a `Popover`, or with `choices` a `Menu` whose items are named by their emoji.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| ReactionBar | `reactions` (required) | `ReactionCount[]` |  | The reactions so far, in the order they were first added. Empty draws nothing unless `choices` is set. |
| ReactionBar | `onToggle` (required) | `(emoji: string) => void` |  | Called with the emoji pressed or picked: add yours, or take it back when `mine`. |
| ReactionBar | `choices` | `string[]` |  | Draws the "Add reaction" menu at the end with these choices. Unset, no menu (the toolbar has one). |
| ReactionBar | `disabled` | `boolean` | `false` | Read-only: the counts show, nothing toggles (you can read the conversation but not post). |
| ReactionBar | `className` | `string` | `''` |  |
| ReactionPicker | `onPick` (required) | `(emoji: string) => void` |  | Called with the chosen emoji. |
| ReactionPicker | `choices` | `string[]` |  | Only these emoji, as a one-row menu. Unset, the full picker (search, recents, every emoji). |
| ReactionPicker | `disabled` | `boolean` | `false` |  |
| ReactionPicker | `label` | `string` | `'Add reaction'` | The trigger's name. Defaults to "Add reaction". |

## Example

The code the site runs on its ReactionBar page (`#/reaction-bar`).

```tsx
import { ReactionBar, type ReactionCount } from '@iluisa/strata/kit';
import { useState } from 'react';

/** Your reaction added or taken back (the kit's `toggleReaction` does the same). */
function toggle(list: ReactionCount[], emoji: string): ReactionCount[] {
  const mine = list.find((r) => r.emoji === emoji);
  if (!mine) return [...list, { emoji, count: 1, mine: true }];
  return list
    .map((r) => (r.emoji === emoji ? { ...r, mine: !r.mine, count: r.count + (r.mine ? -1 : 1) } : r))
    .filter((r) => r.count > 0);
}

export default function ReactionsUnderAMessage() {
  const [reactions, setReactions] = useState<ReactionCount[]>([
    { emoji: '🎉', count: 4, mine: true, who: 'Ada Moss, Lee Wong, Ines Ruiz' },
    { emoji: '👀', count: 1, who: 'Tomas Berg' },
  ]);
  return <ReactionBar reactions={reactions} choices={['👍', '🎉', '👀', '✅']} onToggle={(e) => setReactions((r) => toggle(r, e))} />;
}
```
