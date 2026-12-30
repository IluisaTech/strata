/**
 * The link and picture rules for rendered Markdown, with no dependency, so
 * the policy is tested on its own and `Markdown` (`markdown.tsx`) only applies it.
 *
 * `safeHref` keeps a link only when it is:
 *
 *  - `https:`, or `mailto:`;
 *  - a path on this origin (`/a`, `a/b`, `./a`, `../a`, `#x`, `?q`);
 *  - the platform's own scheme, `iluisa:` (a mention or a resource, by id).
 *
 * Everything else is refused, `http:` included: `javascript:`, `vbscript:`,
 * `data:`, `blob:`, `file:`, a protocol-relative `//host` (and its backslash
 * spellings `/\host`, `\\host`), a link with a user name or password in it
 * (`https://user:pass@host`), and any scheme the browser would read after
 * stripping tabs, newlines and control characters (`java\tscript:`). A
 * refused link renders as its text.
 */
import { formatDate } from './dates';

/** What a kept link is. */
export interface SafeLink {
  /** The address to put in `href`, as written (trimmed). */
  href: string;
  /** `https:` on another origin: opens in a new tab with `rel="noopener noreferrer"`. */
  external: boolean;
  /** `iluisa:` (a mention or a resource reference): resolved by the app, never navigated as written. */
  platform: boolean;
}

/**
 * A reference to a person, group, AI agent or resource in the platform's own scheme (`iluisa:person/<uuid>`),
 * or a date (`iluisa:date/YYYY-MM-DD`, read from the id, never from the words in the source).
 */
export interface MentionRef {
  kind: 'person' | 'group' | 'agent' | 'resource' | 'date';
  id: string;
  /**
   * Where inside a resource the reference points (`pr=42`, `card=<id>`, `msg=<id>`): what follows `#`, given
   * only by `mentionOf(href, { anchors: true })` and only for a resource.
   */
  anchor?: string;
}

const MENTION_KINDS = new Set<MentionRef['kind']>(['person', 'group', 'agent', 'resource', 'date']);

