# EmojiPicker

> The emoji panel behind Add reaction and a message box's emoji button: search by shortcode, frequently used, then every group.

Import: `import { EmojiPicker } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- Inside your own popover for a message box's emoji button.
- Call rememberEmoji on a pick so the frequent row follows the person.

## Use something else when
- For a reaction under a message; the reaction bar's picker already wraps this. → `ReactionBar` ([card](reaction-bar.md))

## It replaces
- a second emoji table in the app: its search and the message box's colon autocomplete then find different emoji.

## Variants
- `EmojiPicker`: The panel alone, inside your own `Popover`; `ReactionPicker` already wraps it as a toolbar button.
- `EmojiPicker frequent`: The first row; this browser's recents padded with `QUICK_REACTIONS` by default.

## States
- Browsing (frequently used, then every group)
- Searching (results)
- No match

## Do
- Call `rememberEmoji` on a pick so the frequent row follows the person.
- Close the popover on a pick.
- Use `searchEmoji` for a `:` autocomplete in the message box, so both paths find the same emoji.

## Don't
- Store recents yourself; the panel reads this browser's.
- Ship a second emoji table beside this one.

## Accessibility
- The search field is named ("Search emoji"); Enter picks the first result and Down moves into the grid.
- Each cell is a button named by its shortcode; the arrow keys move through the grid.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| EmojiPicker | `onPick` (required) | `(emoji: string) => void` |  | Called with the chosen emoji. |
| EmojiPicker | `searchLabel` | `string` | `'Search emoji'` | The search field's name. Defaults to "Search emoji". |
| EmojiPicker | `frequent` | `string[]` |  | Your frequently used emoji. Defaults to this browser's recents padded with `QUICK_REACTIONS`. |
| EmojiPicker | `className` | `string` | `''` |  |

## Example

The code the site runs on its EmojiPicker page (`#/emoji-picker`).

```tsx
import { EmojiPicker, Surface } from '@iluisa/strata/kit';
import { useState } from 'react';

// Inside your own Popover in an app (ReactionPicker already wraps it as a toolbar button); call rememberEmoji on a pick so the frequent row follows the person.
export default function PickAReaction() {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="grid gap-2">
      <Surface flush className="w-80">
        <EmojiPicker onPick={setPicked} />
      </Surface>
      <p className="text-small text-ink-muted">{picked ? `Picked ${picked}` : 'Nothing picked yet.'}</p>
    </div>
  );
}
```
