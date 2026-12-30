/**
 * `BrowseBand`, in its own module apart from `Layout.tsx` so it ships with the
 * surfaces that have a secondary band, not with the first paint.
 */
import { useCallback, useEffect, useId, useState, type ReactNode } from 'react';
import { ChevronDown, PanelLeft } from 'lucide-react';
import { Button } from './Button';
import { BarBrowseRowContext } from './barBrowseRow';

/** Below this width a secondary band collapses behind a Browse control. */
const MD = 768;

function useBelowMd(): boolean {
  const query = `(max-width: ${MD - 0.02}px)`;
  const [narrow, setNarrow] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const m = window.matchMedia(query);
    const on = () => setNarrow(m.matches);
    on();
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, [query]);
  return narrow;
}

/**
 * A secondary band beside the content: a section nav, a file tree, a list of
 * projects. At `md` and up it sits beside the content at `--nav-width`. Below
 * `md` the content is what shows — a deep link lands on what it links to —
 * and the band is one "Browse" control that opens it over the content, full
 * width, until something in it is chosen (`onNavigate` closes it).
 */
export function BrowseBand({
  label, band, children, browseLabel = 'Browse', className = '', bandClassName = '', open: controlled, onOpenChange,
  bandId = 'section-nav', hideBand = false, rowUnderBar = false,
}: {
  /** The band's accessible name ("Control panel sections"). */
  label: string;
  /** `data-band` — which band this is (`file-tree`, `project-nav`); layout journeys measure bands by it. */
  bandId?: string;
  /** The band itself. A render function receives `close` for its links. */
  band: ReactNode | ((close: () => void) => ReactNode);
  /** The content. */
  children: ReactNode;
  browseLabel?: string;
  className?: string;
  bandClassName?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /**
   * Show the content alone (an administration surface's detail route folds
   * its section nav away). The content keeps its place in the tree, so
   * toggling this — or crossing `md` — never remounts the page under it.
   */
  hideBand?: boolean;
  /**
   * Set when the content draws its own bar (a drilled-in object): below `md`
   * the Browse row moves under that bar (`BarBrowseRowContext`) instead of
   * above it. The row stays here until a bar claims it.
   */
  rowUnderBar?: boolean;
}) {
  const narrow = useBelowMd();
  const [own, setOwn] = useState(false);
  const open = controlled ?? own;
  const setOpen = (v: boolean) => { onOpenChange?.(v); if (controlled === undefined) setOwn(v); };
  const id = useId();
  const close = () => setOpen(false);
  const rendered = typeof band === 'function' ? band(close) : band;

  // One shape at every width, so neither crossing `md` nor `hideBand`
  // remounts the band or the content: swapping trees between a section list
  // and its detail route would throw away the page's state and fetch
  // everything again.
  const showBand = !hideBand;
  const [claims, setClaims] = useState(0);
  const claim = useCallback(() => {
    setClaims((n) => n + 1);
    return () => setClaims((n) => n - 1);
  }, []);
  const row = narrow && showBand ? (
        <div className="shrink-0 flex items-center gap-2 border-b border-edge px-4 py-2">
          {/* A fill never enters the gutter. The button is not hung: its box
              (and its open and hover fill) starts on the content edge (the
              row's `px-4`, x = 16 at a phone's full width) and the glyph sits
              4 px inside it (`!pl-1`). A glyph exactly on the edge would
              touch the edge of a fill that starts there. */}
          <Button
            size="sm"
            variant="ghost"
            // The Browse control is a picker, so its open state gets the
            // open-trigger fill (`--fill-open`, the same token as every
            // open trigger), inset within the content edge: the box starts at
            // the row's `px-4` (x = 16), never in the gutter, and the glyph
            // sits 4 px inside it. The trailing chevron stays (a picker).
            className="!pl-1 aria-expanded:!bg-[var(--fill-open)] hover:text-ink"
            data-open-fill
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen(!open)}
          >
            {/* One glyph, open or shut — a "✕" beside a file name would read
                as "close" that file; the chevron's turn and the open fill say
                the band is open. */}
            <PanelLeft className="h-4 w-4" aria-hidden />
            {browseLabel}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
          </Button>
        </div>
      ) : null;
  // While the band is open the content (and its bar) is folded away, so the
  // row — with its close control — stays here, on top of the band.
  const underBar = rowUnderBar && claims > 0 && !open;
  // A new value each render on purpose: the row reflects `open` and the label.
  const slot = rowUnderBar ? { row, claim } : null;
  return (
    <div className={`flex flex-1 min-h-0 min-w-0 ${narrow ? 'flex-col' : ''} ${className}`}>
      {underBar ? null : row}
      {/* Both stay mounted below `md`: a band that loads something (a file
          tree that opens the README, a list that reports it is empty) must not
          stop doing so because it is folded away on a phone. */}
      {showBand ? (
        <aside
          id={id}
          aria-label={label}
          data-band={bandId}
          hidden={narrow && !open}
          className={narrow
            ? (open ? `flex-1 min-h-0 overflow-y-auto p-3 ${bandClassName}` : 'hidden')
            : `section-navigation ${bandClassName}`}
        >
          {rendered}
        </aside>
      ) : null}
      {/* The content is one column that fills the space beside the band (a plain child, a
          PageShell, a list page all run the full width), parted from the band by the page
          gutter while the band shows. Same element at every width, so nothing remounts. */}
      <div
        hidden={narrow && showBand && open}
        data-band-content
        className={narrow
          ? (showBand && open ? 'hidden' : 'flex flex-1 min-h-0 min-w-0 flex-col')
          : `flex flex-1 min-h-0 min-w-0 flex-col ${showBand ? 'band-content-gutter' : ''}`}
      >
        <BarBrowseRowContext.Provider value={slot}>
          {children}
        </BarBrowseRowContext.Provider>
      </div>
    </div>
  );
}

