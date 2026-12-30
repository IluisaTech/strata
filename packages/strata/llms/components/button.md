# Button

> Anything a person presses to make something happen; LinkButton is the same shape when the press navigates.

Import: `import { Button, LinkButton } from '@iluisa/strata/kit';` · Core component. · Category: Actions.

## When to use it
- Label it with the verb and the object: "Create bucket", "Delete 3 files".
- One primary per page, in its PageHeading; every other action is a secondary.
- Give Revoke, Delete and Detach variant="danger" at the weight of the secondaries beside them.
- Use busy while the action runs, and disabledReason when it cannot run yet.

## Use something else when
- For a press that changes the URL, use LinkButton (on this page).
- For several actions behind one trigger. → `Menu` ([card](menu.md))
- For choosing one view or lens out of a few. → `SegmentedControl` ([card](segmented-control.md))
- For a form footer, wrap the buttons in FormActions. → `FormActions` ([card](form-actions.md))

## It replaces
- `<button className="…">`: a hand-spelled button recipe; the rails flag it (T-14).
- `buttonClasses()`: the recipe as a class string, for the rare element that cannot be a Button; reach for Button or LinkButton first.

## Variants
- `variant="primary"`: The one primary action of a page, in its PageHeading. A page with two primaries has none.
- `variant="secondary"`: Every other action. The default.
- `variant="ghost"`: A quiet action in a toolbar or a dense row; with `tone`, a tinted icon affordance.
- `variant="danger"`: A destructive action (Revoke…, Delete…, Detach): the same outline weight as a secondary beside it, in the danger ink, filling with the danger tint on hover. Never a muted ghost beside outlined safe actions.
- `variant="overlay"`: A control drawn over media or a canvas.
- `variant="link"`: A link that runs code ("Organization details", "Open the case"): the `--link` hue, regular weight, no horizontal padding so it sits on its text column, underline on hover. `tone="neutral"` is the grey back-link or crumb ("All runs"). In a sentence add `className="!h-auto align-baseline"`. A labelled `ghost` + `tone="accent"` renders the same.
- `variant="bare"`: A button with no look of its own (no border, fill, height, padding or pill; the text style of what it sits in) for a grid cell or an event chip the caller draws. It keeps the focus ring, the disabled fade and `disabledReason`.
- `reasonAs="tooltip"`: Keeps `disabledReason` in a tooltip on hover and focus, still describing the button, for a dense bar (a sticky bulk-action bar, a toolbar) where a sentence beside the primary would widen the row.
- `tone`: A filled tone on primary/secondary (a destructive confirm), a tint on ghost.
- `size="sm" | "md"`: Dense rows and toolbars take sm; forms and headings take md.
- `size="icon" | "icon-sm"`: Square, icon-only; TypeScript requires an aria-label.

## States
- default
- hover
- focus-visible (accent ring)
- pressed (toggle, aria-pressed)
- busy (spinner, disabled, label kept)
- disabled
- disabled with a reason (`disabledReason`: focusable, the reason on hover and focus; a primary keeps its fill at 45 % opacity, like `disabled`)
- reveal (hidden until its row is hovered or focused)

## Do
- Label it with the verb and the object: "Create bucket", "Delete 3 files".
- Use `busy` while the action is in flight instead of swapping the label.
- Use `LinkButton` when the press changes the URL.
- Give Revoke, Delete and Detach `variant="danger"`, at the weight of the secondaries beside them.
- Give a disabled primary its `disabledReason` ("Name the environment first") and repeat it in `FormActions` `note`.

## Don't
- Spell a button recipe by hand (`rounded-md bg-action px-3 …`).
- Use a tone for emphasis; a tone is a state, and a filled tone is only for a destructive confirm.
- Put two primary buttons on one page.

