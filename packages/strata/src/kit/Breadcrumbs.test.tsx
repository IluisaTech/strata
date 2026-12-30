// @vitest-environment jsdom
/**
 * Breadcrumbs: a named landmark, the page marked current, drawn separators,
 * and a long trail folded into a menu of real links.
 */
import { forwardRef } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { Breadcrumbs, crumbLayout, type BreadcrumbItem } from './Breadcrumbs';
import { KitProvider, KIT_DEFAULTS, type KitLinkProps } from './KitProvider';
import { doc, keyboard } from './Breadcrumbs.docs';
import { axeCheck } from './testing';

afterEach(cleanup);

const trail = (n: number): BreadcrumbItem[] => Array.from({ length: n }, (_, i) => ({ label: `Level ${i + 1}`, href: `/l/${i + 1}` }));

/** What a screen reader reads of the trail: text outside aria-hidden. */
function readText(el: Element): string {
  if (el.getAttribute('aria-hidden') === 'true') return '';
  return [...el.childNodes].map((n) => (n.nodeType === 3 ? n.textContent ?? '' : n instanceof Element ? readText(n) : '')).join('');
}

describe('crumbLayout', () => {
  it('keeps three parents, then folds the middle (first and last two stay)', () => {
    expect(crumbLayout(3, 'menu-with-root', false)).toEqual({ before: [0, 1, 2], hidden: [], after: [] });
    expect(crumbLayout(6, 'menu-with-root', false)).toEqual({ before: [0], hidden: [1, 2, 3], after: [4, 5] });
    expect(crumbLayout(6, 'menu', false)).toEqual({ before: [], hidden: [0, 1, 2, 3], after: [4, 5] });
    expect(crumbLayout(6, 'wrap', false).hidden).toEqual([]);
  });
  it('on a phone keeps the first parent, the menu and the page', () => {
    expect(crumbLayout(4, 'menu-with-root', true)).toEqual({ before: [0], hidden: [1, 2, 3], after: [] });
    expect(crumbLayout(1, 'menu-with-root', true)).toEqual({ before: [0], hidden: [], after: [] });
  });
});

describe('Breadcrumbs', () => {
  it('is a nav landmark with an ordered list, the page current and not a link', async () => {
    const { container } = render(<Breadcrumbs items={trail(2)} current="api-gateway" />);
    const nav = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(nav.querySelector('ol')).toBeTruthy();
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Level 1', 'Level 2']);
    const cur = nav.querySelector('[aria-current="page"]')!;
    expect(cur.textContent).toBe('api-gateway');
    expect(cur.closest('a')).toBeNull();
    expect(readText(nav)).toBe('Level 1Level 2api-gateway');
    expect(await axeCheck(container)).toEqual([]);
  });
  it('folds a long trail into a "Show N more" menu of real links', async () => {
    const user = userEvent.setup();
    const { container } = render(<Breadcrumbs items={trail(6)} current="Here" />);
    const nav = screen.getByRole('navigation');
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Level 1', 'Level 5', 'Level 6']);
    const more = screen.getByRole('button', { name: 'Show 3 more pages in the path' });
    expect(await axeCheck(container)).toEqual([]);
    await user.click(more);
    const items = screen.getAllByRole('menuitem');
    expect(items.map((i) => [i.textContent, i.getAttribute('href')])).toEqual([['Level 2', '/l/2'], ['Level 3', '/l/3'], ['Level 4', '/l/4']]);
    expect(await axeCheck(document.body)).toEqual([]);
  });
  it('renders through the kit link (router-agnostic)', () => {
    const RouterLink = forwardRef<HTMLAnchorElement, KitLinkProps>(({ to, ...rest }, ref) => <a ref={ref} href={`#${to}`} data-router="" {...rest} />);
    render(<KitProvider value={{ ...KIT_DEFAULTS, Link: RouterLink }}><Breadcrumbs items={trail(2)} current="x" /></KitProvider>);
    for (const a of screen.getAllByRole('link')) expect(a.hasAttribute('data-router')).toBe(true);
    expect(screen.getAllByRole('link')[0].getAttribute('href')).toBe('#/l/1');
  });
  it('draws a parent without a page as text', () => {
    render(<Breadcrumbs items={[{ label: 'Acme' }, { label: 'Payments', href: '/p' }]} current="x" />);
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual(['Payments']);
    expect(screen.getByText('Acme')).toBeTruthy();
  });
});

describe('keyboard contract (Breadcrumbs.docs keyboard)', () => {
  it('walks every key in the map', async () => {
    const user = userEvent.setup();
    render(<Breadcrumbs items={trail(5)} current="Here" />);
    for (const { keys } of keyboard) {
      if (keys === 'tab') {
        await user.tab();
        expect(document.activeElement!.textContent).toBe('Level 1');
        await user.tab();
        expect(document.activeElement!.getAttribute('aria-label')).toBe('Show 2 more pages in the path');
      } else if (keys === 'enter') {
        await user.keyboard('{Enter}');
        expect(screen.getAllByRole('menuitem')[0]).toBe(document.activeElement);
      } else if (keys === 'down') {
        await user.keyboard('{ArrowDown}');
        expect(document.activeElement!.textContent).toBe('Level 3');
      } else if (keys === 'esc') {
        await user.keyboard('{Escape}');
        expect(screen.queryByRole('menuitem')).toBeNull();
        expect(document.activeElement!.getAttribute('aria-label')).toBe('Show 2 more pages in the path');
      } else {
        throw new Error(`unwalked key ${keys}`);
      }
    }
  });
});

describe('planted regressions', () => {
  /** The checks: separators are not read; every collapsed parent with a page is a link. */
  const sepsSilent = (nav: Element) => [...nav.querySelectorAll('.strata-breadcrumbs__sep')].every((s) => s.getAttribute('aria-hidden') === 'true');
  const menuLinked = () => screen.getAllByRole('menuitem').every((m) => !!m.getAttribute('href'));

  it('a separator that becomes readable text is caught', () => {
    render(<Breadcrumbs items={trail(2)} current="x" />);
    const nav = screen.getByRole('navigation');
    expect(sepsSilent(nav)).toBe(true);
    nav.querySelector('.strata-breadcrumbs__sep')!.removeAttribute('aria-hidden');
    expect(sepsSilent(nav)).toBe(false);
  });
  it('a collapsed parent that loses its href is caught', async () => {
    const user = userEvent.setup();
    render(<Breadcrumbs items={trail(6)} current="x" />);
    await user.click(screen.getByRole('button', { name: 'Show 3 more pages in the path' }));
    expect(menuLinked()).toBe(true);
    screen.getAllByRole('menuitem')[1].removeAttribute('href');
    expect(menuLinked()).toBe(false);
  });
});

describe('Breadcrumbs docs', () => {
  it('covers the export', () => { expect(doc.components).toEqual(['Breadcrumbs']); });
});
