# PresenceDot

> Whether a person is here: filled for active, hollow for away, nothing for offline or unknown; PresenceBadge pins it to an avatar.

Import: `import { PresenceDot, PresenceBadge } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Status.

## When to use it
- Beside a person's name in a member list or a direct-message header.
- On an avatar's corner with PresenceBadge.
- Map the server's word with presenceOf; unknown draws nothing.

## Use something else when
- For the state of a service, a build or an agent run; that is a status dot. → `StatusTag` ([card](status-tag.md))

## Variants
- `PresenceDot`: Inline, before or after a name in a list or a header.
- `PresenceDot labelled`: Where no word beside it says the state: the dot becomes an image named "Active" or "Away".
- `PresenceBadge`: On an avatar in a member list or a direct-message row.

## States
- Active (filled, the success tone)
- Away (hollow ring)
- Offline (nothing drawn)
- Unknown (nothing drawn; never a guess)

## Do
- Map the server's word with `presenceOf` and show unknown as nothing.
- Say the state in words somewhere for a person who cannot see colour (a tooltip, `labelled`).
- Keep presence on people; an agent or a service has a status, not presence.

## Don't
- Draw a grey dot for offline; absence says it.
- Use the dot for a build or a service status; that is `StatusDot`.
- Guess active from a recent message.

## Accessibility
- Decorative by default; with `labelled` the dot is `role="img"` with the state as its name.
- Active and away differ in shape (filled against hollow), not only colour.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| PresenceDot | `state` (required) | `'active' \| 'unknown' \| 'away' \| 'offline'` |  |  |
| PresenceDot | `labelled` | `boolean` | `false` | Names the dot (`role="img"`, "Active") when no word beside it says it. Off, it is decorative. |
| PresenceDot | `className` | `string` | `''` |  |
| PresenceBadge | `state` (required) | `'active' \| 'unknown' \| 'away' \| 'offline'` |  |  |
| PresenceBadge | `children` (required) | `ReactNode` |  | The avatar the dot is pinned to. |
| PresenceBadge | `labelled` | `boolean` | `false` | Adds the state to the accessible text ("Active") for a screen reader, beside the avatar. |
| PresenceBadge | `className` | `string` | `''` |  |

## Example

The code the site runs on its PresenceDot page (`#/presence-dot`).

```tsx
import { Avatar, PresenceBadge, PresenceDot, type PresenceState } from '@iluisa/strata/kit';

const PEOPLE: { id: string; name: string; state: PresenceState; word: string }[] = [
  { id: 'u-12', name: 'Ada Moss', state: 'active', word: 'Active' },
  { id: 'u-41', name: 'Lee Wong', state: 'away', word: 'Away' },
  { id: 'u-55', name: 'Ines Ruiz', state: 'offline', word: 'Offline' },
];

export default function PeopleInAChannel() {
  return (
    <ul className="grid gap-3 text-sm text-ink">
      {PEOPLE.map((p) => (
        <li key={p.id} className="flex items-center gap-2">
          <PresenceBadge state={p.state}><Avatar person={p} /></PresenceBadge>
          <span>{p.name}</span>
          <span className="flex items-center gap-1.5 text-small text-ink-muted"><PresenceDot state={p.state} />{p.word}</span>
        </li>
      ))}
    </ul>
  );
}
```
