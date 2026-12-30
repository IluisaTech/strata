import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'StatusTag / TypeTag',
  components: ['StatusTag', 'StatusDot', 'TypeTag'],
  summary: '`StatusTag` is what state a thing is in: a dot and a word, with the word and tone from one map (`status.ts`). `TypeTag` is what a thing is (a type, a protocol, a role), optionally removable.',
  variants: [
    { name: 'StatusTag (ink word, toned dot)', use: 'The word is ink at the body weight and the dot alone carries the tone, so a column of states reads as text, not as a column of colours.' },
    { name: 'StatusTag state', use: 'A state from `STATUS`; a server string goes through `statusOf()` first, which answers `unknown` for anything unseen.' },
    { name: 'StatusTag label', use: 'Better words for this one place ("2 of 3 running"); the tone stays the state\'s.' },
    { name: 'StatusTag spinning', use: 'A halo pings out from the dot while the state is in motion; the dot itself stays at full strength, so a still frame never catches it pale.' },
    { name: 'StatusDot state | tone', use: 'The dot alone: a legend key or a row that says the state in words beside it. `state` takes the state\'s tone; `tone` is for a legend whose keys are tones. `label` names it when nothing beside it does; `inline` centres it in running text; `size="md"` is 8 px.' },
    { name: 'TypeTag onRemove + removeLabel', use: 'A tag in an editable list, with its own small remove control.' },
  ],
  states: ['success', 'info (in motion)', 'warning (needs a person)', 'danger (broke)', 'neutral (a state, not a failure: disabled, archived, off)', 'spinning', 'TypeTag removable'],
  do: [
    'Pass a state, and let the map choose the word and the tone.',
    'Run a server string through `statusOf()` before it reaches `state`.',
    'Use `TypeTag` for a kind and `StatusTag` for a condition, never the other way round.',
  ],
  dont: [
    'Draw a status as a filled pill, a ring or uppercase text; `count` in `@iluisa/strata/rails` counts badge markup.',
    'Pick a tone for a word; "Disabled" is neutral everywhere. One colour per state word: Running is info in a header, a lens and a replica grid alike.',
    'Draw a tinted capsule for a run\'s state; `RunHeader` draws the same dot and word.',
    'Draw a local dot span from `TONE_DOT`; `StatusDot` is the dot on its own.',
    'Hand-roll a bare "×" beside a tag; pass `onRemove` and `removeLabel`.',
  ],
  a11y: [
    'The state is in the word, never in colour alone; the dot is `aria-hidden`.',
    '`StatusDot` is `aria-hidden` unless `label` names it (`role="img"`); give it a label only when no word beside it says the state.',
    '`TypeTag`\'s remove is a native button with `aria-label={removeLabel}` and a focus ring. The type does not require `removeLabel`, so always pass one.',
    '`title` on either is a mouse-only hint; do not put information there that is not also in the text.',
  ],
};
