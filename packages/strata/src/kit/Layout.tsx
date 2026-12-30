/**
 * The page's frame: where the landmark, the heading, the form footer and a
 * secondary band go.
 *
 * The app frame is your app's own root: it renders the one
 * `<main id="main-content">`, with the page gutter (`p-8` in the README's Get started).
 *
 *  - `PageShell` — one routed screen inside that `<main>`: a `<section>` with
 *    exactly one `h1`. Never render a second `<main>` inside it.
 *  - `StandalonePage` — the `<main>` for a page drawn without the app frame
 *    (sign-in, the OAuth callback, consent), so those still have a landmark.
 *  - `FormActions` (`Actions.tsx`) — the one form footer: Cancel, then the primary, right
 *    aligned and last. `sticky` on a page; plain inside a `Drawer` footer.
 *  - `Stepper` — the one step indicator: a numbered row (or a rail with each
 *    step's answer) at `md` and up, "Step 2 of 5 · Location" below it.
 *  - A page heading's actions go in `PageHeading`'s `action` and `secondary`: the primary
 *    stays, and below `md` the secondaries fold into one ⋯ menu.
 *  - `BrowseBand` — a secondary band beside the content (a section nav, a
 *    file tree, a project list). Beside it at `md` and up; below, a "Browse"
 *    control that opens it full width, so a deep link shows its content.
 *  - `IdMeta` — an identifier, where one has to be shown: small, mono, with a
 *    Copy button. Never the primary text of a row or a value (`expectRails` checks it).
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { headingAt, useHeadingLevel } from './Surfaces';

/** One routed screen inside the app's one `<main>`: a section with exactly one `h1`. */
export function PageShell({
  className = '', srTitle, fallbackTitle, children, label, tabIndex, width,
}: {
  /**
   * Draws the page's one content column, which owns both edges: `fill` the
   * surface, `list` 72rem, `read` 48rem. What is inside fills it and sets no
   * side padding or width of its own. Without it the caller draws the column.
   */
  width?: 'fill' | 'list' | 'read';
  className?: string;
  /**
   * `0` when the section is itself the scroll container and may hold nothing
   * focusable (a read-only page): axe's `scrollable-region-focusable`.
   */
  tabIndex?: number;
  /**
   * A visually hidden `h1` (the frame's level inside a `HeadingLevel`), for a surface whose identity is a path or a
   * picture rather than a heading (a file browser's breadcrumb, a chat's
   * conversation). Every route has exactly one `h1`; this is how a surface
   * without a visible title keeps that true.
   */
  srTitle?: string;
  /**
   * A visually hidden `h1` that exists **only while nothing inside renders
   * one**. Give it the screen's name, so a loading
   * state, a not-found or a screen that has not been given its heading yet is
   * still a page with a name, and a screen that has one never gets two.
   */
  fallbackTitle?: string;
  /** Names the region when there is no heading inside it to do so. */
  label?: string;
  /** The page's content, drawn inside the `<section>` after any hidden `h1`. */
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [needsFallback, setNeedsFallback] = useState(false);
  // The page's title level is the one `PageHeading` takes in the same frame: `h1` on a page, the frame's
  // level inside a `HeadingLevel` (an example on a docs page).
  const framed = useHeadingLevel();
  const Title = headingAt(framed, 0) ?? (framed === 'section' ? 'h2' : framed === 'h2' ? 'h2' : 'h1');
  useLayoutEffect(() => {
    if (!fallbackTitle) return undefined;
    const el = ref.current;
    if (!el) return undefined;
    const check = () => setNeedsFallback(!el.querySelector(`${Title}:not([data-fallback-title])`));
    check();
    if (typeof MutationObserver === 'undefined') return undefined;
    const obs = new MutationObserver(check);
    obs.observe(el, { subtree: true, childList: true });
    return () => obs.disconnect();
  }, [fallbackTitle, Title]);
  return (
    <section ref={ref} data-page-shell className={`relative ${className ?? ''}`.trim()} aria-label={label} tabIndex={tabIndex}>
      {srTitle && <Title className="sr-only">{srTitle}</Title>}
      {fallbackTitle && needsFallback && <Title className="sr-only" data-fallback-title>{fallbackTitle}</Title>}
      {width ? <PageColumn width={width}>{children}</PageColumn> : children}
    </section>
  );
}

/**
 * The page's one content column: it alone owns the left and right edges and
 * the width. `PageShell width` draws it; a shell with a band beside its pages
 * draws it inside the band.
 */
export function PageColumn({ width = 'fill', className = '', children }: {
  /** `fill` the surface, `list` 72rem, `read` 48rem. */
  width?: 'fill' | 'list' | 'read';
  className?: string;
  /** What fills the column. It sets no side padding or width of its own. */
  children: ReactNode;
}) {
  return <div className={`page-content${width === 'fill' ? '' : ` page-content-${width}`}${className ? ` ${className}` : ''}`}>{children}</div>;
}

/** The `<main>` of a page drawn without the app frame (sign-in, consent). */
export function StandalonePage({ className = '', children }: {
  className?: string;
  /** The page's content. It is drawn inside `<main id="main-content">`, the target for a skip link. */
  children: ReactNode;
}) {
  return (
    <main id="main-content" tabIndex={-1} className={`focus:outline-none ${className}`}>
      {children}
    </main>
  );
}

