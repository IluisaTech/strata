import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Avatar',
  components: ['Avatar', 'AvatarGroup'],
  summary: 'A person, or an agent acting for a person, as a picture or initials. A group shows a few and counts the rest.',
  variants: [
    { name: 'Avatar person', use: 'A person: their picture, or their initials on a tint drawn from their id.' },
    { name: 'Avatar agent for', use: 'An agent: its own square mark with the person it acts for as a badge, so an agent never looks like a person.' },
    { name: 'Avatar empty label', use: 'Nobody yet: a dashed circle ("Unassigned").' },
    { name: 'Avatar agent', use: 'An agent nobody has run yet (a member of a channel with no posts): the mark alone, still never a person.' },
    { name: 'Avatar labelled', use: 'An avatar that stands alone, with no name written beside it: it is then an image named for the person.' },
    { name: 'Avatar size', use: '`xs` 16 px in dense rows, `sm` 20 px, `md` 24 px (default), `lg` 32 px in headers, `xl` 40 px on a profile.' },
    { name: 'AvatarGroup max label', use: 'Overlapping avatars with "+N" for the rest; one name for the whole group when no names are written beside it.' },
  ],
  states: ['Picture', 'Initials (no picture, a broken picture, or a picture on another origin)', 'Agent with its person', 'Empty', 'Group with "+N"'],
  do: [
    'Write the name beside the avatar; the avatar is then decorative.',
    'Show an agent as an agent, with the person it acts for.',
    'Serve pictures through your own media path.',
  ],
  dont: [
    'Load a picture straight from an identity provider or another origin; it is refused and the initials are drawn.',
    'Use the avatar alone as the only way to tell people apart; write the name.',
    'Colour avatars by status; the tint only tells people apart.',
  ],
  a11y: [
    'Decorative by default (`aria-hidden`), because the name is written beside it. With `labelled` it is `role="img"` named "Lee Wong", or "Release agent for Lee Wong".',
    'A group is one image named by `label` ("Lee Wong, Ada Moss and 2 more"), or decorative without it; the avatars inside are never named one by one.',
    'Initials are ink on a pale tint mixed from the chart hues (the greens are left out), at least 4.5:1 in both themes.',
    'A picture has an empty `alt`: the name is on the avatar, not on the picture.',
  ],
  guards: ['Avatar.test.tsx'],
};
