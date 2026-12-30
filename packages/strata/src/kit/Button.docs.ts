import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Button',
  components: ['Button', 'LinkButton'],
  summary: 'Anything a person presses to make something happen. `LinkButton` is the same shape when the press is a navigation: an `<a href>` that wears the button.',
  variants: [
    { name: 'variant="primary"', use: 'The one primary action of a page, in its PageHeading. A page with two primaries has none.' },
    { name: 'variant="secondary"', use: 'Every other action. The default.' },
    { name: 'variant="ghost"', use: 'A quiet action in a toolbar or a dense row; with `tone`, a tinted icon affordance.' },
    { name: 'variant="danger"', use: 'A destructive action (Revoke…, Delete…, Detach): the same outline weight as a secondary beside it, in the danger ink, filling with the danger tint on hover. Never a muted ghost beside outlined safe actions.' },
    { name: 'variant="overlay"', use: 'A control drawn over media or a canvas.' },
    { name: 'variant="link"', use: 'A link that runs code ("Organization details", "Open the case"): the `--link` hue, regular weight, no horizontal padding so it sits on its text column, underline on hover. `tone="neutral"` is the grey back-link or crumb ("All runs"). In a sentence add `className="!h-auto align-baseline"`. A labelled `ghost` + `tone="accent"` renders the same.' },
    { name: 'variant="bare"', use: 'A button with no look of its own (no border, fill, height, padding or pill; the text style of what it sits in) for a grid cell or an event chip the caller draws. It keeps the focus ring, the disabled fade and `disabledReason`.' },
    { name: 'reasonAs="tooltip"', use: 'Keeps `disabledReason` in a tooltip on hover and focus, still describing the button, for a dense bar (a sticky bulk-action bar, a toolbar) where a sentence beside the primary would widen the row.' },
    { name: 'tone', use: 'A filled tone on primary/secondary (a destructive confirm), a tint on ghost.' },
    { name: 'size="sm" | "md"', use: 'Dense rows and toolbars take sm; forms and headings take md.' },
    { name: 'size="icon" | "icon-sm"', use: 'Square, icon-only; TypeScript requires an aria-label.' },
  ],
  states: ['default', 'hover', 'focus-visible (accent ring)', 'pressed (toggle, aria-pressed)', 'busy (spinner, disabled, label kept)', 'disabled', 'disabled with a reason (`disabledReason`: focusable, the reason on hover and focus; a primary keeps its fill at 45 % opacity, like `disabled`)', 'reveal (hidden until its row is hovered or focused)'],
  do: [
    'Label it with the verb and the object: "Create bucket", "Delete 3 files".',
    'Use `busy` while the action is in flight instead of swapping the label.',
    'Use `LinkButton` when the press changes the URL.',
    'Give Revoke, Delete and Detach `variant="danger"`, at the weight of the secondaries beside them.',
    'Give a disabled primary its `disabledReason` ("Name the environment first") and repeat it in `FormActions` `note`.',
  ],
  dont: [
    'Spell a button recipe by hand (`rounded-md bg-action px-3 …`).',
    'Use a tone for emphasis; a tone is a state, and a filled tone is only for a destructive confirm.',
    'Put two primary buttons on one page.',
  ],
  a11y: [
    'A native `<button type="button">` by default, so Enter and Space work and it is in the tab order.',
    '`size="icon"` and `size="icon-sm"` require `aria-label` at the type level.',
    '`busy` sets `aria-busy` and disables the button; `pressed` sets `aria-pressed`.',
    '`disabledReason` keeps the button in the tab order with `aria-disabled`, swallows the click and describes the button with the reason.',
    '`reveal` also shows the button on keyboard focus, so it is never focused while invisible.',
  ],
};