/** Whether `id` is a calendar date written `YYYY-MM-DD` (February 30 is not). */
export function isMentionDate(id: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(id);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** A date mention's words, from its id ("Nov 3, 2026"); the year only when it is not this year's. */
export function mentionDateLabel(id: string, now: Date = new Date(), locale?: string): string {
  const [y, mo, d] = id.split('-').map(Number);
  // The kit's one date format (`formatDate`), so a chip reads as every other date on the page.
  if (!locale) return formatDate(id, { noYear: y === now.getFullYear() });
  const opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', timeZone: 'UTC' };
  if (y !== now.getFullYear()) opts.year = 'numeric';
  return new Intl.DateTimeFormat(locale, opts).format(new Date(Date.UTC(y, mo - 1, d)));
}

// What a browser drops before it reads a URL's scheme: C0 controls, space, and DEL
// (WHATWG URL: leading and trailing C0-or-space are stripped; tab and newline anywhere).
// eslint-disable-next-line no-control-regex
const STRIPPED = /[\u0000- \u007f]/g;
const SCHEME = /^([a-z][a-z0-9+.-]*):/i;

/** The origin links are judged against: the page's, or none on a server (then every `https:` link is external). */
function pageOrigin(origin?: string): string | null {
  if (origin) return origin;
  if (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin !== 'null') return window.location.origin;
  return null;
}

/**
 * Whether `href` may be a link, and how. `origin` is the page's origin (default
 * `window.location.origin`), used only to tell an external `https:` link from an
 * internal one.
 */
export function safeHref(href: string | null | undefined, origin?: string): SafeLink | null {
  if (typeof href !== 'string') return null;
  const written = href.trim();
  if (!written) return null;
  // Read it as the browser would: no controls or whitespace anywhere, backslashes as slashes.
  const read = written.replace(STRIPPED, '').replace(/\\/g, '/');
  if (!read) return null;
  if (read.startsWith('//')) return null; // another host, whatever the scheme of the page
  const scheme = SCHEME.exec(read);
  if (!scheme) {
    // A relative reference. A colon before the first / ? # would make its first segment a scheme to some readers.
    const firstSegment = read.split(/[/?#]/, 1)[0];
    if (firstSegment.includes(':')) return null;
    return { href: written, external: false, platform: false };
  }
  const name = scheme[1].toLowerCase();
  if (name === 'mailto') {
    // A mail address, nothing that could be read as a host with a password.
    return /^mailto:[^/\s]/i.test(read) ? { href: written, external: false, platform: false } : null;
  }
  if (name === 'iluisa') {
    // A resource reference may point inside its resource (`iluisa:resource/<id>#card=<id>`, a card on a board):
    // still the platform's link, resolved by the app. A mention (person, group, agent, date) never takes one.
    const [base, fragment] = splitFragment(read);
    const ref = mentionOf(base);
    if (!ref || (fragment != null && (ref.kind !== 'resource' || !FRAGMENT.test(fragment)))) return null;
    return { href: written, external: false, platform: true };
  }
  if (name !== 'https') return null;
  let url: URL;
  try { url = new URL(read); } catch { return null; }
  if (url.protocol !== 'https:' || !url.hostname) return null;
  if (url.username || url.password) return null;
  // `https:/host` and `https:host` are read as `https://host` by the URL parser; demand the two slashes as written.
  if (!/^https:\/\//i.test(read)) return null;
  const here = pageOrigin(origin);
  return { href: written, external: here == null || url.origin !== here, platform: false };
}

/** What may follow `#` on a resource reference: `key=value` pairs of the platform's id characters. */
const FRAGMENT = /^[A-Za-z0-9_-]{1,40}=[A-Za-z0-9._:-]{1,200}(&[A-Za-z0-9_-]{1,40}=[A-Za-z0-9._:-]{1,200}){0,4}$/;
function splitFragment(read: string): [string, string | null] {
  const at = read.indexOf('#');
  return at < 0 ? [read, null] : [read.slice(0, at), read.slice(at + 1)];
}

/**
 * The mention or resource an `iluisa:<kind>/<id>` link names, or null. Ids are the platform's: letters, digits,
 * `-`, `_`, `.`, `:`. With `anchors`, a resource may also point inside itself (`iluisa:resource/<id>#pr=42`,
 * the same `key=value` pairs `safeHref` keeps), given as `anchor`; a person, group, agent or date never takes one.
 */
export function mentionOf(href: string | null | undefined, opts?: { anchors?: boolean }): MentionRef | null {
  if (typeof href !== 'string') return null;
  if (opts?.anchors) {
    const [base, fragment] = splitFragment(href.trim());
    if (fragment != null) {
      const ref = mentionOf(base);
      return ref && ref.kind === 'resource' && FRAGMENT.test(fragment) ? { ...ref, anchor: fragment } : null;
    }
  }
  const m = /^iluisa:([a-z]+)\/([A-Za-z0-9._:-]{1,200})$/.exec(href.trim());
  if (!m || !MENTION_KINDS.has(m[1] as MentionRef['kind'])) return null;
  if (m[1] === 'date' && !isMentionDate(m[2])) return null;
  return { kind: m[1] as MentionRef['kind'], id: m[2] };
}

/** What an unresolved mention reads as: never the stale name in the source. */
export function unknownMention(kind: MentionRef['kind']): string {
  return `Unknown ${kind}`;
}

/**
 * The URL transform for the Markdown engine: the address when `safeHref`
 * keeps it, else the empty string (the renderer then draws text, not a link
 * or a picture). Pictures are judged by the same rule; whether one is drawn
 * at all is the image resolver's call.
 */
export function markdownUrlTransform(url: string): string {
  return safeHref(url) ? url.trim() : '';
}

/** The `title` that marks a picture as decorative: `![](src "decorative")`. */
export const DECORATIVE_TITLE = 'decorative';

/**
 * Where pictures may come from: origins (`https://media.example.com`, compared whole) or patterns tested
 * against a picture's origin (`/^https:\/\/[a-z0-9-]+\.example\.com$/`). This page's own origin is always
 * allowed. The rule is CSP's `img-src` (MDN), applied before a picture is ever requested.
 */
export type ImageOrigins = readonly (string | RegExp)[];

/** Why a picture is not drawn. */
export type ImageBlock = 'empty' | 'scheme' | 'protocol-relative' | 'credentials' | 'origin';

/** A picture address, judged: drawn (`ok`) or not, and the host to name when it is not. */
export interface ImageVerdict { ok: boolean; reason?: ImageBlock; host: string | null }

/**
 * Whether a picture at `src` may be requested at all. A path on this origin and this origin's `https:` (or the
 * page's own `http:`) are drawn; another origin only when `origins` lists it. Refused before any request:
 * `javascript:`, `data:` and `blob:` (unless `own`: the bytes of the app's own upload, shown while it goes up),
 * every other scheme, a protocol-relative `//host` and its backslash spellings, and an address with a user name
 * or password. `here` is the page's origin (default `window.location.origin`).
 */
export function imageVerdict(src: string | null | undefined, origins: ImageOrigins = [], opts: { here?: string; own?: boolean } = {}): ImageVerdict {
  if (typeof src !== 'string') return { ok: false, reason: 'empty', host: null };
  const read = src.trim().replace(STRIPPED, '').replace(/\\/g, '/');
  if (!read) return { ok: false, reason: 'empty', host: null };
  if (read.startsWith('//')) return { ok: false, reason: 'protocol-relative', host: hostOf(`https:${read}`) };
  const scheme = SCHEME.exec(read);
  if (!scheme) {
    const firstSegment = read.split(/[/?#]/, 1)[0];
    return firstSegment.includes(':') ? { ok: false, reason: 'scheme', host: null } : { ok: true, host: null };
  }
  const name = scheme[1].toLowerCase();
  if (name === 'data' || name === 'blob') {
    const image = name === 'blob' || /^data:image\/(png|jpeg|gif|webp|avif);/i.test(read);
    return opts.own && image ? { ok: true, host: null } : { ok: false, reason: 'scheme', host: null };
  }
  if (name !== 'https' && name !== 'http') return { ok: false, reason: 'scheme', host: null };
  let url: URL;
  try { url = new URL(read); } catch { return { ok: false, reason: 'scheme', host: null }; }
  if (!/^https?:\/\//i.test(read) || !url.hostname) return { ok: false, reason: 'scheme', host: null };
  if (url.username || url.password) return { ok: false, reason: 'credentials', host: url.host };
  const here = pageOrigin(opts.here);
  if (here && url.origin === here) return { ok: true, host: url.host };
  // Another origin: `https:` only, and only when listed.
  if (url.protocol !== 'https:') return { ok: false, reason: 'origin', host: url.host };
  const listed = origins.some((o) => (typeof o === 'string' ? originOf(o) === url.origin : (o.lastIndex = 0, o.test(url.origin))));
  return listed ? { ok: true, host: url.host } : { ok: false, reason: 'origin', host: url.host };
}

function originOf(s: string): string | null {
  try { return new URL(s.trim()).origin; } catch { return null; }
}
function hostOf(s: string): string | null {
  try { return new URL(s).host || null; } catch { return null; }
}

/**
 * A picture's size and caption, as written: `![alt](src#size=small "Caption")`. The size rides in the address's
 * fragment (never sent to the server, so the picture is the same request at any size); the caption is the title.
 * `small` is a third of the measure, `medium` two thirds, `full` (the default, never written) the whole measure.
 */
export type PictureSize = 'small' | 'medium' | 'full';
export function pictureSizeOf(src: string): { src: string; size: PictureSize } {
  const m = /#size=(small|medium|full)$/.exec(src);
  return m ? { src: src.slice(0, m.index), size: m[1] as PictureSize } : { src, size: 'full' };
}
export function withPictureSize(src: string, size: PictureSize): string {
  const bare = pictureSizeOf(src).src;
  return size === 'full' ? bare : `${bare}#size=${size}`;
}
