/**
 * `Markdown`: the one safe way the kit renders Markdown (GFM).
 *
 *   <Markdown>{readme}</Markdown>
 *   <Markdown resolveImage={media} resolveMention={people} headingBase={3}>{note}</Markdown>
 *
 * Safe by construction, with no prop to loosen it:
 *
 *  - raw HTML in the source is dropped (`skipHtml`), never rendered: no
 *    `<script>`, no `<img onerror>`, no `<iframe>`;
 *  - every link and picture address passes `safeHref` (`markdownSafe.ts`):
 *    `https:`, `mailto:`, a path on this origin, or the platform's `iluisa:`
 *    scheme. Anything else (`javascript:`, `data:`, `//host`, a user name or
 *    password in the address) renders as its text;
 *  - a picture is drawn only through `resolveImage` (to the kit `Image`, so
 *    from this app's media path), and only from this site or `imageOrigins`
 *    (`imageVerdict`): from anywhere else it is a blocked picture naming its
 *    host, never requested. Without a resolver it is a link with its alt
 *    text, so a document never makes the reader's browser call a third party.
 *    `![](src "decorative")` marks one decorative (`alt=""`);
 *    `![alt](src#size=small "Caption")` sizes it (small, medium, full) and captions it.
 *
 * External links open in a new tab with `rel="noopener noreferrer"` and say so
 * to assistive tech. Headings move down so the document's `#` lands at
 * `headingBase` (default: one below the surrounding `HeadingLevel`, else `h2`):
 * rendered content never owns the page's `h1`. Mentions (`iluisa:person/<id>`)
 * show the current label from `resolveMention`, or "Unknown person": never the
 * stale name in the source as fact. Code blocks scroll and copy; tables scroll
 * in a named region captioned by the heading before them; task-list
 * checkboxes are named by their text, and live only with `onToggleTask`.
 *
 * `react-markdown` and `remark-gfm` are optional peers: only an app that
 * renders Markdown needs them. The T-50 rail sends every other Markdown
 * renderer here.
 *
 * The styles are plain CSS (`markdown.css`, classes `strata-markdown*` and the
 * shared `strata-prose`, which the rich editor's text wears too).
 */
