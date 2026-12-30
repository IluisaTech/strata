/**
 * `Image`: a picture in a box sized before its bytes arrive.
 *
 *   <Image src="/media/shots/42" alt="The deploy page with two failed checks" width={1280} height={800} />
 *   <Image src={icon} alt="" decorative ratio="1:1" />
 *   <Image src={diagram} darkSrc={diagramDark} alt="Request path" tone="diagram" caption="Figure 2" enlarge />
 *
 * `alt` is required; an empty one is only allowed with `decorative` (the
 * `strata/image-alt` rail checks the pair). The box takes its shape from
 * `width`/`height`, else `ratio`, else 16:9, so nothing below it moves when
 * the picture lands. Lazy by default, `decoding="async"`, no referrer.
 *
 * Pictures load from this app's origin only: a path, the same origin,
 * `data:image/…` or `blob:`. Another origin's picture would tell that host
 * who is looking, so it is reported (an error in development, a warning in
 * production) and still drawn: bring it through your own media path.
 *
 * Loading runs on the kit clock: nothing for the first second, then the
 * plate, held at least 400 ms. A picture that fails says "Picture
 * unavailable: {alt}" in its box; a decorative one collapses. `darkSrc` is
 * chosen by the kit's theme (the `.dark` class), not the OS setting.
 * `tone="diagram"` puts a light plate behind a transparent diagram in dark
 * mode. `enlarge` makes it a button, "Enlarge: {alt}", that opens the picture
 * in a dialog; focus returns to the button.
 *
 * The styles are plain CSS (`Image.css`, classes `strata-image*`).
 */
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { Dialog } from './Dialog';
import { useHeldState } from './state';

export type ImageRatio = number | '1:1' | '4:3' | '3:2' | '16:9' | 'auto';

export interface ImageProps {
  /** A path on this origin, a media-proxy address, `data:image/…` or `blob:`. */
  src: string;
  /** What the picture shows. `''` only with `decorative`. */
  alt: string;
  /** Marks `alt=""` as meant: the picture adds nothing a reader needs. */
  decorative?: boolean;
  /** The picture's own width in px; with `height`, its shape. */
  width?: number;
  /** The picture's own height in px. */
  height?: number;
  /** The box's shape when the size is unknown. Default 16:9; `auto` lets the picture set it (it may shift). */
  ratio?: ImageRatio;
  /** `contain` (default: a screenshot is never cropped) or `cover` (photos, cards). */
  fit?: 'contain' | 'cover';
  /** `object-position`, such as `top` for a tall screenshot. */
  position?: string;
  /** Candidate sources, as the `<img>` attribute. */
  srcSet?: string;
  /** Slot widths for `srcSet`. Default `auto` while lazy. */
  sizes?: string;
  /** Default `lazy`. */
  loading?: 'lazy' | 'eager';
  /** The one picture above the fold: eager, `fetchpriority="high"`. */
  priority?: boolean;
  /** Drawn instead in the kit's dark theme. */
  darkSrc?: string;
  /** `photo` (default) or `diagram` (a light plate behind it in dark mode). */
  tone?: 'photo' | 'diagram';
  /** A caption under it; the root becomes a `figure`. Never the alt again. */
  caption?: ReactNode;
  /**
   * Phrasing content only (inside a paragraph, as Markdown puts a picture): a captioned picture is a
   * `span role="figure"` named by its caption instead of a `figure`, which a `p` cannot hold.
   */
  inline?: boolean;
  /** A button that opens it large in a dialog. */
  enlarge?: boolean;
  /** The sunken plate and hairline. Default `true`. */
  frame?: boolean;
  /** Called once when the picture cannot be drawn. */
  onError?: (e: Event) => void;
}

const RATIOS: Record<Exclude<ImageRatio, number | 'auto'>, number> = { '1:1': 1, '4:3': 4 / 3, '3:2': 3 / 2, '16:9': 16 / 9 };

/** The box's aspect ratio (width / height), or null when the picture sets it. */
export function imageRatio(p: Pick<ImageProps, 'width' | 'height' | 'ratio'>): number | null {
  if (p.width && p.height && p.width > 0 && p.height > 0) return p.width / p.height;
  if (p.ratio === 'auto') return null;
  if (typeof p.ratio === 'number') return p.ratio > 0 && Number.isFinite(p.ratio) ? p.ratio : RATIOS['16:9'];
  if (p.ratio) return RATIOS[p.ratio];
  return RATIOS['16:9'];
}

/** Whether a picture address loads from this app's own origin (or is inline image data). */
export function imageSourceAllowed(src: string | undefined, origin?: string): boolean {
  if (!src) return false;
  const s = src.trim();
  if (/^data:image\//i.test(s) || /^blob:/i.test(s)) return true;
  if (/^[\\/]{2}/.test(s) || /^\/\\/.test(s)) return false; // another host, protocol-relative
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) return true; // a path on this origin
  const here = origin ?? (typeof window !== 'undefined' && window.location ? window.location.origin : '');
  if (!here) return false;
  try {
    const u = new URL(s);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.origin === here;
  } catch { return false; }
}

