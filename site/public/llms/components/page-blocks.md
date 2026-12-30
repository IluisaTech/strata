# Page blocks

> Render a page and its shared parts from a registered set of blocks.

Import: `import {  } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Layout and containers.

## When to use it
- Use a page region for content unique to the route and a part for shared navigation.

## Use something else when
- For a single editable value. → `Slot` ([card](slot.md))

## Example

The code the site runs on its Page blocks page (`#/page-blocks`).

```tsx
import { Section } from '@iluisa/strata/kit';
import { block, createRegistry, defineBlock, definePage, definePart, link, PageProvider, region, Region, rich, text } from '@iluisa/strata/blocks';

const introduction = defineBlock({
  type: 'page.intro', label: 'Introduction',
  props: { title: text({ default: 'Product updates' }), body: rich({ default: 'Read the **latest release notes**.' }) },
  render: (props, ctx) => <Section title={<span {...ctx.prop('title')}>{props.title}</span>}>
    <div {...ctx.prop('body')} dangerouslySetInnerHTML={props.body} />
  </Section>,
});
const navLink = defineBlock({
  type: 'nav.link', label: 'Page link', props: { to: link({ default: { label: 'Updates', href: '#updates' } }) },
  render: (props, ctx) => <a {...ctx.prop('to')} href={props.to.href}>{props.to.label}</a>,
});
const header = definePart({ key: 'header', regions: { nav: region({ allow: ['nav.*'] }) },
  seed: { nav: [block(navLink, {}, { key: 'updates' })] } });
const home = definePage({ route: '/', title: 'Updates', template: 'home', parts: ['header'],
  regions: { main: region({ label: 'Main' }) }, seed: { main: [block(introduction, {}, { key: 'intro' })] } });
const registry = createRegistry({ blocks: [introduction, navLink], pages: [home], parts: [header] });

export default function PageAndNavigation() {
  return <PageProvider registry={registry} route="/">
    <div className="space-y-4">
      <nav aria-label="Updates navigation"><Region part="header" name="nav" /></nav>
      <div id="updates"><Region name="main" /></div>
    </div>
  </PageProvider>;
}
```
