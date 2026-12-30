import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Kbd',
  components: ['Kbd'],
  summary: 'A keyboard shortcut drawn as keys and read as words. `mod` is Command on Apple platforms and Control elsewhere, so one string serves both.',
  variants: [
    { name: 'Kbd keys="mod+k"', use: 'A chord: the keys pressed together. Drawn ⌘K on a Mac and Ctrl+K elsewhere; read "Command K" or "Control K".' },
    { name: 'Kbd keys="g a"', use: 'A sequence: press G, then A. Read "G then A".' },
    { name: 'Kbd decorative', use: 'The control it belongs to already announces the shortcut (`aria-keyshortcuts`, as `MenuItem shortcut` does), so the hint is drawn only.' },
    { name: 'Kbd hideOnPhone', use: 'A hint in a toolbar or a palette row: hidden below 640 px wide, where there is usually no keyboard.' },
    { name: 'Kbd platform', use: 'Fixes the platform, for a screenshot or a document about one platform. Unset, it is the viewer\'s.' },
  ],
  states: ['Default (one chip per step)', 'Apple platform (symbols, no plus signs)', 'Other platform (words joined by plus signs)', 'Decorative (hidden from assistive technology)'],
  do: [
    'Write the shortcut once with `mod` and let the platform draw it.',
    'Show a shortcut beside the action it runs, in a menu row or a tooltip.',
    'Pass `decorative` when the control already has `aria-keyshortcuts`.',
  ],
  dont: [
    'Write "Ctrl" for a shortcut that is Command on a Mac.',
    'Use it for a key named in running text that is not a shortcut; write the word.',
    'Draw it in mono or in the accent; it is a quiet chip in the body font.',
  ],
  a11y: [
    'The drawn keys are hidden from assistive technology; the words sit beside them, visually hidden ("Command K", "G then A"), so a symbol is never read as "place of interest sign".',
    'Punctuation keys are read by name ("Shift Question mark").',
    '`ariaKeyshortcuts(keys, platform)` gives the `aria-keyshortcuts` value for the control the shortcut runs.',
    'The platform is "other" while rendering on a server, so hydration matches; the real one follows on the client.',
  ],
  guards: ['Kbd.test.tsx'],
};