/** The kit's theme, from the `.dark` class on the element's ancestors (followed as it changes). */
function useKitDark(ref: RefObject<HTMLElement | null>): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    const read = () => setDark(!!ref.current?.closest('.dark'));
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'], subtree: true });
    return () => mo.disconnect();
  }, [ref]);
  return dark;
}

const warned = new Set<string>();
function report(message: string) {
  if (warned.has(message)) return;
  warned.add(message);
  if (import.meta.env?.DEV) console.error(message);
  else console.warn(message);
}

export function Image({
  src, alt, decorative = false, width, height, ratio, fit = 'contain', position, srcSet, sizes,
  loading = 'lazy', priority = false, darkSrc, tone = 'photo', caption, inline = false, enlarge = false, frame = true, onError,
}: ImageProps) {
  const root = useRef<HTMLElement | null>(null);
  const captionId = useId();
  const dark = useKitDark(root);
  const shown = dark && darkSrc ? darkSrc : src;
  const [state, setState] = useState<{ src: string; status: 'loading' | 'ready' | 'error' }>({ src: shown, status: 'loading' });
  const status = state.src === shown ? state.status : 'loading';
  const held = useHeldState(status === 'loading' ? 'loading' : 'ready');
  const [open, setOpen] = useState(false);
  const errored = useRef(false);
  const label = decorative ? '' : alt;

  useEffect(() => {
    if (!imageSourceAllowed(shown)) report(`Image: "${shown}" is on another origin. Serve it through this app's media path; a third-party picture tells its host who is looking.`);
    if (!decorative && !alt.trim()) report('Image: an empty alt needs `decorative`. Describe the picture, or mark it decorative.');
    if (!decorative && !width && !height && !ratio) report('Image: give `width` and `height` (or `ratio`) so the page does not move when it loads.');
  }, [shown, decorative, alt, width, height, ratio]);

  const imgRef = useCallback((el: HTMLImageElement | null) => {
    // `fetchpriority` as an attribute: React 18 does not know the prop.
    if (el && priority) el.setAttribute('fetchpriority', 'high');
    if (el && el.complete && el.naturalWidth > 0) setState({ src: el.getAttribute('src') ?? '', status: 'ready' });
  }, [priority]);

  if (status === 'error' && decorative) return null;

  const r = imageRatio({ width, height, ratio });
  const box: CSSProperties = r == null ? {} : { aspectRatio: String(r) };
  const lazy = !priority && loading === 'lazy';
  const picture = status === 'error'
    ? <span className="strata-image__fail">Picture unavailable: {alt}</span>
    : (
      <img
        ref={imgRef}
        className="strata-image__img"
        src={shown}
        srcSet={srcSet}
        sizes={srcSet ? (sizes ?? (lazy ? 'auto' : undefined)) : undefined}
        alt={enlarge ? '' : label}
        width={width}
        height={height}
        loading={lazy ? 'lazy' : 'eager'}
        decoding="async"
        referrerPolicy="no-referrer"
        style={{ objectFit: fit, objectPosition: position }}
        data-loaded={status === 'ready' ? '' : undefined}
        onLoad={() => setState({ src: shown, status: 'ready' })}
        onError={(e) => {
          setState({ src: shown, status: 'error' });
          if (!errored.current) { errored.current = true; onError?.(e.nativeEvent); }
        }}
      />
    );

  const plate = (
    <span
      className="strata-image__plate"
      style={box}
      data-frame={frame ? '' : undefined}
      data-placeholder={held.state === 'loading' && held.phase !== 'wait' ? '' : undefined}
      aria-busy={status === 'loading' ? true : undefined}
    >
      {picture}
    </span>
  );

  const body = enlarge && status !== 'error'
    ? (
      <button type="button" className="strata-image__enlarge" aria-label={`Enlarge: ${alt}`} onClick={() => setOpen(true)}>
        {plate}
      </button>
    )
    : plate;

  const dialog = enlarge && (
    <Dialog open={open} onClose={() => setOpen(false)} title={alt || 'Picture'} size="full">
      <span className="strata-image__large">
        <img className="strata-image__large-img" src={shown} alt={label} referrerPolicy="no-referrer" decoding="async" />
      </span>
      {caption && <p className="strata-image__caption">{caption}</p>}
    </Dialog>
  );

  const common = { className: 'strata-image', 'data-tone': tone, 'data-fit': fit } as const;
  if (caption && inline) {
    return (
      <span ref={root as RefObject<HTMLSpanElement>} {...common} role="figure" aria-labelledby={captionId}>
        {body}
        <span id={captionId} className="strata-image__caption">{caption}</span>
        {dialog}
      </span>
    );
  }
  if (caption) {
    return (
      <figure ref={root} {...common}>
        {body}
        <figcaption className="strata-image__caption">{caption}</figcaption>
        {dialog}
      </figure>
    );
  }
  return (
    <span ref={root as RefObject<HTMLSpanElement>} {...common}>
      {body}
      {dialog}
    </span>
  );
}
