/**
 * Named slots, framework-agnostic.
 *
 * A slot is an element with a stable, developer-chosen ID that the app
 * gateway may rewrite as the HTML streams: content edits and A/B/N variants
 * both write slot values. The code's own value is the default (variant A).
 * With no published value the page renders exactly as written; the only
 * thing a slot adds to the markup is its `data-iluisa-*` attributes.
 *
 * The gateway also writes `<script type="application/json" id="__iluisa">`
 * with this page's resolved values, so a hydrating framework renders the same
 * text the gateway wrote and never repairs the DOM back to the default.
 *
 * This module has no React in it: `slotAttrs` for any templating and
 * `getSlot` for any hydrating framework. `Slot` in the kit builds on it.
 */

/** The slot, option, section and element-ID attributes. */
export const SLOT_ATTR = 'data-iluisa-slot';
export const OPTION_ATTR = 'data-iluisa-option';
export const SECTION_ATTR = 'data-iluisa-section';
export const ID_ATTR = 'data-iluisa-id';
/** The bootstrap block's element id. */
export const BOOTSTRAP_ID = '__iluisa';

/** The slot ID grammar: a dotted label, up to four parts. */
export const SLOT_ID = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+){0,3}$/;
/** Option and section keys: one label part. */
export const SLOT_KEY = /^[a-z0-9][a-z0-9-]*$/;

export type SlotKind = 'text' | 'rich' | 'link' | 'image' | 'choice' | 'visible' | 'order';
export const SLOT_KINDS: readonly SlotKind[] = ['text', 'rich', 'link', 'image', 'choice', 'visible', 'order'];

export interface SlotLink { label: string; href: string }
export interface SlotImage { src: string; srcset?: string; alt: string }

/** The resolved value of each kind, as the bootstrap block carries it. */
export interface SlotValues {
  text: string;
  /** Sanitized HTML (the publish step renders and sanitizes the Markdown). */
  rich: string;
  link: SlotLink;
  image: SlotImage;
  /** The chosen option's name. */
  choice: string;
  visible: boolean;
  /** Section keys in display order. */
  order: string[];
}

/** The bootstrap block: `{"v":1,"slots":{…},"assign":{"<exp>":"<variant>"}}`. */
export interface SlotBootstrap {
  v: 1;
  slots: Record<string, unknown>;
  assign: Record<string, string>;
}

const EMPTY: SlotBootstrap = { v: 1, slots: {}, assign: {} };

export function isSlotId(id: string): boolean {
  return SLOT_ID.test(id);
}

/** Parse a bootstrap block's text. Anything malformed is no bootstrap at all. */
export function parseBootstrap(text: string | null | undefined): SlotBootstrap {
  if (!text) return EMPTY;
  try {
    const data = JSON.parse(text) as Partial<SlotBootstrap> | null;
    if (!data || data.v !== 1) return EMPTY;
    const slots = data.slots && typeof data.slots === 'object' && !Array.isArray(data.slots) ? data.slots : {};
    const assign: Record<string, string> = {};
    if (data.assign && typeof data.assign === 'object' && !Array.isArray(data.assign)) {
      for (const [k, v] of Object.entries(data.assign)) if (typeof v === 'string') assign[k] = v;
    }
    return { v: 1, slots: slots as Record<string, unknown>, assign };
  } catch {
    return EMPTY;
  }
}

let cached: { doc: Document; value: SlotBootstrap } | null = null;

/**
 * This page's bootstrap block, read once per document. On the server, or on a
 * page the gateway did not rewrite, it is empty and every slot is its default.
 */
export function readBootstrap(doc: Document | undefined = typeof document === 'undefined' ? undefined : document): SlotBootstrap {
  if (!doc) return EMPTY;
  if (cached && cached.doc === doc) return cached.value;
  const value = parseBootstrap(doc.getElementById(BOOTSTRAP_ID)?.textContent);
  cached = { doc, value };
  return value;
}

/** Forget the cached block (tests, or a host that swaps documents). */
export function resetBootstrap(): void {
  cached = null;
}

const SAFE_SCHEME = /^(https?:|mailto:)/i;
/** link: `https`, `http`, `mailto` or relative. Anything else is refused. */
export function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (SAFE_SCHEME.test(trimmed)) return true;
  // Relative: no scheme before the first `/`, `?` or `#`, and not protocol-relative.
  if (trimmed.startsWith('//')) return false;
  return !/^[a-z][a-z0-9+.-]*:/i.test(trimmed);
}

/**
 * A bootstrap value checked against its kind. A value of the wrong shape is
 * dropped, so the slot falls back to the code default rather than rendering
 * something the gateway could not have written.
 */
export function coerceSlotValue<K extends SlotKind>(kind: K, value: unknown, keys?: readonly string[]): SlotValues[K] | undefined {
  switch (kind) {
    case 'text':
    case 'rich':
      return (typeof value === 'string' ? value : undefined) as SlotValues[K] | undefined;
    case 'link': {
      const v = value as Partial<SlotLink> | null;
      return (v && typeof v === 'object' && typeof v.label === 'string' && typeof v.href === 'string' && isSafeHref(v.href)
        ? { label: v.label, href: v.href } : undefined) as SlotValues[K] | undefined;
    }
    case 'image': {
      const v = value as Partial<SlotImage> | null;
      if (!v || typeof v !== 'object' || typeof v.src !== 'string' || typeof v.alt !== 'string' || !v.alt.trim()) return undefined;
      return { src: v.src, alt: v.alt, ...(typeof v.srcset === 'string' ? { srcset: v.srcset } : {}) } as SlotValues[K];
    }
    case 'choice':
      return (typeof value === 'string' && (!keys || keys.includes(value)) ? value : undefined) as SlotValues[K] | undefined;
    case 'visible':
      return (typeof value === 'boolean' ? value : undefined) as SlotValues[K] | undefined;
    case 'order': {
      if (!Array.isArray(value) || !value.every((k) => typeof k === 'string')) return undefined;
      // A permutation of the registered sections, no more and no fewer.
      if (keys && (value.length !== keys.length || !keys.every((k) => value.includes(k)))) return undefined;
      return [...value] as SlotValues[K];
    }
    default:
      return undefined;
  }
}

/**
 * The value a slot shows: the bootstrap's when it is valid for the kind,
 * otherwise the code default. For hydrating frameworks without the kit.
 *
 *   const title = getSlot('hero.title', 'Ship it today');
 */
export function getSlot<K extends SlotKind = 'text'>(
  id: string,
  fallback: SlotValues[K],
  options: { kind?: K; keys?: readonly string[]; bootstrap?: SlotBootstrap } = {},
): SlotValues[K] {
  const kind = (options.kind ?? 'text') as K;
  const boot = options.bootstrap ?? readBootstrap();
  if (!Object.prototype.hasOwnProperty.call(boot.slots, id)) return fallback;
  return coerceSlotValue(kind, boot.slots[id], options.keys) ?? fallback;
}

/** The attributes that make an element a slot (the data-attribute form). */
export function slotAttrs(id: string): { 'data-iluisa-slot': string; 'data-iluisa-id': string } {
  return { [SLOT_ATTR]: id, [ID_ATTR]: id } as { 'data-iluisa-slot': string; 'data-iluisa-id': string };
}

/** The attribute that names an element for interaction analytics, or nothing. */
export function trackAttrs(trackId: string | undefined): { 'data-iluisa-id'?: string } {
  return trackId ? { [ID_ATTR]: trackId } : {};
}
