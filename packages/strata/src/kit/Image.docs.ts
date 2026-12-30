import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'Image',
  components: ['Image'],
  summary: 'A picture in a box sized before it loads, with words in its place when it fails, from this app\'s origin only.',
  variants: [
    { name: 'Image width height', use: 'Default. A screenshot or a diagram whose size is known: the box takes its shape, so nothing below it moves.' },
    { name: 'Image ratio', use: 'The size is unknown: `1:1`, `4:3`, `3:2` or `16:9` (the default when nothing is given).' },
    { name: 'Image fit="cover" position', use: 'A photo or a card image that may be cropped; `contain` (default) never crops a screenshot.' },
    { name: 'Image decorative alt=""', use: 'A picture that adds nothing a reader needs; it collapses when it fails.' },
    { name: 'Image caption', use: 'A figure with a caption under it. The caption adds to the alt, never repeats it.' },
    { name: 'Image enlarge', use: 'A picture worth seeing large: a button, "Enlarge: {alt}", opening it in a dialog.' },
    { name: 'Image tone="diagram" darkSrc', use: 'A transparent diagram: a light plate behind it in dark mode, or its dark version when there is one.' },
    { name: 'Image priority', use: 'The one picture above the fold: loads first.' },
  ],
  states: ['Loading (nothing for a second, then the plate)', 'Loaded', 'Failed ("Picture unavailable: {alt}")', 'Failed, decorative (collapsed)', 'Dark (darkSrc, or the diagram plate)', 'Enlarged (dialog)'],
  do: [
    'Describe what the picture shows that the text beside it does not.',
    'Give `width` and `height`, or a `ratio`, so the page does not move.',
    'Serve every picture from this app\'s origin; bring a third-party one through your media path.',
  ],
  dont: [
    'Start an alt with "Image of" or use the file name.',
    'Repeat the alt in the caption.',
    'Point `src` at another origin: its host learns who is looking.',
  ],
  a11y: [
    '`alt` is required; `alt=""` only with `decorative` (the `strata/image-alt` rail checks the pair).',
    'A failed picture says "Picture unavailable" and its alt in the box, so a sighted reader learns what is missing.',
    'With `enlarge` it is one button named "Enlarge: {alt}"; Enter or Space opens the dialog, Escape closes it, and focus returns to the button.',
    'The plate keeps a hairline in forced colours; reduced motion turns off the fade-in.',
  ],
  guards: ['Image.test.tsx'],
};

/** The keyboard map the contract test walks (with `enlarge`). */
export const keyboard = [
  { keys: 'tab', does: 'Focuses the enlarge button.' },
  { keys: 'enter', does: 'Opens the picture in a dialog.' },
  { keys: 'esc', does: 'Closes the dialog; focus returns to the button.' },
];