## Accessibility
- A native `<button type="button">` by default, so Enter and Space work and it is in the tab order.
- `size="icon"` and `size="icon-sm"` require `aria-label` at the type level.
- `busy` sets `aria-busy` and disables the button; `pressed` sets `aria-pressed`.
- `disabledReason` keeps the button in the tab order with `aria-disabled`, swallows the click and describes the button with the reason.
- `reveal` also shows the button on keyboard focus, so it is never focused while invisible.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Button | `variant` | `ButtonVariant` | `'secondary'` | How loud the button is. `primary` is the filled ink action, one per view; `secondary` (default) is outlined; `ghost` has no border until hovered; `danger` is an outlined destructive action; `overlay` is a translucent white control for use over an image; `link` draws the button as a text link; `bare` has no look at all (no border, fill, height or padding), for a grid cell or an event chip whose caller draws it. |
| Button | `tone` | `ButtonTone` |  | The button's colour. `variant` decides how it is expressed: (1) on `primary` / `secondary`, a **fill** in the tone with `--action-fg` on top — for a destructive confirm, not for emphasis; (2) on `ghost`, a **tint** — the tone as the resting glyph colour with the tone's weak background on hover, which is the icon affordance. `danger` as a *variant* is the outlined destructive button and is not the same thing; it stays the default for a destructive action in a form. |
| Button | `pressed` | `boolean` |  | A toggle. Sets `aria-pressed` and draws the selection tint while on, so the state reaches the accessibility tree and the screen at once. |
| Button | `reveal` | `boolean` | `false` | Hidden until the row it sits in is hovered or focused. The row must carry Tailwind's `group`. Never spell this by hand — the focus half is the half that gets forgotten. |
| Button | `busy` | `boolean` | `false` | Shows a spinner and ignores a press until it is done. The label stays, so the width does. The button keeps keyboard focus (`aria-disabled` and a click guard, not the native `disabled`, which would drop focus to the page mid-save), as GOV.UK's prevent-double-click and Primer's loading buttons do. |
| Button | `disabledReason` | `string` |  | Why the button is disabled ("Name the environment first"). With `disabled`, the button stays focusable (`aria-disabled`, the click is swallowed), so a person can find out what is missing instead of guessing. The reason is drawn as muted text beside the button (above it, for a `w-full` button) and the button is described by it. A `FormActions` whose `note` is the same words already shows them, so there the button keeps the reason in a tooltip only. |
| Button | `reasonShown` | `boolean` | `false` | The caller already shows `disabledReason` on screen next to the button (its own footer line). The button then keeps the reason in a tooltip and does not draw it a second time. |
| Button | `reasonDescribed` | `boolean` | `false` | The caller's own `aria-describedby` already carries `disabledReason` (a shared reason line drawn for a pair of buttons, say), so the tooltip does not describe the button a second time. Without it, the tooltip's description is added to the caller's `aria-describedby`. |
| Button | `reasonOnScreen` | `boolean` | `false` | The caller draws `disabledReason` itself, visibly, right by the button (one line shared by a pair of buttons, say). The button then has no tooltip, because the words are already on screen. Pass `aria-describedby` naming that on-screen element with it; without one the reason reaches only sighted users, and development builds warn. |
| Button | `reasonAs` | `'text' \| 'tooltip'` | `'text'` | How `disabledReason` is shown: `text` (default) draws it beside the button; `tooltip` keeps it in a tooltip on hover and focus, still describing the button, for a dense bar (a sticky bulk-action bar, a toolbar) where a sentence beside the primary would widen the row. |
| Button | `tipSide` | `'top' \| 'bottom'` | `'top'` | Where the disabled reason's tooltip opens: `top` (default) or `bottom`. A control at the edge of a clipping container (a card header, a list's last row) opens it toward the container's interior, for example `tipSide="bottom"` under a header. |
| Button | `tipAlign` | `'start' \| 'end'` | `'end'` | How the disabled reason's tooltip lines up with the button: `end` (default) or `start`. Use `start` for a control at a container's left edge. |
| Button | `icon` | `ReactNode` |  | Leading glyph. Decorative — give the button a real label as well. |
| Button | `inlineLabel` | `boolean` | `false` | Draws the glyph and the label as **one inline run**, so the button's baseline is its label's. A flex button takes its baseline from its first item, and an icon's is its bottom edge, a few pixels off a row of labels. Set it in a row that aligns its actions on one baseline (`ErrorState` does for its secondary buttons); the look is otherwise the same. |
| Button | `trackId` | `string` |  | A stable name for interaction analytics, rendered as `data-iluisa-id`. Clicks are counted by this name, so a restyle or a moved button keeps its history. |
| Button | `className` | `string` | `''` | Escape hatch for layout only (width, margin). Never for colour or type. |
| Button | `aria-label` | `string` |  | Defines a string value that labels the current element. |
| Button | `size` | `'icon' \| 'sm' \| 'md' \| 'icon-sm'` | `'md'` | `md` (default, 32 px) or `sm` (28 px from the `sm` breakpoint up, 32 px below it). `icon` and `icon-sm` are square glyph-only buttons at those heights and require an `aria-label`. |
| LinkButton | `href` (required) | `string` |  | Where the link goes. It renders a real `<a href>`, so middle-click and "copy link" work. |
| LinkButton | `variant` | `ButtonVariant` | `'secondary'` | The button look, as `Button`'s `variant`. Defaults to `secondary`. |
| LinkButton | `icon` | `ReactNode` |  | Leading glyph. Decorative; give the link a text label or an `aria-label` as well. |
| LinkButton | `inlineLabel` | `boolean` | `false` | As `Button`'s: glyph and label in one inline run (one baseline). |
| LinkButton | `trackId` | `string` |  | As `Button`'s: a stable name for interaction analytics, rendered as `data-iluisa-id`. |
| LinkButton | `className` | `string` | `''` |  |
| LinkButton | `children` | `ReactNode` |  | The link's label. |
| LinkButton | `aria-label` | `string` |  | Defines a string value that labels the current element. |
| LinkButton | `size` | `'icon' \| 'sm' \| 'md' \| 'icon-sm'` | `'md'` | As `Button`'s: `md` (default) or `sm`; `icon` and `icon-sm` are square glyph-only links and require an `aria-label`. |

