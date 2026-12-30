// Shared by the blocks tests: a small site with a header part, a home page and nested regions.
import { block, boolean, choice, createRegistry, defineBlock, definePage, definePart, image, link, list, number, region, rich, text } from '../../blocks/define';

export const Hero = defineBlock({
  type: 'home.hero', label: 'Hero', category: 'Headers',
  props: {
    title: text({ max: 48, default: 'Secure the frontier.' }),
    lede: rich({ default: 'Run **anything**, anywhere.' }),
    cta: link({ default: { label: 'Request access', href: '/access' } }),
    tone: choice(['plain', 'bold'] as const),
  },
  render: (p, ctx) => (
    <section className={`hero hero-${p.tone}`}>
      <h1 {...ctx.prop('title')}>{p.title}</h1>
      <div {...ctx.prop('lede')} dangerouslySetInnerHTML={p.lede} />
      <a {...ctx.prop('cta')} href={p.cta.href}>{p.cta.label}</a>
    </section>
  ),
});

export const Features = defineBlock({
  type: 'home.features', label: 'Features',
  props: {
    heading: text({ default: 'Why' }),
    items: list({ title: text(), body: rich() }, { max: 6, default: [{ title: 'Fast', body: 'Very *fast*.' }] }),
    columns: number({ min: 1, max: 4, default: 3 }),
    framed: boolean(),
  },
  render: (p, ctx) => (
    <section data-columns={p.columns} data-framed={p.framed ? '' : undefined}>
      <h2 {...ctx.prop('heading')}>{p.heading}</h2>
      <ul>{p.items.map((it) => <li key={it.id} {...ctx.item(it.id)}><b>{it.title}</b><span dangerouslySetInnerHTML={it.body} /></li>)}</ul>
    </section>
  ),
});

export const Picture = defineBlock({
  type: 'media.picture', label: 'Picture',
  props: { img: image() },
  render: (p, ctx) => (p.img ? <img {...ctx.prop('img')} src={p.img.src} alt={p.img.alt ?? ''} /> : <div>No picture</div>),
});

export const Columns = defineBlock({
  type: 'layout.columns', label: 'Columns',
  props: { left: region({ label: 'Left', max: 3 }), right: region({ label: 'Right' }) },
  render: (p) => <div className="cols"><div>{p.left}</div><div>{p.right}</div></div>,
});

export const NavLink = defineBlock({
  type: 'nav.link', label: 'Nav link',
  props: { to: link({ default: { label: 'Docs', href: '/docs' } }) },
  render: (p, ctx) => <a {...ctx.prop('to')} href={p.to.href}>{p.to.label}</a>,
});

export const header = definePart({
  key: 'header',
  regions: { nav: region({ label: 'Navigation', allow: ['nav.*'], max: 6 }) },
  seed: { nav: [block(NavLink, {}, { key: 'docs' }), block(NavLink, { to: { label: 'Blog', href: '/blog' } }, { key: 'blog' })] },
});

export const home = definePage({
  route: '/', template: 'home', title: 'Home', parts: ['header'],
  regions: { main: region({ label: 'Main', max: 10 }), aside: region({ label: 'Aside', allow: ['media.*'] }) },
  seed: {
    main: [
      block(Hero, {}, { key: 'hero' }),
      block(Columns, {}, { key: 'cols', regions: { left: [block(Picture, { img: { asset: '/a.png', alt: 'A cat' } }, { key: 'pic' })], right: [] } }),
      block(Features, {}, { key: 'features' }),
    ],
    aside: [],
  },
});

export const registry = createRegistry({ blocks: [Hero, Features, Picture, Columns, NavLink], pages: [home], parts: [header], assets: [{ path: '/a.png' }, { path: '/b.png' }] });