import { Children, isValidElement, type ComponentPropsWithoutRef, type CSSProperties, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { CopyButton } from './CopyButton';
import { Image, type ImageProps } from './Image';
import {
  DECORATIVE_TITLE, markdownUrlTransform, mentionDateLabel, mentionOf, pictureSizeOf, safeHref, unknownMention, type ImageOrigins, type MentionRef,
} from './markdownSafe';
import { BlockedPicture, Captioned, pictureSource } from './markdownPicture';
import { useHeadingLevel, type HeadingLevelValue } from './Surfaces';
import { tableStyleAttrs, type TableStyle } from './tableStyle';

export { IdMeta, Disclosure, markdownHeadings } from './Meta';
export {
  safeHref, mentionOf, mentionDateLabel, imageVerdict, pictureSizeOf, withPictureSize,
  type MentionRef, type SafeLink, type ImageOrigins, type ImageVerdict, type ImageBlock, type PictureSize,
} from './markdownSafe';

/** A picture in the document, as written (its address already passed `safeHref`). */
export interface MarkdownImageRef {
  src: string;
  alt: string;
  decorative: boolean;
}

/**
 * Turns a document's picture into a kit `Image` served from this app's media
 * path, or `null` to show it as a link with its alt text.
 */
export type MarkdownImageResolver = (ref: MarkdownImageRef) => Pick<ImageProps, 'src' | 'width' | 'height' | 'ratio' | 'darkSrc' | 'tone' | 'fit'> | null;

/** A mention's current label and, optionally, where it goes (passed through `safeHref` too). */
export type MarkdownMentionResolver = (ref: MentionRef) => { label: string; href?: string } | null;

export interface MarkdownProps {
  /** The source: Markdown with GFM (tables, task lists, strikethrough, autolinks). */
  children: string;
  /** The level the document's `#` renders at. Default: one below the surrounding `HeadingLevel`, else 2. */
  headingBase?: 2 | 3 | 4;
  /** Pictures → kit `Image`. Absent: each picture is a link with its alt text. */
  resolveImage?: MarkdownImageResolver;
  /**
   * Where pictures may be requested from besides this site (origins, or patterns tested against an origin; the
   * editor's `imageOrigins`), judged on the address `resolveImage` returns (a media proxy on this site serves
   * any picture). Anything else is never requested: a blocked picture naming its host. Default: this site only.
   */
  imageOrigins?: ImageOrigins;
  /** Mentions → their current label, by id. */
  resolveMention?: MarkdownMentionResolver;
  /** Makes task-list checkboxes live: `index` counts the document's tasks from 0. */
  onToggleTask?: (index: number, checked: boolean) => void;
  /**
   * `comfortable` (default), `compact` (a comment, a card) or `preview`: a
   * clipped excerpt (a dock row, a search hit). A preview is cut at `lines`,
   * draws no block chrome (a code block has no Copy button and wraps instead of
   * scrolling, a table is not a focusable region), ticks no tasks and shows a
   * picture as its words.
   */
  density?: 'comfortable' | 'compact' | 'preview';
  /** `density="preview"`: the lines shown before the cut. Default 3. */
  lines?: number;
  /** How the document's tables draw: the `DataTable` choices (`rules`, `striped`, `density`, `header`). */
  tableStyle?: TableStyle;
  className?: string;
}

// ---------------------------------------------------------------------------
// A small rehype pass (no dependency): caption each table with the heading
// before it, and number and name each task checkbox by its item's text.

interface HNode { type: string; tagName?: string; value?: string; properties?: Record<string, unknown>; children?: HNode[] }

function textOf(n: HNode, skipLists = false): string {
  if (n.type === 'text') return n.value ?? '';
  if (skipLists && (n.tagName === 'ul' || n.tagName === 'ol')) return '';
  return (n.children ?? []).map((c) => textOf(c, skipLists)).join('');
}

function rehypeKitStructure() {
  return (tree: HNode) => {
    let heading = '';
    let task = 0;
    const walk = (n: HNode, li: HNode | null) => {
      if (n.type === 'element' && /^h[1-6]$/.test(n.tagName ?? '')) heading = textOf(n).trim();
      if (n.type === 'element' && n.tagName === 'table') n.properties = { ...n.properties, dataCaption: heading };
      if (n.type === 'element' && n.tagName === 'input' && n.properties?.type === 'checkbox') {
        n.properties = { ...n.properties, dataTaskIndex: task++, ariaLabel: li ? textOf(li, true).trim() || 'Task' : 'Task' };
      }
      for (const c of n.children ?? []) walk(c, n.tagName === 'li' ? n : li);
    };
    walk(tree, null);
  };
}

// ---------------------------------------------------------------------------

type Tag = 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

/** The level the document's `#` lands at: never `h1`. */
export function markdownHeadingBase(frame: HeadingLevelValue | null, base?: number): 2 | 3 | 4 {
  if (base === 2 || base === 3 || base === 4) return base;
  if (typeof frame === 'number') return Math.min(4, Math.max(2, frame + 1)) as 2 | 3 | 4;
  if (frame === 'h2' || frame === 'section') return 3;
  return 2;
}

const strip = <P extends { node?: unknown }>({ node: _node, ...rest }: P) => rest;

function Hidden({ children }: { children: ReactNode }) {
  return <span className="strata-markdown__hidden">{children}</span>;
}

function codeText(children: ReactNode): string {
  let out = '';
  Children.forEach(children, (c) => {
    if (typeof c === 'string' || typeof c === 'number') out += String(c);
    else if (isValidElement<{ children?: ReactNode }>(c)) out += codeText(c.props.children);
  });
  return out;
}

export function Markdown({ children, headingBase, resolveImage, imageOrigins, resolveMention, onToggleTask: onToggle, density = 'comfortable', lines = 3, tableStyle, className = '' }: MarkdownProps) {
  const preview = density === 'preview';
  // A preview is an excerpt: nothing in it is a control of its own.
  const onToggleTask = preview ? undefined : onToggle;
  const frame = useHeadingLevel();
  const base = markdownHeadingBase(frame, headingBase);
  const heading = (depth: number) => {
    const tag = `h${Math.min(6, base + depth - 1)}` as Tag;
    return function MarkdownHeading(props: ComponentPropsWithoutRef<'h1'> & { node?: unknown }) {
      const Tag = tag;
      return <Tag {...strip(props)} />;
    };
  };

  const components: Components = {
    h1: heading(1), h2: heading(2), h3: heading(3), h4: heading(4), h5: heading(5), h6: heading(6),

    a(props) {
      const { href, children: text, ...rest } = strip(props);
      const mention = mentionOf(href);
      if (mention) {
        // A date reads from its id, in the reader's words: never the words the writer's locale left in the source.
        if (mention.kind === 'date') return <time className="strata-markdown__mention" data-kind="date" dateTime={mention.id}>{mentionDateLabel(mention.id)}</time>;
        // An AI agent says it is one, to the eye (a mark) and to a screen reader (words), wherever it is named.
        const agent = mention.kind === 'agent' ? <><span aria-hidden className="strata-markdown__agent">AI</span><Hidden> (AI agent)</Hidden></> : null;
        if (!resolveMention) return <span className="strata-markdown__mention" data-kind={mention.kind}>{text}{agent}</span>;
        const found = resolveMention(mention);
        if (!found) return <span className="strata-markdown__mention" data-kind={mention.kind} data-unknown="">{unknownMention(mention.kind)}</span>;
        const to = found.href ? safeHref(found.href) : null;
        return to && !to.platform && !preview
          ? <a className="strata-markdown__mention" data-kind={mention.kind} href={to.href}>{found.label}{agent}</a>
          : <span className="strata-markdown__mention" data-kind={mention.kind}>{found.label}{agent}</span>;
      }
      const link = safeHref(href);
      // A preview sits inside a row that is itself the target: its links are words.
      if (!link || preview) return <span>{text}</span>;
      if (link.external) {
        return (
          <a {...rest} href={link.href} target="_blank" rel="noopener noreferrer">
            {text}<Hidden> (opens in new tab)</Hidden>
          </a>
        );
      }
      return <a {...rest} href={link.href}>{text}</a>;
    },

    img(props) {
      const { src: written, alt = '', title } = strip(props);
      const decorative = title === DECORATIVE_TITLE;
      const { src, size } = pictureSizeOf(typeof written === 'string' ? written : '');
      const where = src ? safeHref(src) : null;
      const label = decorative ? '' : alt;
      if (preview) return decorative ? null : <span className="strata-markdown__picture">{alt.trim() || 'Picture'}</span>;
      // The rule is on what would be requested (the resolver's address): from anywhere not allowed, nothing is.
      const picked = resolveImage && where && !where.platform ? pictureSource(src, { alt: label, decorative }, resolveImage, imageOrigins) : null;
      if (picked && !picked.ok) return decorative ? null : <BlockedPicture alt={label} host={picked.verdict.host} reason={picked.verdict.reason} editor={false} />;
      if (picked?.ok) {
        return (
          <span className="strata-markdown__picture-sized" data-size={size}>
            <Captioned caption={!decorative ? title : null}><Image {...picked.image} alt={label} decorative={decorative} /></Captioned>
          </span>
        );
      }
      if (decorative) return null;
      const words = alt.trim() || 'Picture';
      if (!where || where.platform) return <span className="strata-markdown__picture">{words}</span>;
      return where.external
        ? <a className="strata-markdown__picture" href={where.href} target="_blank" rel="noopener noreferrer">{words}<Hidden> (picture, opens in new tab)</Hidden></a>
        : <a className="strata-markdown__picture" href={where.href}>{words}<Hidden> (picture)</Hidden></a>;
    },

    pre(props) {
      const { children: code } = strip(props);
      const text = codeText(code).replace(/\n$/, '');
      if (preview) return <pre className="strata-markdown__pre">{code}</pre>;
      return (
        <div className="strata-markdown__code">
          <pre tabIndex={0} className="strata-markdown__pre">{code}</pre>
          <span className="strata-markdown__copy"><CopyButton value={text} what="code" /></span>
        </div>
      );
    },

    table(props) {
      const { children: rows, ...rest } = strip(props) as ComponentPropsWithoutRef<'table'> & { 'data-caption'?: string };
      const caption = rest['data-caption'] || 'Table';
      delete rest['data-caption'];
      if (preview) return <table {...rest}>{rows}</table>;
      return (
        <div className="strata-markdown__table" role="region" aria-label={caption} tabIndex={0}>
          <table {...rest}>
            <caption className="strata-markdown__hidden">{caption}</caption>
            {rows}
          </table>
        </div>
      );
    },

    input(props) {
      const p = strip(props) as ComponentPropsWithoutRef<'input'> & { 'data-task-index'?: number | string };
      if (p.type !== 'checkbox') return null; // GFM draws only task checkboxes; anything else is not ours to draw
      const index = Number(p['data-task-index'] ?? 0);
      const checked = !!p.checked;
      return (
        <input
          type="checkbox"
          className="strata-markdown__task"
          aria-label={p['aria-label']}
          checked={checked}
          disabled={!onToggleTask}
          onChange={onToggleTask ? () => onToggleTask(index, !checked) : undefined}
          readOnly={!onToggleTask}
        />
      );
    },
  };

  return (
    <div className={`strata-markdown strata-prose ${className}`.trim()} data-density={density} {...tableStyleAttrs(tableStyle)}
      style={preview ? ({ '--strata-preview-lines': String(Math.max(1, Math.floor(lines))) } as CSSProperties) : undefined}>
      <ReactMarkdown
        skipHtml
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeKitStructure]}
        urlTransform={markdownUrlTransform}
        components={components}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
