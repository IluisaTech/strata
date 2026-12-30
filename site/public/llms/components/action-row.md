# ActionRow

> A list row that opens something, with its own small actions beside the target (Open and Unpin), never inside it.

Import: `import { ActionRow } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Data display.

## When to use it
- A list of pinned, saved or recent items where each row opens and has one or two actions of its own.

## Use something else when
- For a row with many actions; give it a row menu. → `Menu` ([card](menu.md))
- For a plain list of links or facts. → `List` ([card](list.md))

## It replaces
- a button inside a clickable card: nested interactive content; ActionRow keeps the target and its actions as siblings.

## Variants
- `ActionRow href`: The row opens a page in the app, through the kit's router link.
- `ActionRow onOpen`: The row opens something in place: a panel, a jump in the list.
- `ActionRow actions (with icon)`: A quiet icon button named by its label, as in a dock of pinned or saved items.
- `ActionRow actions (no icon)`: A small text button, when the verb needs to be read ("Restore").
- `ActionRow selected`: The row is the one open now.

## States
- Default
- Hover (the row fill)
- Focus (a ring inside the target, or on the action)
- Selected
- Action disabled

## Do
- Keep the actions to one or two; more belong in a row menu.
- Name each action with a verb.
- Give `openLabel` when the content does not say what opening does.

## Don't
- Put a button inside the row's content: it would sit inside the target.
- Show the actions only on hover; touch and keyboard users would never find them.

## Accessibility
- The target and each action are separate Tab stops; a click on an action never opens the row.
- An icon action is named by its label and shows it as a tooltip.
- A selected row sets `aria-current` on its target.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| ActionRow | `children` (required) | `ReactNode` |  | What the row shows: its title and facts. All of it is the target. |
| ActionRow | `href` | `string` |  | Opens a path in the app (the kit's router link). Give this or `onOpen`. |
| ActionRow | `onOpen` | `(() => void)` |  | Opens it in place (a panel, a jump in the list). Give this or `href`. |
| ActionRow | `openLabel` | `string` |  | The target's accessible name, when the content reads poorly on its own. It must contain the words the row shows (label in name), so start it with them. |
| ActionRow | `actions` | `readonly RowAction[]` | `[]` | The row's own actions, drawn after the target. |
| ActionRow | `selected` | `boolean` | `false` | The row is the current one (`aria-current`) and takes the selection tint. |
| ActionRow | `className` | `string` | `''` |  |

## Example

The code the site runs on its ActionRow page (`#/action-row`).

```tsx
import { useState } from 'react';
import { PinOff } from 'lucide-react';
import { ActionRow } from '@iluisa/strata/kit';

const PINS = [
  { id: 'a', who: 'Lee Wong', text: 'The release is out; notes are in the channel topic.' },
  { id: 'b', who: 'Sam Ortiz', text: 'Standup moves to 10:30 on Fridays.' },
];

export default function Pinned() {
  const [pins, setPins] = useState(PINS);
  const [open, setOpen] = useState('a');
  return (
    <div className="grid gap-0.5">
      {pins.map((p) => (
        <ActionRow
          key={p.id}
          selected={open === p.id}
          onOpen={() => setOpen(p.id)}
          actions={[{ label: 'Unpin', icon: <PinOff size={16} aria-hidden />, onAction: () => setPins((xs) => xs.filter((x) => x.id !== p.id)) }]}
        >
          <span className="block font-medium">{p.who}</span>
          <span className="block truncate text-ink-muted">{p.text}</span>
        </ActionRow>
      ))}
    </div>
  );
}
```
