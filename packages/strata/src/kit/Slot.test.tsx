// @vitest-environment jsdom
/**
 * Slot: unchanged markup with no published value, hydration that matches a
 * gateway rewrite, every kind, and `trackId` on the kit's click targets.
 */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import type { ReactNode } from 'react';
import { Slot, SlotOption, SlotProvider, SlotSection, useSlot } from './Slot';
import { Button, LinkButton } from './Button';
import { ClickableCard } from './Surfaces';
import { getSlot, isSafeHref, parseBootstrap, resetBootstrap, slotAttrs } from '../slots/core';

const strip = (html: string) => html.replace(/ data-iluisa-(?:slot|id|option|section)="[^"]*"/g, '');

function boot(slots: Record<string, unknown>, assign: Record<string, string> = {}) {
  const script = document.createElement('script');
  script.type = 'application/json';
  script.id = '__iluisa';
  script.textContent = JSON.stringify({ v: 1, slots, assign });
  document.head.appendChild(script);
  resetBootstrap();
}

beforeEach(() => resetBootstrap());
afterEach(() => {
  cleanup();
  document.getElementById('__iluisa')?.remove();
  document.body.innerHTML = '';
  resetBootstrap();
});

/** Server-render, apply the gateway's rewrite, then hydrate; report React's repairs and warnings. */
async function hydrateAfterRewrite(tree: ReactNode, rewrite: (root: HTMLElement) => void, slots: Record<string, unknown>) {
  const root = document.createElement('div');
  root.innerHTML = renderToString(<>{tree}</>);
  rewrite(root);
  document.body.appendChild(root);
  boot(slots);
  const recoverable = vi.fn();
  const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  await act(async () => { hydrateRoot(root, <>{tree}</>, { onRecoverableError: recoverable }); });
  const result = { recoverable: recoverable.mock.calls.length, errors: errors.mock.calls.length, html: root.innerHTML };
  errors.mockRestore();
  return result;
}

describe('no published value', () => {
  it('renders the element as written, plus the slot attributes only', () => {
    const plain = renderToString(<h1 className="hero">Ship it today</h1>);
    const slotted = renderToString(<Slot id="hero.title" as="h1" className="hero">Ship it today</Slot>);
    expect(slotted).toBe('<h1 class="hero" data-iluisa-slot="hero.title" data-iluisa-id="hero.title">Ship it today</h1>');
    expect(strip(slotted)).toBe(plain);
  });

  it('keeps non-text children of a text slot as they are', () => {
    const plain = renderToString(<p>Plans from <b>$20</b></p>);
    expect(strip(renderToString(<Slot id="x.y" as="p">Plans from <b>$20</b></Slot>))).toBe(plain);
  });

  it('renders every option of a choice, and the sections of an order in code order', () => {
    const html = renderToString(
      <Slot id="home.layout" kind="choice" as="div">
        <SlotOption name="a">A</SlotOption>
        <SlotOption name="b" data-nosnippet="">B</SlotOption>
      </Slot>,
    );
    expect(html).toBe('<div data-iluisa-slot="home.layout" data-iluisa-id="home.layout"><div data-iluisa-option="a">A</div><div data-nosnippet="" data-iluisa-option="b">B</div></div>');
    const order = renderToString(
      <Slot id="pricing.plans" kind="order" as="ul" sections={['one', 'two']}>
        <SlotSection as="li" name="one">1</SlotSection>
        <SlotSection as="li" name="two">2</SlotSection>
      </Slot>,
    );
    expect(strip(order)).toBe('<ul><li>1</li><li>2</li></ul>');
  });
});

