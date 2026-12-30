import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'KitProvider',
  components: ['KitProvider', 'useKit'],
  summary: 'The kit\'s one seam to the product it is drawn in: how a path in the app is followed (`Link`), what a thrown value says (`errorFacts` and `errors`), where "Look up" on a trace id goes (`openTrace`) and the kit\'s own words (`strings`). Every value has a default, so the kit renders in isolation.',
  variants: [
    { name: 'value={kitConfig}', use: 'Your product\'s values, mounted once at each entry root of the app.' },
    { name: 'configureKit(config)', use: 'The same values for a render with no provider above it, such as a test.' },
    { name: 'no provider', use: 'The defaults: a plain link, the thrown value\'s own message, Retry where the caller offers one, no Look up.' },
  ],
  states: ['product values', 'defaults (isolation)'],
  do: [
    'Mount it once, at the root, above the router and the error boundary.',
    'Pass the product\'s resolver, so the kit says what the product means.',
  ],
  dont: [
    'Import a product module from a kit file; take the value through this provider instead.',
    'Swap the value while the tree is mounted; the error surfaces call its hooks on every render.',
  ],
  a11y: [
    'Draws nothing itself; the surfaces it configures keep their own contracts (`role="alert"`, the named Details disclosure).',
  ],
};
