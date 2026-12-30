/**
 * `IdMeta` and `Disclosure`, kept out of `Layout.tsx` for the same
 * first-paint reason as `Actions.tsx`.
 */
import { useEffect, useState, type ComponentPropsWithoutRef, type ReactElement, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { DISCLOSURE_LABEL, DISCLOSURE_LABEL_QUIET, DisclosureChevron } from './SectionDisclosure';
import { Button } from './Button';
import { flowHeight, motionReduced } from './motion';
import { useKit } from './KitProvider';

/**
 * A link to a code identifier inside a line (a branch, a commit SHA, a run
 * number): the value in ink with tabular figures, as `IdMeta` draws it, and no
 * underline at rest, so a row of them reads as values, not as a row of links.
 * Hover and keyboard focus draw the link colour and underline. It follows the
 * app's router (`KitConfig.Link`). `title` defaults to the full value, for a
 * shortened one ("a1b2c3d").
 */
export function IdLink({ to, children, title, className = '', ...rest }: {
  /** Where it goes: a path in the app. */
  to: string;
  /** The identifier as shown ("main", "a1b2c3d", "#482"). */
  children: ReactNode;
  /** The full value, when the shown one is shortened. */
  title?: string;
  className?: string;
  [data: `data-${string}`]: string | undefined;
}) {
  const { Link } = useKit();
  return <Link to={to} title={title} className={`s-id-link ${className}`.trim()} data-id-link="" {...rest}>{children}</Link>;
}

/**
 * An identifier, shown as meta: small, mono, with its own Copy button.
 * For the one fact a developer needs to paste (a client id, an issuer) — never
 * the name of a row.
 */
export function IdMeta({ value, label = 'Copy', className = '', wrap = false }: {
  /** The identifier to show and copy. Truncated to one line unless `wrap` is set. */
  value: string;
  /** The Copy button's accessible verb; it is read as "<label> <value>". Default `'Copy'`. */
  label?: string;
  className?: string;
  /**
   * Break a long value across lines instead of truncating it, for a value a
   * person has to read in full before pasting (a DNS record).
   */
  wrap?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <span className={`inline-flex min-w-0 ${wrap ? 'items-start' : 'items-center'} gap-1 ${className}`}>
      <code className={`${wrap ? 'break-all pt-1' : 'truncate'} font-sans tabular-nums text-xs text-ink-muted`}>{value}</code>
      <Button
        variant="ghost"
        size="icon-sm"
        // The 28 px target overlaps the line
        // instead of growing it, and its glyph's right edge sits on the
        // value column's edge (the glyph is inset 7 px in its target).
        className="-my-1.5 -mr-[7px]"
        aria-label={copied ? 'Copied' : `${label} ${value}`}
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(() => setCopied(true), () => undefined);
        }}
      >
        {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      </Button>
    </span>
  );
}

/**
 * More about this, one click away.
 *
 * A page leads with state, and a heading carries one sentence. The paragraph
 * that explains a limitation or the mechanism behind a screen ("the platform
 * does not publish the floor, so…") is real information for the person who
 * asks, and noise for everybody else. It goes here: a native `<details>`, so
 * it is keyboard- and screen-reader-correct for free, closed by default.
 */
export function Disclosure({
  summary = 'More about this', children, className = '', bodyClassName = 'max-w-3xl space-y-2 leading-relaxed', defaultOpen = false, heading = false,
}: {
  /** The line that opens it, worded as what is inside. Defaults to "More about this". */
  summary?: ReactNode;
  /** The paragraph behind the page's one sentence. */
  children: ReactNode;
  className?: string;
  /**
   * Set when the summary heads a section: it is drawn in medium ink, as the
   * `SectionDisclosure` label. Default: the quiet label of a meta line.
   */
  heading?: boolean;
  /** The open body's layout under the summary (default: a reading measure). */
  bodyClassName?: string;
  /** Starts open, for the rare page where the detail is usually wanted. Defaults to `false`. */
  defaultOpen?: boolean;
}) {
  // The summary is the kit disclosure (leading
  // chevron on the content edge, label after it), the same visual as
  // `SectionDisclosure`; never the UA triangle. A meta line's disclosure takes the quiet label (regular, muted).
  return (
    <details className={`text-sm text-ink-muted ${className}`} open={defaultOpen || undefined} data-disclosure>
      <summary onClick={toggleSmoothly} className={`${heading ? DISCLOSURE_LABEL : DISCLOSURE_LABEL_QUIET} cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden`}>
        <DisclosureChevron />
        {summary}
      </summary>
      {/* Opened by a press, the body eases in below the summary (`reveal`); one open on arrival is simply there. */}
      <div data-motion={defaultOpen ? undefined : 'reveal'} className={`mt-2 ${bodyClassName}`}>{children}</div>
    </details>
  );
}

/** The details whose height is closing now: still open, so the body stays drawn inside the clip. */
const closing = new WeakSet<HTMLDetailsElement>();

/**
 * A disclosure's summary pressed (a click, or Enter or Space, which click it): its height eases between
 * closed and open (`flowHeight`), so what is below moves instead of jumping. Opening sets `open` at once;
 * closing keeps it open, clipped, until the height lands, then closes. A press while it closes opens it again
 * from where it is drawn. Motion off: the platform's own toggle.
 */
function toggleSmoothly(e: { currentTarget: HTMLElement; preventDefault: () => void }) {
  const d = e.currentTarget.parentElement;
  const summary = e.currentTarget;
  if (!(d instanceof HTMLDetailsElement) || motionReduced() || typeof d.animate !== 'function') return;
  e.preventDefault();
  const from = d.getBoundingClientRect().height;
  if (d.open && !closing.has(d)) {
    // Closed, the details is its summary and its own padding and border.
    const cs = getComputedStyle(d);
    const to = summary.getBoundingClientRect().height + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
      + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    closing.add(d);
    flowHeight(d, from, { to, done: () => { closing.delete(d); d.open = false; } });
    return;
  }
  closing.delete(d);
  d.open = true;
  flowHeight(d, from);
}

type HeadingProps = ComponentPropsWithoutRef<'h1'> & { node?: unknown };
const shift = (Tag: 'h2' | 'h3' | 'h4' | 'h5' | 'h6') =>
  function ShiftedHeading({ node: _node, ...rest }: HeadingProps) {
    return <Tag {...rest} />;
  };

/**
 * Rendered markdown never owns the page heading: a README's `# payments`
 * would be a second `h1` beside the page's own. Pass this as
 * `ReactMarkdown`'s `components` (spread it in first when there are others):
 * every heading in the document moves one level down.
 *
 * Typed by its own shape, so the kit carries no import of `react-markdown`
 * (an optional peer: only an app that renders markdown needs it).
 */
export const markdownHeadings: Record<'h1' | 'h2' | 'h3' | 'h4' | 'h5', (props: HeadingProps) => ReactElement<HeadingProps>> = {
  h1: shift('h2'), h2: shift('h3'), h3: shift('h4'), h4: shift('h5'), h5: shift('h6'),
};