## Taste rules that name it
- T-02 Green means status, and only status: The accent is neutral: ink on light, silver on dark. Green appears only on a status (healthy, success, ok, ready). A button, a link, a heading, a kind tag or decoration is never green. Branding greens are neutralised. Category colours in charts are allowed (T-48).
- T-07 Sentence case: Every label, title, header, button and menu item is sentence case. Proper nouns and acronyms keep their capitals.
- T-10 Radius by kind: Radius depends on the kind of element (see TASTE.md).
- T-14 Use the kit component when one covers the job: Never hand-roll markup the kit already covers. Pick from the 58-component core first (`llms.txt`); a specialist only when the core has nothing. These raw elements have kit components (see TASTE.md).
- T-34 Buttons name the action; one primary per page: A button label is the verb and the object ("Create bucket", "Delete 3 files"). A page has one primary action, in its `PageHeading`. Every other action is secondary. A dialog's confirm comes from `Dialog`. In a row of buttons the primary is last, at the trailing end: `FormActions`, a dialog's footer and `Toolbar` all draw it there.
- T-35 Destructive actions look and confirm alike: Revoke, Delete and Detach are `variant="danger"`, at the weight of the secondary buttons beside them. They confirm through `Dialog kind="confirm" tone="danger"` or `confirmDialog()`, whose confirm is the one filled danger button: the last step, so it carries the weight the page button does not. An irreversible delete of a named thing uses `requireText`. A dialog with fields is `Dialog kind="form"`, not a confirm.
- T-36 A disabled action says why: A disabled button carries `disabledReason`. It stays focusable and shows the reason on hover and focus. While the action is in flight, use `busy` and keep the label.
- T-38 Empty states teach the next step: An empty region renders `StateMessage` (or the component's `state="empty"`) inside its frame. It says what is missing, why, who can fix it, and offers one action. A filtered empty offers "Clear filters". A can't-use-this-here state is `kind="denied" | "unconfigured" | "off"`, never a `Callout`.
- T-39 The kit draws loading, on the kit clock: Nothing is shown for the first second of a load. A placeholder, once shown, is held for at least 400 ms. After 3 s, progress appears. After 10 s, the load moves to the background. A refetch never shows skeletons. Never write a hand spinner or `animate-pulse`; use `Progress`, `Button busy` or the component's `state`.

## Example

The code the site runs on its Button page (`#/button`), which has 6 more.

```tsx
import { Button } from '@iluisa/strata/kit';

export default function Variants() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="primary">Create bucket</Button>
      <Button>Cancel</Button>
      <Button variant="ghost">Refresh</Button>
      <Button variant="danger">Delete bucket…</Button>
      <Button variant="link">Organization details</Button>
    </div>
  );
}
```
