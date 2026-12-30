import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'ProviderMark',
  components: ['ProviderMark'],
  summary: 'An AI model developer\'s or provider\'s mark beside its name, from sourced monochrome artwork in currentColor; a neutral initial when there is no sourced mark. It is a separate module so these paths ship with the AI screens only.',
  variants: [
    { name: 'who', use: 'The catalog\'s developer or provider key ("anthropic", "vertex-ai"); aliases map providers onto their developer\'s mark.' },
    { name: 'name', use: 'The display name; its initial is the fallback for a provider with no sourced mark.' },
    { name: 'size', use: '16 to 28px; 20 by default, beside a catalog row or a model page title.' },
  ],
  states: ['sourced mark', 'initial in a neutral tile (no sourced mark)'],
  do: [
    'Use it on AI catalog rows, model page titles and provider table rows, beside the name as text.',
    'Pass the catalog key unchanged as `who`; the alias table resolves it.',
  ],
  dont: [
    'Add a mark without a recorded public source; an unsourced provider gets its initial.',
    'Import it into a screen on the first-paint path; it exists to keep these paths out of that bundle.',
  ],
  a11y: [
    'The mark and the initial fallback are `aria-hidden="true"`; the name beside it carries the meaning.',
  ],
};
