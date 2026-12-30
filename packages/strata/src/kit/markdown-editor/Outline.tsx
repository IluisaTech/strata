/**
 * The document's outline (Word's Navigation pane, Google Docs' document
 * outline): its headings of level 1 to 3, a press on one puts the caret there
 * and scrolls it to the top, and the section being read is marked as the text
 * scrolls (`aria-current="location"`). The shell docks it on the left (the
 * right in a right-to-left page) and folds it into a drawer when there is no
 * room (`collapse.ts`, the pane rule).
 */
import { X } from 'lucide-react';
import { forwardRef, useEffect, useLayoutEffect, useState } from 'react';
import { Button } from '../Button';
import type { RichHeading } from './rich/engine';
import type { CollabPeer } from './collabTypes';

export interface OutlineProps {
  headings: readonly RichHeading[];
  /** A heading's top on screen (px), or null when it cannot be measured. */
  top: (pos: number) => number | null;
  /** The element the text scrolls in (the section is read against its top). */
  scroller: HTMLElement | null;
  /** The bottom (px on screen) of anything stuck over the text, such as a document's sticky toolbar; the view starts below it. */
  coveredTo?: () => number;
  onGo: (pos: number) => void;
  /** Editing with others: who is in each section, by the heading's index ("Sam is editing" under it). */
  editing?: ReadonlyMap<number, readonly CollabPeer[]>;
  /** Hides the docked outline; without it there is no hide control (in a drawer, which has its own). */
  onHide?: () => void;
  hideRef?: React.Ref<HTMLButtonElement>;
}

/**
 * The section being read: the heading nearest the view's top. That is the first heading within `band` px below
 * the top (a section just starting is the one being read, as in Docs), else the last heading at or above the
 * top (a line's grace), -1 above the first. `viewTop` is below anything stuck over the text (the sticky toolbar).
 */
export function currentSection(tops: readonly (number | null)[], viewTop: number, grace = 16, viewBottom?: number, band = 0): number {
  // Scrolled to the end, a heading that cannot reach the top is current once it shows (else the last ones never are).
  const line = viewBottom ?? viewTop + grace;
  let at = -1;
  for (let i = 0; i < tops.length; i += 1) {
    const t = tops[i];
    if (t == null) continue;
    if (t <= line) at = i;
    else break;
  }
  if (viewBottom == null) {
    // A heading at the top (as after a press in the outline) is the one being read, a subheading under it or not.
    if (band <= grace || (at >= 0 && (tops[at] ?? 0) >= viewTop - grace)) return at;
    // The first heading starting in the band below the top, past the one already at it.
    for (let i = at + 1; i < tops.length; i += 1) {
      const t = tops[i];
      if (t == null) continue;
      return t <= viewTop + band ? i : at;
    }
    return at;
  }
  // At the end: the last heading in view, or the one above the view when none shows.
  return at >= 0 && (tops[at] ?? 0) > viewTop + grace ? at : currentSection(tops, viewTop, grace, undefined, band);
}

/** How far below the view's top a heading still counts as the section being read (px): a quarter of the view, at most 160. */
export const sectionBand = (viewHeight: number) => Math.max(16, Math.min(160, viewHeight / 4));

/** "Sam Okafor" → "Sam": the outline's margin is narrow, and the avatar stack has the full names. */
const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

export const Outline = forwardRef<HTMLElement, OutlineProps>(function Outline({ headings, top, scroller, coveredTo, onGo, editing, onHide, hideRef }, ref) {
  const [current, setCurrent] = useState(-1);
  const [, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    // Capture: the text's own box or the page scrolling both move the headings.
    document.addEventListener('scroll', bump, { passive: true, capture: true });
    window.addEventListener('resize', bump);
    return () => { document.removeEventListener('scroll', bump, { capture: true }); window.removeEventListener('resize', bump); };
  }, []);
  useLayoutEffect(() => {
    const view = scroller?.getBoundingClientRect();
    // The part of the text on screen: the box's own view, cut to the window and to below the sticky toolbar
    // (a document scrolls with the page, so its box's top is long gone above the window).
    const viewTop = Math.max(view?.top ?? 0, 0, coveredTo?.() ?? 0);
    const viewBottom = Math.min(view?.bottom ?? window.innerHeight, window.innerHeight);
    const ownEnd = !!scroller && scroller.scrollHeight > scroller.clientHeight && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
    const page = document.scrollingElement;
    const pageEnd = !!page && page.scrollHeight > page.clientHeight && page.scrollTop > 0 && page.scrollTop + page.clientHeight >= page.scrollHeight - 1;
    const atEnd = ownEnd || (pageEnd && !!view && view.bottom <= window.innerHeight + 1);
    const next = currentSection(headings.map((h) => top(h.pos)), viewTop, 16, atEnd ? viewBottom : undefined, sectionBand(viewBottom - viewTop));
    if (next !== current) setCurrent(next);
  });
  const least = headings.reduce((m, h) => Math.min(m, h.level), 3);
  return (
    <nav ref={ref} className="strata-md-outline" aria-label="Outline">
      {onHide && (
        <div className="strata-md-outline__head">
          <span className="strata-md-outline__title" aria-hidden>Outline</span>
          <Button ref={hideRef} variant="ghost" size="icon-sm" aria-label="Hide outline" aria-expanded onClick={onHide}>
            <X aria-hidden className="h-4 w-4" />
          </Button>
        </div>
      )}
      {headings.length > 0 ? (
        <ol className="strata-md-outline__list">
          {headings.map((h, i) => (
            <li key={`${h.pos}-${i}`} style={{ ['--strata-md-outline-depth' as string]: String(h.level - least) }}>
              <button
                type="button"
                className="strata-md-outline__item"
                aria-current={i === current ? 'location' : undefined}
                onClick={() => onGo(h.pos)}
              >
                {h.text}
              </button>
              {!!editing?.get(i)?.length && (
                <span className="strata-md-outline__who">
                  {editing.get(i)!.map((p) => (
                    <span key={p.clientId} className="strata-md-outline__peer" data-tint={p.tint} data-idle={p.idle ? '' : undefined}>
                      {firstName(p.user.name)}
                    </span>
                  )).reduce<React.ReactNode[]>((acc, el, k, all) => [...acc, k > 0 ? (k === all.length - 1 ? ' and ' : ', ') : null, el], [])}
                  {' '}{editing.get(i)!.length > 1 ? 'are' : 'is'} editing
                </span>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="strata-md-outline__empty">No headings</p>
      )}
    </nav>
  );
});
