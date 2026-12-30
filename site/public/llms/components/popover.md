# Popover

> A small floating surface that belongs to the button that opened it.

Import: `import { Popover } from '@iluisa/strata/kit';` · Core component. · Category: Overlays.

## When to use it
- A few controls tied to one trigger: a time range, a filter.
- Use trigger for a custom opener; it gets the ARIA wiring.

## Use something else when
- For a list of actions. → `Menu` ([card](menu.md))
- For a short hint on hover and focus. → `Tooltip` ([card](tooltip.md))
- For a task that must finish. → `Dialog` ([card](dialog.md))

## Variants

### Popover
- `Popover`: A small control surface (a filter, a picker); `haspopup` says what it is, `dialog` by default.
- `side="bottom" | "top" | "right"`: Opens below, above (a trigger at the foot of the viewport) or beside the rail, fixed and clamped into the viewport.
- `align="start" | "end"`: Which edge of the trigger the panel lines up with.
- `trigger`: A surface's own row as the trigger (the rail's account row); it receives the ref, the ARIA wiring and the click.
- `phone="sheet" sheetTitle returnFocus`: On a phone (≤ 640 px) the surface opens as a bottom `Sheet` headed by `sheetTitle`, rows 44 px; desktop is unchanged. For a menu that would cover the work it acts on (a Kanban card ⋯). `returnFocus` names where focus lands after an action moved or removed the trigger.

### MenuItem
- `MenuItem tone="danger"`: A destructive item, in the danger ink at medium weight.
- `MenuItem disabled reason`: A disabled item says why on a muted line under its label.

### MenuSeparator
- `MenuSeparator`: A rule between groups; one goes before the destructive items.

## States
- closed
- open (raised plane, one shadow, 6px radius; the trigger takes a neutral fill)
- chevron rotated while open
- trigger disabled
- menu item hover
- menu item focused (the hover fill)
- menu item disabled

## Do

### Popover
- Use `Menu` for a list of actions and `Popover` for anything else.
- Give an icon-only trigger `size="icon"` and an `aria-label`.

### MenuItem
- Call `close` from the render prop after an item does its work; `MenuItem.onSelect` does not close the menu itself.

## Don't
- Put a form of several fields in it; three to six fields is a `Drawer`.
- Add a scrim or trap Tab inside it; that is a `Dialog`.
- Write your own outside-click and Escape listeners on a menu; this component owns them.

