import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Callout',
  components: ['Callout'],
  summary: 'One sentence about the whole surface, in a plain bordered box; the tone colours only the icon or status dot.',
  variants: [
    { name: 'variant="rule"', use: 'Deprecated: draws the same panel as `box`. Leave `variant` out.' },
    { name: 'tone="neutral"', use: 'The rule is the faint ink, visible on both themes\' panels.' },
    { name: 'tone', use: 'success, warning, danger, info or neutral (the default): what the reader should make of the sentence.' },
    { name: 'icon', use: 'A leading glyph in the tone\'s ink.' },
    { name: 'onDismiss', use: 'A note the reader may close; draws a ghost icon button named "Dismiss".' },
  ],
  states: ['neutral', 'info', 'success', 'warning', 'danger', 'dismissible'],
  do: [
    'Keep it to one sentence about the whole surface.',
    'Choose the tone for what the reader should do, as a status does.',
    'Put a limitation or detail behind a `Disclosure` instead of a second sentence.',
  ],
  dont: [
    'Use it for a failed load or a failed action; those are `ErrorState` and a toast.',
    'Stack several callouts on one page.',
    'Tint the whole background; the tone is on one edge.',
  ],
  a11y: [
    'It has no live-region role; it is read in document order, so a callout that appears later is not announced.',
    'The dismiss is a kit icon button with `aria-label="Dismiss"`.',
    'The `icon` is not hidden automatically; pass an `aria-hidden` glyph.',
  ],
};
