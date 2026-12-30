/**
 * `Breadcrumbs`: where this page sits, each parent one click away.
 *
 *   <Breadcrumbs
 *     items={[{ label: 'Acme', href: '/orgs/acme' }, { label: 'Payments', href: '/orgs/acme/payments' }]}
 *     current="api-gateway"
 *   />
 *
 * A `nav` landmark named "Breadcrumb" holding an ordered list. The last item
 * is this page (`aria-current="page"`, not a link). The separators are drawn,
 * not read.
 *
 * Long trails collapse: with more than three parents the middle ones go into a
 * "…" menu ("Show 3 more pages in the path"), keeping the first and the last two
 * (`overflow="menu-with-root"`, default); `overflow="menu"` keeps only the
 * last two; `overflow="wrap"` never collapses. The trail also folds to its
 * container (the collapse rule, `collapse.ts`, README "A row folds by its container"):
 * when the parents do not fit beside the page name, they go into the same
 * menu from the outside in (the root stays with `menu-with-root`, the
 * immediate parent goes last), so a narrow slot reads "Home / … / Bucket /
 * page". Every collapsed parent stays a real link in the menu.
 *
 * Links render through the kit's router link (`KitConfig.Link`, the `to`
 * prop), so a client-side router handles them; pass `link` to use another.
 * A label too long for its slot is cut with an ellipsis and its tooltip
 * shows the whole text.
 *
 * The styles are plain CSS (`Breadcrumbs.css`, classes `strata-breadcrumbs*`).
 */
import type { ComponentType, ReactNode } from 'react';
import { naturalWidth, useFold } from './collapse';
import { useKit, type KitLinkProps } from './KitProvider';
import { Menu } from './Menu';
import { Tooltip } from './Tooltip';

export interface BreadcrumbItem {
  /** The parent's name, as written on its page. */
  label: string;
  /** Where it goes. An item without one is drawn as text (a level that has no page). */
  href?: string;
  /** A stable key when two labels repeat. */
  id?: string;
}

export interface BreadcrumbsProps {
  /** The parents, outermost first. */
  items: BreadcrumbItem[];
  /** This page's name. */
  current: ReactNode;
  /**
   * `menu-with-root` (default): over three parents, the first and the last two stay and
   * the rest go into a "…" menu. `menu`: only the last two stay. `wrap`: all stay and wrap.
   */
  overflow?: 'menu-with-root' | 'menu' | 'wrap';
  /** The landmark's name. Default "Breadcrumb". */
  label?: string;
  /** The link component. Default: the kit's (`KitConfig.Link`). */
  link?: ComponentType<KitLinkProps>;
  className?: string;
}

/**
 * Which parents are drawn and which are in the menu, as indexes into `items`:
 * the count cap. `phone` is the 0.2 viewport rule, kept for callers; the
 * component passes `false` and folds by its container instead.
 */
export function crumbLayout(count: number, overflow: BreadcrumbsProps['overflow'], phone: boolean): { before: number[]; hidden: number[]; after: number[] } {
  const all = Array.from({ length: count }, (_, i) => i);
  if (overflow === 'wrap') return { before: all, hidden: [], after: [] };
  if (phone) {
    if (count <= 1) return { before: all, hidden: [], after: [] };
    return overflow === 'menu' ? { before: [], hidden: all, after: [] } : { before: [0], hidden: all.slice(1), after: [] };
  }
  if (count <= 3) return { before: all, hidden: [], after: [] };
  return overflow === 'menu'
    ? { before: [], hidden: all.slice(0, count - 2), after: all.slice(count - 2) }
    : { before: [0], hidden: all.slice(1, count - 2), after: all.slice(count - 2) };
}

function Sep() {
  return <span className="strata-breadcrumbs__sep" aria-hidden="true">/</span>;
}

export function Breadcrumbs({ items, current, overflow = 'menu-with-root', label = 'Breadcrumb', link, className = '' }: BreadcrumbsProps) {
  const kit = useKit();
  const Link = link ?? kit.Link;
  const keyOf = (i: number) => items[i].id ?? `${i}-${items[i].label}`;
  const capped = crumbLayout(items.length, overflow, false).hidden.map(keyOf);
  // Width: the parents fold outside-in (priority = depth, so the immediate
  // parent stays longest); the root is pinned with `menu-with-root`. The page
  // name keeps up to 12rem of its own width beside them, then truncates.
  const fold = useFold<HTMLElement>(
    items.map((_, i) => ({ key: keyOf(i), priority: i, pinned: overflow === 'menu-with-root' && i === 0 })),
    {
      enabled: overflow !== 'wrap', always: capped, gap: 4, more: 40,
      reserve: (root) => {
        const cur = root.querySelector<HTMLElement>('.strata-breadcrumbs__item--current');
        return cur ? Math.min(naturalWidth(cur), 192) : 0;
      },
    },
  );
  const out = new Set(overflow === 'wrap' ? [] : fold.folded);
  const all = items.map((_, i) => i);
  const hidden = all.filter((i) => out.has(keyOf(i)));
  const before = all.filter((i) => !out.has(keyOf(i)) && (hidden.length === 0 || i < hidden[0]));
  const after = all.filter((i) => !out.has(keyOf(i)) && hidden.length > 0 && i > hidden[0]);

  const crumb = (i: number) => {
    const it = items[i];
    return (
      <li key={keyOf(i)} data-fold-key={keyOf(i)} className="strata-breadcrumbs__item">
        {it.href
          ? <Tooltip content={it.label} whenTruncated describe={false}><Link to={it.href} className="strata-breadcrumbs__link">{it.label}</Link></Tooltip>
          : <Tooltip content={it.label} whenTruncated describe={false}><span className="strata-breadcrumbs__plain">{it.label}</span></Tooltip>}
        <Sep />
      </li>
    );
  };

  return (
    <nav ref={fold.ref} aria-label={label} className={`strata-breadcrumbs ${className}`.trim()} data-overflow={overflow} data-folded={overflow === 'wrap' ? undefined : hidden.length}>
      <ol className="strata-breadcrumbs__list">
        {before.map(crumb)}
        {hidden.length > 0 && (
          <li className="strata-breadcrumbs__item" data-fold-more>
            <Menu label="…" variant="ghost" size="icon-sm" aria-label={`Show ${hidden.length} more ${hidden.length === 1 ? 'page' : 'pages'} in the path`}>
              {hidden.map((i) => {
                const it = items[i];
                return it.href
                  ? <Link key={it.id ?? `${i}-${it.label}`} to={it.href} role="menuitem" className="strata-breadcrumbs__menu-link">{it.label}</Link>
                  : <span key={it.id ?? `${i}-${it.label}`} role="menuitem" aria-disabled="true" tabIndex={-1} className="strata-breadcrumbs__menu-link">{it.label}</span>;
              })}
            </Menu>
            <Sep />
          </li>
        )}
        {after.map(crumb)}
        <li className="strata-breadcrumbs__item strata-breadcrumbs__item--current">
          <span className="strata-breadcrumbs__current" aria-current="page">{current}</span>
        </li>
      </ol>
    </nav>
  );
}
