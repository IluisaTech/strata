import type { ComponentDoc } from './docs/types';

export const doc: ComponentDoc = {
  entry: 'BrandMark',
  components: ['BrandMark'],
  summary: 'The mark of a system that is not ours (a connector type, a connection row, an identity provider), so a row says which system it is before any word is read. Vendor marks are their own published artwork, drawn in currentColor.',
  variants: [
    { name: 'brand', use: 'A value from the closed `BRANDS` set the connector registry sends; vendor artwork for github, stripe, postgres and mysql, a mechanism glyph for slack, webhook, rest, database and generic.' },
    { name: 'src', use: 'An operator-uploaded logo, for a system the platform cannot know in advance (a customer\'s identity provider). Wins over `brand`.' },
    { name: 'name', use: 'The system\'s name; with no artwork and no glyph its initial is drawn in a neutral tile, or a plug glyph when there is no name either.' },
    { name: 'size', use: '20 in a row (the default), 24 on a card, 28 on a hero.' },
  ],
  states: ['vendor artwork', 'mechanism glyph (muted ink)', 'uploaded image', 'initial in a neutral tile', 'plug glyph (no brand, no name)'],
  do: [
    'Put the system\'s name beside it as real text.',
    'Pass `name` as well as `brand`, so an unknown brand falls back to the right initial.',
    'Keep it at 24px or less in rows and cards; vendor marks are used nominatively.',
  ],
  dont: [
    'Redraw a vendor\'s mark; a brand without sourced artwork gets a glyph about the mechanism.',
    'Index the brand map with a string off the wire; pass it to `brand` and let `isBrand` guard it.',
    'Use your own product\'s logo as a fallback; it means you and nothing else.',
  ],
  a11y: [
    'Every drawn form (vendor, glyph, initial) is `aria-hidden="true"`; an uploaded image has `alt=""`. The name beside it is what a screen reader reads.',
    'Vendor marks take the ink of the surface, so their contrast is the text contrast of that surface.',
  ],
};
