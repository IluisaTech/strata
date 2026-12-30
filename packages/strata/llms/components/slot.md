# Slot

> A named element whose text, link, image, option, visibility or order can be edited or A/B/N tested without a release; the children are the default.

Import: `import { Slot, SlotOption, SlotSection, SlotProvider } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Layout and containers.

## When to use it
- Copy, a link, an image or a layout on a site that people will edit or test: a hero title, a call to action, the order of plans.
- kind="choice" with SlotOption to test whole layouts; kind="order" with SlotSection to test an order.

## Use something else when
- For values that differ per signed-in user; that is app data, not a slot.

## Variants
- `kind="text"`: Plain text: a heading, a lede, a button label. The children are the default.
- `kind="rich"`: Short formatted text; `default` is the children’s Markdown source.
- `kind="link"`: A label and an `href` (https, http, mailto or relative).
- `kind="image"`: An image’s `src` and required `alt`.
- `kind="choice"`: One of two or more prerendered `SlotOption`s: a layout, a section design.
- `kind="visible"`: A part that can be dropped.
- `kind="order"`: `SlotSection`s in a published order: plans, features.

## States
- no published value (the code default)
- published value from the bootstrap block
- choice unchosen (every option rendered, the first shown)
- choice chosen (one option)
- visible false (nothing rendered)

## Do
- Choose a stable dotted ID (`hero.title`, `pricing.cta`); metrics and history follow it.
- Write the ID, kind, default, option and section names as literals, so the manifest plugin can read them.
- Render the element itself with `as`, so no wrapper is added.
- Use `useSlot` where a component draws the value itself (an animated heading), and keep a `Slot` on the element the gateway rewrites.

## Don't
- Put markup in a text slot; use `rich`.
- Reuse an ID: the build fails on a duplicate.
- Hide options with a script; the stylesheet shows the first option when none is chosen.

## Accessibility
- A slot adds no role or name: the element keeps its own semantics.
- An image slot refuses a value without `alt` and keeps the default.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| Slot | `id` (required) | `string` |  | The slot ID: a dotted lower-case label, unique in the app (`hero.title`). |
| Slot | `kind` | `SlotKind` | `'text'` | `text` when absent. |
| Slot | `as` | `ElementType` |  | The element to render. `span` by default; `a` for a link, `img` for an image, `div` for a choice or an order. |
| Slot | `default` | `string \| boolean` |  | The default where children cannot state it: a rich slot's Markdown, a choice's default option (else the first), a visible slot's `false`. |
| Slot | `maxLength` | `number` |  | The longest value an editor may publish, for text slots. |
| Slot | `sections` | `readonly string[]` |  | An order slot's section keys, when its sections are rendered from data. |
| Slot | `href` | `string` |  | A link slot's default `href`. |
| Slot | `src` | `string` |  | An image slot's default `src`. |
| Slot | `alt` | `string` |  | An image slot's default `alt`; required. |
| Slot | `children` | `ReactNode` |  |  |
| SlotOption | `name` (required) | `string` |  | The option's or section's key: lower case, one label part. |
| SlotOption | `as` | `ElementType` | `'div'` | The element to render; `div` by default. |
| SlotOption | `children` | `ReactNode` |  |  |
| SlotSection | `name` (required) | `string` |  | The option's or section's key: lower case, one label part. |
| SlotSection | `as` | `ElementType` | `'div'` | The element to render; `div` by default. |
| SlotSection | `children` | `ReactNode` |  |  |
| SlotProvider | `value` (required) | `SlotBootstrap` |  |  |
| SlotProvider | `children` | `ReactNode` |  |  |

## Example

The code the site runs on its Slot page (`#/slot`), which has 1 more.

```tsx
import { Slot, SlotProvider } from '@iluisa/strata/kit';

/** The same heading with no published value (the code default) and with one, as the gateway's bootstrap block supplies it. */
export default function TextWithAPublishedValue() {
  return (
    <div className="page-content-read space-y-4">
      <div>
        <p className="text-small text-ink-muted">No published value</p>
        <Slot id="hero.title" as="h3" className="text-title text-ink">Ship it today</Slot>
      </div>
      <SlotProvider value={{ v: 1, slots: { 'hero.title': 'Deploy in a minute' }, assign: { 'hero-copy': 'b' } }}>
        <div>
          <p className="text-small text-ink-muted">Variant B published</p>
          <Slot id="hero.title" as="h3" className="text-title text-ink">Ship it today</Slot>
        </div>
      </SlotProvider>
    </div>
  );
}
```
