/**
 * The bar is always the top row. When an object drills a section band, its
 * bar is drawn inside the band's content, so on a phone the band's "Browse"
 * row would sit above it. `BrowseBand` offers the row here instead; the app
 * header inside claims it and draws it right under itself. Unclaimed (no bar
 * yet, e.g. while loading), the band draws the row itself, so the navigation
 * is never lost.
 *
 * Its own module, with nothing but a context: the app header is on the first
 * paint, `BrowseBand` is not.
 */
import { createContext, type ReactNode } from 'react';

export interface BarBrowseRow {
  /** The row to draw under the bar. */
  row: ReactNode;
  /** Take the row; the returned function gives it back. */
  claim: () => () => void;
}

export const BarBrowseRowContext = createContext<BarBrowseRow | null>(null);
