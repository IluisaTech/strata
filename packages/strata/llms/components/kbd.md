# Kbd

> A keyboard shortcut drawn as keys (⌘K on a Mac, Ctrl+K elsewhere) and read as words.

Import: `import { Kbd } from '@iluisa/strata/kit';` · Core component. · Category: Data display.

## When to use it
- Next to an action that has a shortcut, or in help text that names one.
- Write keys once in the kit notation (mod+k, shift+mod+p, g a); Kbd draws them for the reader's platform.
- Set decorative when the control already carries the shortcut in aria-keyshortcuts.

## Use something else when
- For a shortcut on a menu item; MenuItem draws its own. → `Menu` ([card](menu.md))

## It replaces
- `<kbd>⌘K</kbd>`: a hand-written symbol is wrong on Windows and Linux and reads as "K" aloud; Kbd draws and reads per platform.

## Variants
- `Kbd keys="mod+k"`: A chord: the keys pressed together. Drawn ⌘K on a Mac and Ctrl+K elsewhere; read "Command K" or "Control K".
- `Kbd keys="g a"`: A sequence: press G, then A. Read "G then A".
- `Kbd decorative`: The control it belongs to already announces the shortcut (`aria-keyshortcuts`, as `MenuItem shortcut` does), so the hint is drawn only.
- `Kbd hideOnPhone`: A hint in a toolbar or a palette row: hidden below 640 px wide, where there is usually no keyboard.
- `Kbd platform`: Fixes the platform, for a screenshot or a document about one platform. Unset, it is the viewer's.

## States
- Default (one chip per step)
- Apple platform (symbols, no plus signs)
- Other platform (words joined by plus signs)
- Decorative (hidden from assistive technology)

## Do
- Write the shortcut once with `mod` and let the platform draw it.
- Show a shortcut beside the action it runs, in a menu row or a tooltip.
- Pass `decorative` when the control already has `aria-keyshortcuts`.

## Don't
- Write "Ctrl" for a shortcut that is Command on a Mac.
- Use it for a key named in running text that is not a shortcut; write the word.
- Draw it in mono or in the accent; it is a quiet chip in the body font.

## Accessibility
- The drawn keys are hidden from assistive technology; the words sit beside them, visually hidden ("Command K", "G then A"), so a symbol is never read as "place of interest sign".
- Punctuation keys are read by name ("Shift Question mark").
- `ariaKeyshortcuts(keys, platform)` gives the `aria-keyshortcuts` value for the control the shortcut runs.
- The platform is "other" while rendering on a server, so hydration matches; the real one follows on the client.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Kbd | `keys` (required) | `string` |  | The shortcut: `mod+k`, `shift+mod+p`, `g a` (a sequence), `esc`. |
| Kbd | `platform` | `'other' \| 'mac'` |  | Draw it for this platform. Unset, the viewer's platform (other while rendering on a server). |
| Kbd | `decorative` | `boolean` | `false` | The control already announces the shortcut (its `aria-keyshortcuts`), so the hint is drawn only: hidden from assistive technology. Default `false`. |
| Kbd | `hideOnPhone` | `boolean` | `false` | Hide the hint below 640 px wide, where there is usually no keyboard. Default `false`. |
| Kbd | `className` | `string` | `''` |  |

## Example

The code the site runs on its Kbd page (`#/kbd`), which has 1 more.

```tsx
import { Kbd } from '@iluisa/strata/kit';

export default function Shortcuts() {
  return (
    <ul className="grid gap-2 text-sm text-ink">
      <li>Open the command palette <Kbd keys="mod+k" /></li>
      <li>Go to apps <Kbd keys="g a" /></li>
      <li>Close a panel <Kbd keys="esc" /></li>
    </ul>
  );
}
```
