# Avatar

> A person, or an agent acting for a person, as a picture or initials beside their name.

Import: `import { Avatar, AvatarGroup } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- Beside a person's name: an author, an owner, an assignee, who is in a review.
- Use agent with for when an agent acted: the agent's mark with the person's initials, so every action names both.
- Use empty with a label for a slot nobody holds yet ("Unassigned"); AvatarGroup for several people.

## Use something else when
- For a list of people with their roles; a List row carries the avatar. → `List` ([card](list.md))

## It replaces
- `<div className="rounded-full">`{initials}`</div>`: a hand-made circle tints by name and has no fallback; Avatar tints by id and falls back to initials.

## Variants
- `Avatar person`: A person: their picture, or their initials on a tint drawn from their id.
- `Avatar agent for`: An agent: its own square mark with the person it acts for as a badge, so an agent never looks like a person.
- `Avatar empty label`: Nobody yet: a dashed circle ("Unassigned").
- `Avatar agent`: An agent nobody has run yet (a member of a channel with no posts): the mark alone, still never a person.
- `Avatar labelled`: An avatar that stands alone, with no name written beside it: it is then an image named for the person.
- `Avatar size`: `xs` 16 px in dense rows, `sm` 20 px, `md` 24 px (default), `lg` 32 px in headers, `xl` 40 px on a profile.
- `AvatarGroup max label`: Overlapping avatars with "+N" for the rest; one name for the whole group when no names are written beside it.

## States
- Picture
- Initials (no picture, a broken picture, or a picture on another origin)
- Agent with its person
- Empty
- Group with "+N"

## Do
- Write the name beside the avatar; the avatar is then decorative.
- Show an agent as an agent, with the person it acts for.
- Serve pictures through your own media path.

## Don't
- Load a picture straight from an identity provider or another origin; it is refused and the initials are drawn.
- Use the avatar alone as the only way to tell people apart; write the name.
- Colour avatars by status; the tint only tells people apart.

## Accessibility
- Decorative by default (`aria-hidden`), because the name is written beside it. With `labelled` it is `role="img"` named "Lee Wong", or "Release agent for Lee Wong".
- A group is one image named by `label` ("Lee Wong, Ada Moss and 2 more"), or decorative without it; the avatars inside are never named one by one.
- Initials are ink on a pale tint mixed from the chart hues (the greens are left out), at least 4.5:1 in both themes.
- A picture has an empty `alt`: the name is on the avatar, not on the picture.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Avatar | `size` | `'sm' \| 'md' \| 'lg' \| 'xl' \| 'xs'` | `'md'` | `xs` 16 px, `sm` 20 px, `md` 24 px (default), `lg` 32 px, `xl` 40 px. |
| Avatar | `labelled` | `boolean` | `false` | Named for assistive technology (`role="img"`). Only when no name is written beside it. Default `false`. |
| Avatar | `className` | `string` | `''` |  |
| Avatar | `person` | `AvatarPerson` |  | The person shown: their picture, or initials from their name. |
| Avatar | `agent` | `AvatarAgent` |  | An AI agent, drawn with its mark and named with the person it acts for. |
| Avatar | `for` | `AvatarPerson` |  | The person the agent acts for; their name is part of the agent's name. Without one (an agent nobody has run yet) the mark stands alone. |
| Avatar | `empty` | `true` |  | An empty slot (an unassigned seat or owner). |
| Avatar | `label` | `string` |  | What the empty slot stands for ("Unassigned"); it is the slot's name. |
| AvatarGroup | `children` (required) | `ReactNode` |  | `Avatar` elements, in order of importance. |
| AvatarGroup | `max` | `number` | `3` | How many to draw before "+N". Default 3. |
| AvatarGroup | `label` | `string` |  | The group's name, when no names are written beside it ("Lee Wong, Ada Moss and 2 more"). Without it the group is decorative. |
| AvatarGroup | `size` | `'sm' \| 'md' \| 'lg' \| 'xl' \| 'xs'` | `'md'` | The size of every avatar in the group. Default `md`. |
| AvatarGroup | `className` | `string` | `''` |  |

## Example

The code the site runs on its Avatar page (`#/avatar`), which has 1 more.

```tsx
import { Avatar } from '@iluisa/strata/kit';

const LEE = { id: 'u-41', name: 'Lee Wong' };

export default function PeopleAndAgents() {
  return (
    <ul className="grid gap-3 text-sm text-ink">
      <li className="flex items-center gap-2"><Avatar person={LEE} /> Lee Wong</li>
      <li className="flex items-center gap-2"><Avatar agent={{ id: 'a-7', name: 'Release agent' }} for={LEE} /> Release agent for Lee Wong</li>
      <li className="flex items-center gap-2 text-ink-muted"><Avatar empty label="Unassigned" /> Unassigned</li>
    </ul>
  );
}
```