## Accessibility
- The trigger carries `aria-haspopup`, `aria-expanded`, and `aria-controls` pointing at the panel while it is open.
- Escape closes the panel and returns focus to the trigger; the `close` passed to children also returns focus (without the keyboard ring after a pointer pick). A press outside closes it without moving focus. Inside a modal, Escape closes the panel only; the modal stays. A Dialog opened from the panel keeps Tab to itself while the panel stays open under it.
- A `Popover` (`haspopup="dialog"`, the default) is a non-modal `role="dialog"`, named by `title` or else by its trigger. Opening it moves focus to its first control (or the panel); Tab from the trigger also goes into it, and Tab past its last control (or Shift+Tab before its first) closes it and puts focus back on the trigger, not further on in the page: the panel reads as part of its trigger, and the next Tab goes on from there.
- Tab is not trapped and the page behind is not inert (anchored). Focus that leaves the panel any other way (a screen reader's jump, a click on a control elsewhere) closes it and stays where it went. With `phone="sheet"` on a phone it is a modal `Sheet`: a dialog labelled by its title, Tab trapped, Close last.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Popover | `children` (required) | `(close: () => void) => ReactNode` |  | The popover's content. Called with `close` so an item can dismiss the popover after doing its work. |
| Popover | `label` | `ReactNode` |  | The trigger's label. Omit only with `size="icon"` and an `aria-label`. |
| Popover | `icon` | `ReactNode` |  | Leading glyph on the trigger. |
| Popover | `chevron` | `boolean` | `false` | Shows a chevron that rotates when open. Menus want it; icon buttons do not. |
| Popover | `variant` | `ButtonVariant` | `'secondary'` | The trigger's `Button` variant. Defaults to `secondary`. |
| Popover | `size` | `'icon' \| 'sm' \| 'md' \| 'icon-sm'` | `'md'` | The trigger's `Button` size. Defaults to `md`; the icon sizes need an `aria-label`. |
| Popover | `tone` | `ButtonTone` |  | The trigger's `Button` tone. |
| Popover | `disabled` | `boolean` |  | Disables the trigger, so the panel cannot open. |
| Popover | `align` | `'start' \| 'end'` | `'start'` | Which edge of the trigger the panel is aligned to. |
| Popover | `side` | `'bottom' \| 'top' \| 'right'` | `'bottom'` | Which way the panel opens from the trigger: `bottom` (default), `top` or `right`. Use `top` for a trigger pinned to the bottom of the viewport, where a downward panel would open off-screen. |
| Popover | `block` | `boolean` | `false` | Makes the wrapper a block that fills its row, rather than an `inline-block` that shrinks to the trigger. Use it for a full-width trigger row. Off by default. |
| Popover | `trigger` | `((props: PopoverTriggerProps) => ReactNode)` |  | Renders the caller's own trigger element instead of a `Button`. It is called with the ref, the ARIA attributes, the click handler and the open state, which the element must apply. |
| Popover | `triggerClassName` | `string` | `''` | Layout only — the trigger's width, for a trigger that fills its field. |
| Popover | `panelClassName` | `string` | `'w-56'` | Layout only — the panel's width. |
| Popover | `aria-label` | `string` |  | The trigger's accessible name. Required when the trigger has no visible label (an icon size); also the phone sheet's heading when `sheetTitle` is unset. |
| Popover | `phone` | `'anchored' \| 'sheet'` | `'anchored'` | How the surface opens on a phone (≤ 640 px). `anchored` (default) is the panel beside the trigger; `sheet` is a bottom `Sheet` with `sheetTitle` as its heading. Wider screens always get the anchored panel. |
| Popover | `sheetTitle` | `ReactNode` |  | The sheet's heading — the subject the menu acts on ("Set up Northwind workspace"). Defaults to `aria-label`, then `label`. |
| Popover | `title` | `string` |  | The panel's accessible name. A panel that is not a menu is a `role="dialog"` named by its trigger; pass this when the trigger's text does not say what the panel is ("Filters" for a funnel icon). |
| Popover | `returnFocus` | `(() => HTMLElement \| null)` |  | Sheet only: where focus goes after close when the trigger may have moved or gone (the moved card's ⋯). Default: the trigger. |
| Popover | `open` | `boolean` |  | Whether the panel is open, for a caller that holds the open state itself (with `onOpenChange`). Omit both for the usual self-managed popover. |
| Popover | `onOpenChange` | `((open: boolean) => void)` |  | Called with the new open state whenever the panel opens or closes. With `open`, the caller must update its state here for the panel to change. |
| Popover | `haspopup` | `'menu' \| 'listbox' \| 'dialog' \| 'true'` |  | The trigger's `aria-haspopup`: what kind of surface it opens. Defaults to `dialog`. |
| Popover | `menuOwn` | `boolean` | `false` | Set by `Menu`, which supplies its own `role="menu"` list. Leave it unset. |

## Taste rules that name it
- T-11 One elevation: Only a floating thing has a shadow: a popover, a menu, a dialog, a drawer or a toast, using `shadow-raised` on `bg-raised`. Nothing in the page has a shadow.
- T-16 Folded names are deprecated: The 30 names folded in 0.2.0 still render, but new code uses their replacement. `DEPRECATIONS` in `@iluisa/strata/kit` lists every one. Some examples (see TASTE.md).

## Example

The code the site runs on its Popover page (`#/popover`), which has 1 more.

```tsx
import { useState } from 'react';
import { Button, Popover, SegmentedControl } from '@iluisa/strata/kit';

export default function ASmallControlSurface() {
  const [range, setRange] = useState('24h');
  return (
    <Popover label={`Last ${range}`} chevron panelClassName="w-64 p-3">
      {(close) => (
        <div className="space-y-3">
          <SegmentedControl
            label="Time range"
            value={range}
            onChange={setRange}
            segments={[
              { value: '1h', label: '1h' },
              { value: '24h', label: '24h' },
              { value: '7d', label: '7d' },
            ]}
          />
          <Button size="sm" onClick={close}>
            Done
          </Button>
        </div>
      )}
    </Popover>
  );
}
```