describe('a published value', () => {
  it('reads the bootstrap block before the first render', () => {
    boot({ 'hero.title': 'Deploy in a minute' });
    const { container } = render(<Slot id="hero.title" as="h1">Ship it today</Slot>);
    expect(container.textContent).toBe('Deploy in a minute');
  });

  it('hydrates a gateway-rewritten text node with no repair and no warning', async () => {
    const tree = <main><Slot id="hero.title" as="h1">Ship it today</Slot><p>Rest of the page</p></main>;
    const out = await hydrateAfterRewrite(tree, (root) => { root.querySelector('[data-iluisa-slot="hero.title"]')!.textContent = 'Deploy in a minute'; }, { 'hero.title': 'Deploy in a minute' });
    expect(out).toMatchObject({ recoverable: 0, errors: 0 });
    expect(out.html).toContain('Deploy in a minute');
  });

  it('without the bootstrap block the same rewrite is repaired (why the block exists)', async () => {
    const tree = <main><Slot id="hero.title" as="h1">Ship it today</Slot></main>;
    const out = await hydrateAfterRewrite(tree, (root) => { root.querySelector('h1')!.textContent = 'Deploy in a minute'; }, {});
    expect(out.recoverable + out.errors).toBeGreaterThan(0);
  });

  it('hydrates a choice the gateway reduced to one option', async () => {
    const tree = (
      <Slot id="home.layout" kind="choice">
        <SlotOption name="a">A</SlotOption>
        <SlotOption name="b">B</SlotOption>
      </Slot>
    );
    const out = await hydrateAfterRewrite(tree, (root) => root.querySelector('[data-iluisa-option="a"]')!.remove(), { 'home.layout': 'b' });
    expect(out).toMatchObject({ recoverable: 0, errors: 0 });
    expect(out.html).not.toContain('>A<');
  });

  it('reorders sections and hydrates the reordered HTML', async () => {
    const tree = (
      <Slot id="pricing.plans" kind="order" as="ul" sections={['one', 'two', 'three']}>
        {['one', 'two', 'three'].map((n) => <SlotSection key={n} as="li" name={n}>{n}</SlotSection>)}
      </Slot>
    );
    const out = await hydrateAfterRewrite(tree, (root) => {
      const ul = root.querySelector('ul')!;
      const [a, b, c] = [...ul.children];
      ul.replaceChildren(c, a, b);
    }, { 'pricing.plans': ['three', 'one', 'two'] });
    expect(out).toMatchObject({ recoverable: 0, errors: 0 });
    expect([...document.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['three', 'one', 'two']);
  });

  it('refuses an order that is not a permutation of the sections', () => {
    boot({ 'p.o': ['two'] });
    const { container } = render(
      <Slot id="p.o" kind="order" sections={['one', 'two']}>
        <SlotSection name="one">1</SlotSection>
        <SlotSection name="two">2</SlotSection>
      </Slot>,
    );
    expect(container.textContent).toBe('12');
  });

  it('drops a visible slot set to false, and renders rich HTML as given', () => {
    boot({ 'banner.show': false, 'hero.title': 'Build the app.<br>The rest comes with it.' });
    const { container } = render(<>
      <Slot id="banner.show" kind="visible">Banner</Slot>
      <Slot id="hero.title" kind="rich" default="Build">Build</Slot>
    </>);
    expect(container.innerHTML).toBe('<div data-iluisa-slot="hero.title" data-iluisa-id="hero.title">Build the app.<br>The rest comes with it.</div>');
  });

  it('sets a link and refuses a script href', () => {
    boot({ 'cta.main': { label: 'Start', href: '/start' }, 'cta.bad': { label: 'x', href: 'javascript:alert(1)' } });
    const { container } = render(<>
      <Slot id="cta.main" kind="link" href="/signup">Sign up</Slot>
      <Slot id="cta.bad" kind="link" href="/safe">Safe</Slot>
    </>);
    const [main, bad] = [...container.querySelectorAll('a')];
    expect([main.getAttribute('href'), main.textContent]).toEqual(['/start', 'Start']);
    expect([bad.getAttribute('href'), bad.textContent]).toEqual(['/safe', 'Safe']);
  });

  it('sets an image and refuses one without alt text', () => {
    boot({ 'hero.img': { src: '/a.webp', alt: 'A', srcset: '/a.webp 1x' }, 'hero.img2': { src: '/b.webp', alt: '' } });
    const { container } = render(<>
      <Slot id="hero.img" kind="image" src="/d.webp" alt="D" />
      <Slot id="hero.img2" kind="image" src="/d.webp" alt="D" />
    </>);
    const [a, b] = [...container.querySelectorAll('img')];
    expect([a.getAttribute('src'), a.getAttribute('alt'), a.getAttribute('srcset')]).toEqual(['/a.webp', 'A', '/a.webp 1x']);
    expect([b.getAttribute('src'), b.getAttribute('alt')]).toEqual(['/d.webp', 'D']);
  });

  it('an explicit provider wins over the page block, and useSlot reports the value', () => {
    boot({ 'hero.title': 'From the page' });
    let seen: string | undefined;
    function Probe() { seen = useSlot('hero.title'); return null; }
    render(<SlotProvider value={{ v: 1, slots: { 'hero.title': 'From the provider' }, assign: {} }}><Probe /></SlotProvider>);
    expect(seen).toBe('From the provider');
  });
});

describe('framework-agnostic helpers', () => {
  it('parses only a version-1 block', () => {
    expect(parseBootstrap('{"v":2,"slots":{"a":"b"}}').slots).toEqual({});
    expect(parseBootstrap('not json').slots).toEqual({});
    expect(parseBootstrap('{"v":1,"slots":{"a":"b"},"assign":{"e":"b","bad":1}}')).toEqual({ v: 1, slots: { a: 'b' }, assign: { e: 'b' } });
  });

  it('getSlot falls back to the default for a missing or wrong-shaped value', () => {
    const bootstrap = parseBootstrap('{"v":1,"slots":{"a.b":"New","c.d":7}}');
    expect(getSlot('a.b', 'Old', { bootstrap })).toBe('New');
    expect(getSlot('c.d', 'Old', { bootstrap })).toBe('Old');
    expect(getSlot('e.f', 'Old', { bootstrap })).toBe('Old');
  });

  it('slotAttrs marks any element', () => {
    expect(slotAttrs('hero.title')).toEqual({ 'data-iluisa-slot': 'hero.title', 'data-iluisa-id': 'hero.title' });
  });

  it('allows https, http, mailto and relative links only', () => {
    for (const ok of ['https://x.dev', 'http://x.dev', 'mailto:a@b.c', '/docs', 'docs/a', '#top', '?q=1']) expect(isSafeHref(ok)).toBe(true);
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//evil.dev', 'vbscript:x', '']) expect(isSafeHref(bad)).toBe(false);
  });
});

describe('trackId', () => {
  it('names Button, LinkButton and ClickableCard for interaction analytics', () => {
    const { container } = render(<>
      <Button trackId="pricing.start">Start</Button>
      <LinkButton href="/docs" trackId="home.docs">Docs</LinkButton>
      <ClickableCard onClick={() => undefined} trackId="plans.team">Team</ClickableCard>
      <Button>Untracked</Button>
    </>);
    const ids = [...container.querySelectorAll('button, a')].map((el) => el.getAttribute('data-iluisa-id'));
    expect(ids).toEqual(['pricing.start', 'home.docs', 'plans.team', null]);
  });
});

describe('a text slot on a link', () => {
  it('keeps the element’s href and changes only the label', () => {
    expect(renderToString(<Slot id="pricing.cta" as="a" href="mailto:a@b.co" className="btn">Request access</Slot>))
      .toBe('<a href="mailto:a@b.co" class="btn" data-iluisa-slot="pricing.cta" data-iluisa-id="pricing.cta">Request access</a>');
    const { container } = render(
      <SlotProvider value={{ v: 1, slots: { 'pricing.cta': 'Start free' }, assign: {} }}>
        <Slot id="pricing.cta" as="a" href="mailto:a@b.co">Request access</Slot>
      </SlotProvider>,
    );
    const a = container.querySelector('a')!;
    expect([a.getAttribute('href'), a.textContent]).toEqual(['mailto:a@b.co', 'Start free']);
  });
});
