/**
 * Slot: a named element whose content can be edited or tested without a
 * release.
 *
 *   <Slot id="hero.title" as="h1" className="…">Ship it today</Slot>
 *
 * The children are the default, which is variant A. The app gateway may
 * rewrite the element as the page streams and writes the values it chose into
 * the page's bootstrap block; `Slot` reads that block before its first render,
 * so hydration matches the HTML the visitor received. With no value the
 * element renders exactly as written plus its `data-iluisa-slot` and
 * `data-iluisa-id` attributes.
 *
 * Kinds: `text` (children are plain text), `rich` (sanitized HTML from the
 * publish step; `default` is the children's Markdown source), `link`
 * (`href` and a text label), `image` (`src`, `alt`), `choice` (one of
 * several `SlotOption`s, all prerendered), `visible` (shown or dropped) and
 * `order` (`SlotSection`s reordered). No kind carries CSS or script.
 *
 * Every declaration is read from the source by the manifest plugin, so `id`,
 * `kind`, `default`, option and section names are string literals.
 */
import {
  Children, createContext, createElement, isValidElement, useContext,
  type ElementType, type HTMLAttributes, type ReactElement, type ReactNode,
} from 'react';
import {
  ID_ATTR, OPTION_ATTR, SECTION_ATTR, SLOT_ATTR, coerceSlotValue, readBootstrap,
  type SlotBootstrap, type SlotKind, type SlotValues,
} from '../slots/core';

const SlotContext = createContext<SlotBootstrap | null>(null);

/**
 * Supplies slot values explicitly: to a server render that resolves them, to
 * a preview, or to a test. Without it, slots read the page's bootstrap block.
 */
export function SlotProvider({ value, children }: { value: SlotBootstrap; children?: ReactNode }) {
  return <SlotContext.Provider value={value}>{children}</SlotContext.Provider>;
}

/**
 * The value published for a slot, checked against its kind, or `undefined`
 * when there is none and the code default applies. For a component that
 * renders the value itself (an animated heading, say) while a `Slot` marks
 * the element the gateway rewrites.
 */
export function useSlot<K extends SlotKind = 'text'>(id: string, kind?: K, keys?: readonly string[]): SlotValues[K] | undefined {
  const provided = useContext(SlotContext);
  const boot = provided ?? readBootstrap();
  if (!Object.prototype.hasOwnProperty.call(boot.slots, id)) return undefined;
  return coerceSlotValue((kind ?? 'text') as K, boot.slots[id], keys);
}

/** The analytics name of the assigned variant of each running experiment on this page. */
export function useSlotAssignments(): Readonly<Record<string, string>> {
  const provided = useContext(SlotContext);
  return (provided ?? readBootstrap()).assign;
}

type Rest = Omit<HTMLAttributes<HTMLElement>, 'children' | 'id' | 'defaultValue'> & Record<`data-${string}`, string | undefined>;

export type SlotProps = Rest & {
  /** The slot ID: a dotted lower-case label, unique in the app (`hero.title`). */
  id: string;
  /** `text` when absent. */
  kind?: SlotKind;
  /** The element to render. `span` by default; `a` for a link, `img` for an image, `div` for a choice or an order. */
  as?: ElementType;
  /**
   * The default where children cannot state it: a rich slot's Markdown, a
   * choice's default option (else the first), a visible slot's `false`.
   */
  default?: string | boolean;
  /** The longest value an editor may publish, for text slots. */
  maxLength?: number;
  /** An order slot's section keys, when its sections are rendered from data. */
  sections?: readonly string[];
  /** A link slot's default `href`. */
  href?: string;
  /** An image slot's default `src`. */
  src?: string;
  /** An image slot's default `alt`; required. */
  alt?: string;
  children?: ReactNode;
};

const DEFAULT_ELEMENT: Record<SlotKind, ElementType> = {
  text: 'span', rich: 'div', link: 'a', image: 'img', choice: 'div', visible: 'div', order: 'div',
};

function named(children: ReactNode): ReactElement<{ name: string }>[] {
  return Children.toArray(children).filter(
    (c): c is ReactElement<{ name: string }> => isValidElement(c) && typeof (c.props as { name?: unknown }).name === 'string',
  );
}

export function Slot(props: SlotProps) {
  const {
    id, kind = 'text', as, default: fallback, maxLength: _maxLength, sections, href, src, alt, children, ...rest
  } = props;
  const element = as ?? DEFAULT_ELEMENT[kind];
  const marks = { [SLOT_ATTR]: id, [ID_ATTR]: id };
  // A link or an image slot owns href, src and alt; any other kind passes them
  // to its element, so a text slot on an <a> keeps the link.
  const own = kind === 'link' || kind === 'image' ? {} : Object.fromEntries(Object.entries({ href, src, alt }).filter(([, v]) => v !== undefined));
  const attrs = { ...own, ...rest };
  const keys = kind === 'choice' ? named(children).map((c) => c.props.name)
    : kind === 'order' ? (sections ?? named(children).map((c) => c.props.name)) : undefined;
  const value = useSlot(id, kind, keys);

  switch (kind) {
    case 'text':
      return createElement(element, { ...attrs, ...marks }, (value as string | undefined) ?? children);
    case 'rich':
      return value === undefined
        ? createElement(element, { ...attrs, ...marks }, children)
        : createElement(element, { ...attrs, ...marks, dangerouslySetInnerHTML: { __html: value as string } });
    case 'link': {
      const link = value as SlotValues['link'] | undefined;
      return createElement(element, { ...attrs, ...marks, href: link?.href ?? href }, link?.label ?? children);
    }
    case 'image': {
      const image = value as SlotValues['image'] | undefined;
      return createElement(element, {
        ...attrs, ...marks, src: image?.src ?? src, alt: image?.alt ?? alt, ...(image?.srcset ? { srcSet: image.srcset } : {}),
      });
    }
    case 'visible':
      if ((value ?? fallback ?? true) === false) return null;
      return createElement(element, { ...attrs, ...marks }, children);
    case 'choice': {
      // Unchosen, every option is in the page; the stylesheet or the host
      // shows the first. Chosen, only that option renders, as the gateway
      // dropped the others.
      const chosen = value as string | undefined;
      const options = chosen === undefined ? children : named(children).filter((c) => c.props.name === chosen);
      return createElement(element, { ...attrs, ...marks }, options);
    }
    case 'order': {
      const order = value as string[] | undefined;
      if (!order) return createElement(element, { ...attrs, ...marks }, children);
      const byName = new Map(named(children).map((c) => [c.props.name, c]));
      return createElement(element, { ...attrs, ...marks }, order.map((name) => byName.get(name)).filter(Boolean));
    }
    default:
      return createElement(element, { ...attrs, ...marks }, children);
  }
}

type PartProps = Omit<HTMLAttributes<HTMLElement>, 'children'> & Record<`data-${string}`, string | undefined> & {
  /** The option's or section's key: lower case, one label part. */
  name: string;
  /** The element to render; `div` by default. */
  as?: ElementType;
  children?: ReactNode;
};

/** One option of a `choice` slot. Every option is prerendered; the gateway keeps the chosen one. */
export function SlotOption({ name, as = 'div', children, ...rest }: PartProps) {
  return createElement(as, { ...rest, [OPTION_ATTR]: name }, children);
}

/** One section of an `order` slot. */
export function SlotSection({ name, as = 'div', children, ...rest }: PartProps) {
  return createElement(as, { ...rest, [SECTION_ATTR]: name }, children);
}
