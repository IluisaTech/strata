# Tooltip

> A short text on hover and keyboard focus, for a glyph button or a truncated value.

Import: `import { Tooltip } from '@iluisa/strata/kit';` · Core component. · Category: Overlays.

## When to use it
- Name what a glyph button does, beyond its aria-label.
- Show the whole of a truncated value (whenTruncated).
- Show the control's keyboard shortcut after its text (`shortcut="mod+b"`): drawn as keys for the platform, announced as `aria-keyshortcuts`.

## Use something else when
- For anything a person must read to finish the task; put it on the page. → `Callout` ([card](callout.md))
- For why a button is disabled, use Button disabledReason. → `Button` ([card](button.md))
- For content with controls. → `Popover` ([card](popover.md))

## It replaces
- `title="…"`: not keyboard reachable; Tooltip is.

## Variants
- `Tooltip describe={false}`: The bubble repeats the child's own accessible name, so it is not wired as a description.
- `Tooltip whenTruncated`: Shows only while the child's text is clipped, for a crumb or a long name.
- `Tooltip shortcut="mod+b"`: The control's key after the text, drawn as `Kbd` for the platform (⌘B, Ctrl+B); the child gets `aria-keyshortcuts`. Never write the key into `content`.
- `Tooltip side / align`: Above or below; `align="end"` for a right-aligned control such as a numeric header.

## States
- hover (raised plane, or a stronger edge)
- focus-visible (accent ring)
- Tooltip hidden
- Tooltip shown (hover or focus)
- Tooltip dismissed with Escape

## Do
- Pass `href` and `onOpen` together, so a plain click routes in-app and a modified click opens a tab.
- Use `Tooltip` for a short hint on a control, written as plain text.

## Don't
- Use `title=` for a hint a keyboard user needs; use `Tooltip`.
- Write a shortcut into the tip's text ("Bold (Ctrl+B)"); pass `shortcut`, so it is drawn as keys and stays out of the description.
- Put interactive content in a tooltip; it is `pointer-events: none` and takes a string.

## Accessibility
- The `mark` is decorative; the title names the card.
- `Tooltip` shows on focus as well as hover and closes on blur, mouse leave and Escape.
- The bubble is `role="tooltip"`; with `describe` (the default) the child gets `aria-describedby` pointing at it while it is shown.
- A `shortcut` is drawn only (`Kbd decorative`) and announced once, as the child's `aria-keyshortcuts`: never in its name, never in the description.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Tooltip | `content` (required) | `string` |  | The tip's text. Keep it short; it shows on hover and on keyboard focus and closes on Escape. |
| Tooltip | `children` (required) | `TipChild` |  | The one element the tip belongs to. It stays the control; the tooltip wraps it and listens. |
| Tooltip | `describe` | `boolean` | `true` | Adds the tip to the child's `aria-describedby` while it shows, merged with any id the child already has. Pass `false` when the tip repeats the child's own accessible name. Defaults to `true`. |
| Tooltip | `whenTruncated` | `boolean` | `false` | Shows the tip only while the child's text is clipped, so a label that fits gets no tip. Defaults to `false`. |
| Tooltip | `side` | `'bottom' \| 'top'` | `'bottom'` | Opens the tip below (`bottom`, the default) or above (`top`) the control. |
| Tooltip | `align` | `'start' \| 'end'` | `'start'` | `end` lines the tip up with the control's right edge, for a control at the right of its container such as a right-aligned table header. Defaults to `start`. |
| Tooltip | `shortcut` | `string` |  | The control's keyboard shortcut, in `Kbd`'s form (`mod+b`, or the editor's `Mod-b`). Drawn after the text, for the viewer's platform; the child gets `aria-keyshortcuts` unless it sets its own. |

## Taste rules that name it
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).

## Example

The code the site runs on its Tooltip page (`#/tooltip`), which has 2 more.

```tsx
import { Copy } from 'lucide-react';
import { Button, Tooltip } from '@iluisa/strata/kit';

export default function OnAGlyphButton() {
  return (
    <Tooltip content="Copies the address">
      <Button size="icon" aria-label="Copy link" icon={<Copy className="h-4 w-4" />} />
    </Tooltip>
  );
}
```
