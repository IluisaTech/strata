# BrandMark

> Which outside system a row is about (a connector, an identity provider), as its mark, before any word is read.

Import: `import { BrandMark } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Status.

## When to use it
- Beside the name of a system that is not yours: a connection, an integration, a sign-in provider.
- Pass `brand` from the closed `BRANDS` set and `name` as well, so an unknown brand falls back to the right initial.
- Pass `src` only for a logo an operator uploaded, such as a customer's own identity provider.

## Use something else when
- For what kind of thing a row is (a protocol, a scope). → `TypeTag` ([card](type-tag.md))
- For a state. → `StatusTag` ([card](status-tag.md))

## It replaces
- A hand-placed vendor logo: an `img` per row, fetched at runtime; `BrandMark` draws the vendor's own artwork bundled with the kit, in the ink of the surface.

## Variants
- `brand`: A value from the closed `BRANDS` set the connector registry sends; vendor artwork for github, stripe, postgres and mysql, a mechanism glyph for slack, webhook, rest, database and generic.
- `src`: An operator-uploaded logo, for a system the platform cannot know in advance (a customer's identity provider). Wins over `brand`.
- `name`: The system's name; with no artwork and no glyph its initial is drawn in a neutral tile, or a plug glyph when there is no name either.
- `size`: 20 in a row (the default), 24 on a card, 28 on a hero.

## States
- vendor artwork
- mechanism glyph (muted ink)
- uploaded image
- initial in a neutral tile
- plug glyph (no brand, no name)

## Do
- Put the system's name beside it as real text.
- Pass `name` as well as `brand`, so an unknown brand falls back to the right initial.
- Keep it at 24px or less in rows and cards; vendor marks are used nominatively.

## Don't
- Redraw a vendor's mark; a brand without sourced artwork gets a glyph about the mechanism.
- Index the brand map with a string off the wire; pass it to `brand` and let `isBrand` guard it.
- Use your own product's logo as a fallback; it means you and nothing else.

## Accessibility
- Every drawn form (vendor, glyph, initial) is `aria-hidden="true"`; an uploaded image has `alt=""`. The name beside it is what a screen reader reads.
- Vendor marks take the ink of the surface, so their contrast is the text contrast of that surface.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| BrandMark | `name` | `string` |  | The system's name. With no artwork and no glyph, the mark falls back to its **initial** in a neutral tile, never to a generic logo that could be mistaken for another vendor's. |
| BrandMark | `brand` | `string` |  | The registry's `brand`. Anything outside `BRANDS` falls back. |
| BrandMark | `src` | `string` |  | An uploaded logo's URL, for a system the platform cannot know in advance. Wins over `brand` — an operator who uploaded a logo meant it. |
| BrandMark | `size` | `number` | `20` | Rendered edge, in pixels. 20 in a row, 24 on a card, 28 on a hero. |
| BrandMark | `className` | `string` | `''` |  |
| BrandMark | `testId` | `string` |  | Only a test hook on the element; never rendered to the user. It is `data-brand-mark-**id**` and not `data-brand-mark`, because `Mark` already uses the bare attribute as a boolean flag and one attribute meaning two things is how a selector quietly starts matching the wrong element. |

## Example

The code the site runs on its BrandMark page (`#/brand-mark`), which has 1 more.

```tsx
import { BrandMark } from '@iluisa/strata/kit';

const SYSTEMS = [
  { brand: 'github', name: 'GitHub' },
  { brand: 'postgres', name: 'Postgres' },
  { brand: 'slack', name: 'Slack' },
  { brand: 'webhook', name: 'Webhook' },
];

export default function InARow() {
  return (
    <div className="space-y-2 text-sm text-ink">
      {SYSTEMS.map((s) => (
        <div key={s.brand} className="flex items-center gap-2">
          <BrandMark brand={s.brand} name={s.name} />
          {s.name}
        </div>
      ))}
    </div>
  );
}
```
