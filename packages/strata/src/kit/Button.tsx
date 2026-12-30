/**
 * The button.
 *
 * One component, four variants, and the fill is the one action colour.
 *
 *  - **An icon-only size.** `size="icon"` is square at the `md` height and
 *    `size="icon-sm"` square at the `sm` one, so a glyph target never grows the
 *    toolbar it sits in, and **TypeScript refuses either without an
 *    `aria-label`**: an icon-only control whose only label is a glyph is
 *    invisible to a screen reader.
 *  - **A filled tone.** `danger` is outlined, deliberately: an outlined
 *    destructive button is the right default. The most destructive confirms
 *    want a solid fill, and `tone` fills the button with `--action-fg` on top,
 *    a pairing that measures at AA in both themes (a hand-written
 *    `bg-red-600` with white text stays red while the theme inverts).
 *  - **A tone that is a colour, not a fill.** `variant` decides *how* a tone
 *    is expressed: filled on `primary`/`secondary`, and a tinted glyph on
 *    `ghost` (the tone as the resting text colour, the tone's own weak
 *    background on hover). One word, one meaning — "what colour is this
 *    control" — and the shape answers "how loud".
 *  - **`reveal`.** The affordance that appears when its row is hovered, and
 *    also when it or its row is focused, so it is never reachable by keyboard
 *    yet invisible while focused.
 *  - **`pressed`.** A toolbar toggle: `aria-pressed` *and* the selected tint,
 *    together, so the state is visible to a screen-reader user as well.
 */import { createContext, forwardRef, useContext, useId, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import type { Tone } from './Surfaces';
import { Tooltip } from './Tooltip';
import { trackAttrs } from '../slots/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'overlay' | 'link' | 'bare';
export type ButtonSize = 'sm' | 'md' | 'icon' | 'icon-sm';
/**
 * The five tones, plus the accent.
 *
 * `accent` exists **only** as a tint: there is no solid accent button, because
 * the accent is the identity colour (links, focus, selection) and an action
 * is ink. Asking for `tone="accent"` on a filled variant
 * gets the tint, which is the nearest honest thing.
 */
export type ButtonTone = Tone | 'accent';

/*
 * **The look is plain CSS** (stage 2). Every class below is an `s-button-*`
 * recipe in `strata.css`, one class per piece, each spelled whole here so a
 * product's Tailwind content scan keeps it on the adapter path. A recipe holds
 * its own `:hover`, `:disabled` and `[aria-disabled="true"]` states, so a
 * blocked button that stays focusable needs no class rewrite of its own.
 */

/** An open disclosure trigger: a neutral fill (see `openFill`). */
const OPEN_FILL = 's-button-open';

const VARIANT: Record<ButtonVariant, string> = {
  // The primary action is the only filled thing on a page, and it is ink —
  // one fill, in both themes. It is deliberately *not* `--accent`: the accent
  // is the identity colour (links, focus, selection) and an action is not an
  // identity. A primary that is not ready keeps its fill and shape at 0.45
  // opacity, so it still reads as the main action, just unavailable — never a
  // grey button; no hover, cursor not-allowed. WCAG 1.4.3 exempts an inactive
  // control; `disabledReason` says what is missing.
  primary: 's-button-primary',
  // An outline button is a control, so it takes the fields' >= 3:1 control
  // border; one border ink per control row. A Popover / Menu trigger is this
  // variant. Every variant dims the same way as the primary — its own look at
  // 0.45, no hover — so a disabled outline beside a disabled primary is the
  // same state, not a second style, and never reads as the only live action.
  secondary: 's-button-secondary',
  ghost: 's-button-ghost',
  // The outline is the secondary's, so a Revoke… or Delete… beside outlined
  // safe actions is drawn at the same weight; the ink says danger, and the
  // tint and the danger edge arrive on hover. A pale `danger-border` outline
  // would read weaker than its neighbours.
  danger: 's-button-danger',
  // A control floating on top of an image. It is deliberately *not* a token pair:
  // the surface underneath is a photograph, so the control has to carry its
  // own contrast in both themes, and white-on-a-dark-veil is the only thing
  // that does. The backdrop blur keeps it legible over a busy image.
  overlay: 's-button-overlay',
  // **A link that is a button** ("Organization details",
  // "Open the case", "See their activity"). `strata.css` ("a link is a faint
  // hue") turns a regular-weight `s-button-link` into `--link` with an
  // underline at rest in both themes and the full underline on hover and
  // focus. The disabled look is that rule's too (`:disabled` /
  // `aria-disabled`), because it outranks the recipe.
  link: 's-button-link',
  // **No look of its own**, for a button that is a grid cell or an event chip
  // (a calendar slot, a chip in a time grid): no border, fill, height,
  // padding or pill, and the text style of what it sits in. It keeps the
  // kit's focus ring, the disabled fade and `disabledReason`; the caller
  // draws the rest with its own classes.
  bare: 's-button-bare',
};

/**
 * `variant="link"` with `tone="neutral"`: a grey back-link or crumb ("All
 * runs"), ink on hover with the same underline. Any other tone is the link.
 */
const LINK_NEUTRAL = 's-button-link-neutral';

/**
 * The `disabled:` look keyed on `aria-disabled`, for a **caller's** class on a
 * blocked button that stays focusable (the kit's own look carries both states
 * in CSS). Each class is written out whole, so Tailwind's content scan of the
 * kit generates it; a `disabled:` class not listed here is still rewritten.
 */
const ARIA_DISABLED: Readonly<Record<string, string>> = {
  'disabled:opacity-[0.45]': 'aria-disabled:opacity-[0.45]',
  'disabled:brightness-100': 'aria-disabled:brightness-100',
  'disabled:cursor-not-allowed': 'aria-disabled:cursor-not-allowed',
  'disabled:bg-neutral-bg': 'aria-disabled:bg-neutral-bg',
  'disabled:text-ink-faint': 'aria-disabled:text-ink-faint',
  'disabled:border-edge': 'aria-disabled:border-edge',
  'disabled:hover:bg-panel': 'aria-disabled:hover:bg-panel',
  'disabled:hover:bg-transparent': 'aria-disabled:hover:bg-transparent',
  'disabled:bg-white/10': 'aria-disabled:bg-white/10',
  'disabled:text-white/50': 'aria-disabled:text-white/50',
  'disabled:hover:text-ink-muted': 'aria-disabled:hover:text-ink-muted',
  'disabled:hover:border-edge-hover': 'aria-disabled:hover:border-edge-hover',
  'disabled:no-underline': 'aria-disabled:no-underline',
};

/** A caller's classes with each `disabled:` class swapped for its `aria-disabled:` twin. */
function ariaDisabledLook(look: string): string {
  return look.replace(/(^|\s)disabled:(\S+)/g, (_, space: string, rest: string) => space + (ARIA_DISABLED[`disabled:${rest}`] ?? `aria-disabled:${rest}`));
}

/*
 * **Tone is not an action fill.** Colour means state and selection, so a solid
 * button in any tone but `danger` is drawn with the action fill; only `danger`
 * keeps its colour, because a destructive confirm is the one action whose
 * colour *is* its state. A filled tone (the confirm) is a primary too: same
 * dimmed fill when disabled, never grey.
 */
const TONE_FILL: Record<Tone, string> = {
  success: 's-button-fill',
  warning: 's-button-fill',
  danger: 's-button-fill-danger',
  info: 's-button-fill',
  neutral: 's-button-fill',
  violet: 's-button-fill',
};

/**
 * The same tone, expressed as a glyph colour rather than a fill — the shape a
 * tinted icon affordance wants: coloured at rest, the tone's own weak
 * background under the pointer. `neutral` is the muted ink, because a neutral
 * icon button is not a *grey* icon button, it is the default one.
 */
const TONE_TINT: Record<ButtonTone, string> = {
  success: 's-button-tint-success',
  warning: 's-button-tint-warning',
  danger: 's-button-tint-danger',
  info: 's-button-tint-info',
  neutral: 's-button-tint-neutral',
  violet: 's-button-tint-violet',
  accent: 's-button-tint-accent',
};

/**
 * The pressed (selected) appearance of a toggle button.
 *
 * Default is the selection tint used everywhere. A toggle that carries
 * a *tone* — a log view's "errors only" filter — keeps its tone while pressed,
 * because there the colour is the meaning and the accent would erase it.
 */
// The pressed tint never underlines: a toggle is not a link, under the pointer
// or after a tap.
const PRESSED = 's-button-pressed';

const TONE_PRESSED: Record<ButtonTone, string> = {
  success: 's-button-pressed-success',
  warning: 's-button-pressed-warning',
  danger: 's-button-pressed-danger',
  info: 's-button-pressed-info',
  neutral: 's-button-pressed-neutral',
  violet: 's-button-pressed-violet',
  accent: PRESSED,
};

/**
 * Hidden until its group is hovered, or until it is focused.
 *
 * The group's focus-within matters as much as the control's own focus: the
 * control is inside a row, and a keyboard user arriving at the row should see
 * what the row offers before they reach the control itself.
 */
const REVEAL = 's-button-reveal';

// 32 px and 28 px. Pill-shaped (see `buttonShape` below), so a label gets a
// little more air at the ends. `sm` is 32 px below 640 px (a phone's tap
// target), 28 px from there up. A glyph target (`icon`, `icon-sm`) is square:
// as tall as the control beside it and no wider.
const SIZE: Record<ButtonSize, string> = {
  sm: 's-button-sm',
  md: 's-button-md',
  icon: 's-button-icon',
  'icon-sm': 's-button-icon-sm',
};

/**
 * A link's sizes: **no horizontal padding**, so it sits on the text column it
 * belongs to, and the body steps (`md` 14 px, `sm` 13 px) rather than a
 * button's 12 px, so it reads at the size of the text beside it. The height
 * stays the tap target.
 */
const LINK_SIZE: Record<'sm' | 'md', string> = {
  sm: 's-button-link-sm',
  md: 's-button-link-md',
};

/**
 * The shape. **A pill is an action**: every labelled button is `rounded-full`, and so is a glyph button
 * that stands alone with its own border or fill (a circle). A bare glyph — a
 * ghost or tinted icon button in a row, a toolbar or a menu — keeps the 6 px
 * control radius, because its hover tint sits inside a dense line of other
 * square-shouldered things and a circle there reads as a badge. Inputs,
 * selects and every other field stay 6 px: a pill is something you press,
 * never something you type into.
 */
export function buttonShape(variant: ButtonVariant, size: ButtonSize, bare = false): string {
  // A link is text: no pill, just a small radius for the focus ring.
  if (variant === 'link' || variant === 'bare') return 's-button-text';
  const glyph = size === 'icon' || size === 'icon-sm';
  if (!glyph) return 's-button-pill';
  return bare || variant === 'ghost' ? 's-button-rounded' : 's-button-pill';
}

interface ButtonBase extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  /**
   * How loud the button is. `primary` is the filled ink action, one per view;
   * `secondary` (default) is outlined; `ghost` has no border until hovered;
   * `danger` is an outlined destructive action; `overlay` is a translucent
   * white control for use over an image; `link` draws the button as a text link;
   * `bare` has no look at all (no border, fill, height or padding), for a grid
   * cell or an event chip whose caller draws it.
   */
  variant?: ButtonVariant;
  /**
   * The button's colour. `variant` decides how it is expressed:
   *
   *  - on `primary` / `secondary`, a **fill** in the tone with `--action-fg`
   *    on top — for a destructive confirm, not for emphasis;
   *  - on `ghost`, a **tint** — the tone as the resting glyph colour with the
   *    tone's weak background on hover, which is the icon affordance.
   *
   * `danger` as a *variant* is the outlined destructive button and is not the
   * same thing; it stays the default for a destructive action in a form.
   */
  tone?: ButtonTone;
  /**
   * A toggle. Sets `aria-pressed` and draws the selection tint while on, so
   * the state reaches the accessibility tree and the screen at once.
   */
  pressed?: boolean;
  /**
   * Hidden until the row it sits in is hovered or focused. The row must carry
   * Tailwind's `group`. Never spell this by hand — the focus half is the half
   * that gets forgotten.
   */
  reveal?: boolean;
  /**
   * Shows a spinner and ignores a press until it is done. The label stays, so
   * the width does. The button keeps keyboard focus (`aria-disabled` and a
   * click guard, not the native `disabled`, which would drop focus to the page
   * mid-save), as GOV.UK's prevent-double-click and Primer's loading buttons do.
   */
  busy?: boolean;
  /**
   * Why the button is disabled ("Name the environment first"). With
   * `disabled`, the button stays focusable (`aria-disabled`, the click is
   * swallowed), so a person can find out what is missing instead of guessing.
   *
   * The reason is drawn as muted text beside the button (above it, for a
   * `w-full` button) and the button is described by it. A `FormActions`
   * whose `note` is the same words already shows them, so there the button
   * keeps the reason in a tooltip only.
   */
  disabledReason?: string;
  /**
   * The caller already shows `disabledReason` on screen next to the button
   * (its own footer line). The button then keeps the reason in a tooltip and
   * does not draw it a second time.
   */
  reasonShown?: boolean;
  /**
   * The caller's own `aria-describedby` already carries `disabledReason` (a
   * shared reason line drawn for a pair of buttons, say), so the tooltip does
   * not describe the button a second time. Without it, the tooltip's
   * description is added to the caller's `aria-describedby`.
   */
  reasonDescribed?: boolean;
  /**
   * The caller draws `disabledReason` itself, visibly, right by the button
   * (one line shared by a pair of buttons, say). The button then has no
   * tooltip, because the words are already on screen.
   *
   * Pass `aria-describedby` naming that on-screen element with it; without one
   * the reason reaches only sighted users, and development builds warn.
   */
  reasonOnScreen?: boolean;
  /**
   * How `disabledReason` is shown: `text` (default) draws it beside the
   * button; `tooltip` keeps it in a tooltip on hover and focus, still
   * describing the button, for a dense bar (a sticky bulk-action bar, a
   * toolbar) where a sentence beside the primary would widen the row.
   */
  reasonAs?: 'text' | 'tooltip';
  /**
   * Where the disabled reason's tooltip opens: `top` (default) or `bottom`.
   * A control at the edge of a clipping container (a card header, a list's
   * last row) opens it toward the container's interior, for example
   * `tipSide="bottom"` under a header.
   */
  tipSide?: 'top' | 'bottom';
  /**
   * How the disabled reason's tooltip lines up with the button: `end`
   * (default) or `start`. Use `start` for a control at a container's left edge.
   */
  tipAlign?: 'start' | 'end';
  /** Leading glyph. Decorative — give the button a real label as well. */
  icon?: ReactNode;
  /**
   * Draws the glyph and the label as **one inline run**, so the button's
   * baseline is its label's. A flex button takes its baseline from its first
   * item, and an icon's is its bottom edge, a few pixels off a row of labels.
   * Set it in a row that aligns its actions on one baseline (`ErrorState` does
   * for its secondary buttons); the look is otherwise the same.
   */
  inlineLabel?: boolean;
  /**
   * A stable name for interaction analytics, rendered as `data-iluisa-id`.
   * Clicks are counted by this name, so a restyle or a moved button keeps its history.
   */
  trackId?: string;
  /** Escape hatch for layout only (width, margin). Never for colour or type. */
  className?: string;
}

/**
 * An icon-only button must carry its own name. This is the type that says so:
 * `size="icon"` without `aria-label` does not compile.
 */
export type ButtonProps =
  | (ButtonBase & {
    /**
     * `md` (default, 32 px) or `sm` (28 px from the `sm` breakpoint up, 32 px
     * below it). `icon` and `icon-sm` are square glyph-only buttons at those
     * heights and require an `aria-label`.
     */
    size?: 'sm' | 'md';
  })
  | (ButtonBase & { size: 'icon' | 'icon-sm'; 'aria-label': string });

/**
 * The classes for a given shape, without the element.
 *
 * Exported for exactly one reason: some controls have to be an `<a href>` and
 * not a `<button>` — a sign-in that leaves for the identity provider is a
 * navigation, and turning it into a scripted `<button>` breaks middle-click,
 * "copy link address" and a screen reader's announcement of where it goes.
 */
export function buttonClasses(variant: ButtonVariant = 'secondary', size: ButtonSize = 'md', extra = '') {
  const link = variant === 'link' && (size === 'sm' || size === 'md');
  if (variant === 'bare') return `s-button ${buttonShape(variant, size)} ${VARIANT.bare} ${extra}`.trim();
  return `s-button s-button-center ${buttonShape(variant, size)} ${link ? 's-button-regular' : 's-button-medium'} ${link ? LINK_SIZE[size] : SIZE[size]} ${VARIANT[variant]} ${extra}`.trim();
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(props, ref) {
  const {
    variant: asked = 'secondary', size = 'md', tone, pressed, reveal = false, busy = false,
    icon, className = '', disabled, children, type = 'button', disabledReason, reasonShown = false, reasonDescribed = false, reasonOnScreen = false, reasonAs = 'text', tipSide = 'top', tipAlign = 'end', onClick, inlineLabel = false, trackId, ...rest
  } = props as ButtonBase & { size?: ButtonSize };
  const noted = useContext(FormNoteContext);
  const notedId = useContext(FormNoteIdContext);
  const reasonSlot = useContext(FormReasonSlotContext);
  const reasonId = useId();
  const labelled = size === 'sm' || size === 'md';
  // A labelled accent tint *is* a link ("Use a repository instead"), so it is
  // drawn as one: regular weight (the link-colour rule skips `font-medium`)
  // and the link sizes' zero padding.
  const variant: ButtonVariant = labelled && !pressed && (asked === 'link' || tone === 'accent') ? 'link' : asked;
  const link = variant === 'link' && labelled;
  // Disabled *for a reason*: focusable, announced as disabled, inert to a
  // click (which also cancels a form's implicit submission), with its reason.
  const blocked = !!disabled && !busy && !!disabledReason;
  // Busy, or blocked: focusable and announced as unavailable, the press ignored. Native `disabled` is kept
  // for a button that is simply unavailable.
  const inert = blocked || busy;
  // The reason is on screen beside the button unless the caller (or the
  // footer's note) already shows the same words.
  const inline = blocked && reasonAs !== 'tooltip' && !reasonShown && !reasonOnScreen && noted !== disabledReason;
  // When the footer's note already says it, the button points at that note.
  const fromNote = blocked && !reasonShown && !reasonOnScreen && noted === disabledReason ? notedId : undefined;
  const describedBy = [rest['aria-describedby'], inline ? reasonId : fromNote].filter(Boolean).join(' ') || undefined;
  if (import.meta.env?.DEV && blocked && reasonOnScreen && !rest['aria-describedby']) console.warn(`Button: reasonOnScreen needs aria-describedby naming the on-screen reason ("${disabledReason}").`);
  // A tone is a fill on a solid variant and a tint on a ghost one; `accent`
  // has no fill at all, so it is a tint wherever it is asked for.
  const tinted = tone && (variant === 'ghost' || tone === 'accent');
  const colours = pressed
    ? (tone ? TONE_PRESSED[tone] : PRESSED)
    : link
      ? (tone === 'neutral' ? LINK_NEUTRAL : VARIANT.link)
    : tinted
      ? TONE_TINT[tone]
      : tone
        ? TONE_FILL[tone as Tone]
        : VARIANT[variant];
  // A tint (a ghost with a tone, or `accent` anywhere) is a bare glyph too.
  // A row-shaped button is not a pill: a full-width disclosure row passing
  // `rounded-none` keeps its square edge, and a menu row (`w-full
  // justify-start`) or a multi-line choice (`h-auto`) keeps the 6 px row radius.
  const row = /\bh-auto\b/.test(className) || (/\bw-full\b/.test(className) && /\bjustify-start\b/.test(className));
  // A secondary or ghost that opens something (a menu, a filter panel) shows that it is
  // open — a neutral fill while `aria-expanded` is true — so the
  // panel has a visible owner. Not a primary (its fill already says it), a
  // link, a tint, a pressed toggle or a row-shaped disclosure.
  // Only a trigger that owns a panel (`aria-haspopup` or `aria-controls`)
  // fills: a collapse toggle is `aria-expanded` with no panel, and a fill
  // there would read as stuck.
  const ownsPanel = !!(rest as Record<string, unknown>)['aria-haspopup'] || !!(rest as Record<string, unknown>)['aria-controls'];
  const openFill = ownsPanel && (variant === 'secondary' || variant === 'ghost') && !link && !tinted && !tone && pressed === undefined && !row
    && !/\brounded-none\b/.test(className)
    ? OPEN_FILL : '';
  // An icon-only toggle with `aria-expanded` and no panel (a collapse «) keeps
  // the ink glyph while expanded, with no fill: a ghost glyph rests in muted
  // ink, which thin chevron strokes antialias to about (132,134,140), too
  // faint for an open state.
  const expandedInk = !openFill && !ownsPanel && variant === 'ghost' && /^icon/.test(String(size)) && !tinted && !tone
    && (rest as Record<string, unknown>)['aria-expanded'] !== undefined
    ? 's-button-expanded-ink' : '';
  const shape = /\brounded-none\b/.test(className) ? '' : link ? buttonShape('link', size) : row ? 's-button-rounded' : buttonShape(variant, size, !!tinted);
  // A link is regular weight: the link colour rule skips a medium-weight
  // link (a row's name stays ink), and body links are regular weight.
  // A caller's own `justify-*` replaces the centred default, so a menu row
  // (`w-full justify-start`) keeps its label at the start.
  const justify = /(^|\s)justify-/.test(className) ? '' : 's-button-center';
  // The caller's classes come last; on a blocked button their `disabled:`
  // classes take the `aria-disabled:` twin (the kit's own recipes carry both).
  const caller = inert ? ariaDisabledLook(className) : className;
  const bare = variant === 'bare';
  const look = ['s-button', bare ? '' : justify, shape, bare ? '' : link ? 's-button-regular' : 's-button-medium', 's-button-blockable',
    bare ? '' : link ? LINK_SIZE[size as 'sm' | 'md'] : SIZE[size], colours, openFill, expandedInk, reveal ? REVEAL : '', caller].filter(Boolean).join(' ');
  const button = (
    <button
      ref={ref}
      type={type}
      disabled={inert ? undefined : disabled}
      aria-disabled={inert || undefined}
      aria-busy={busy || undefined}
      aria-pressed={pressed === undefined ? undefined : pressed}
      // The hook for the dark open fill (strata.css), where `--tone-neutral-bg`
      // is one step off the page and the open state would all but vanish.
      data-open-fill={openFill ? '' : undefined}
      onClick={inert ? (e) => e.preventDefault() : onClick}
      className={look}
      {...trackAttrs(trackId)}
      {...rest}
      aria-describedby={describedBy}
    >
      {inlineLabel
        ? labelRun(busy ? <Loader2 className="s-button-spinner" aria-hidden /> : icon, children, size)
        : (
          <>
            {busy
              ? <Loader2 className="s-button-spinner" aria-hidden />
              : icon}
            {children}
          </>
        )}
    </button>
  );
  if (!blocked) return button;
  // The tooltip describes the button unless the footer's note or the caller (`reasonDescribed`) already
  // says the reason; a caller's other description is merged with it, never replaced, so every reason is announced once.
  if (!inline && reasonOnScreen) return button;
  if (!inline) return <Tooltip content={disabledReason!} side={tipSide} align={tipAlign} describe={!fromNote && !reasonDescribed}>{button}</Tooltip>;
  // In a `FormActions` footer the reason takes the footer's note place on the
  // left, so it never splits Cancel from the primary.
  if (reasonSlot) {
    return (
      <>
        {createPortal(<span id={reasonId} data-button-reason className="s-button-reason">{disabledReason}</span>, reasonSlot)}
        {button}
      </>
    );
  }
  // A full-width button takes its reason on the line above; any other sits
  // after its reason on one line, both right-aligned, wrapping on a phone.
  const full = /\bw-full\b/.test(className);
  return (
    <span
      data-button-reason-wrap
      className={full
        ? 's-button-reason-wrap-full'
        : 's-button-reason-wrap'}
    >
      <span id={reasonId} data-button-reason className="s-button-reason">{disabledReason}</span>
      {button}
    </span>
  );
});

/**
 * The glyph and the label as one inline run (`inlineLabel`): the glyph on the
 * x-height centre (`align-middle`), the size's gap as its right margin.
 */
function labelRun(lead: ReactNode, children: ReactNode, size: ButtonSize) {
  if (size === 'icon' || size === 'icon-sm') return <>{lead}{children}</>;
  return (
    <span data-button-label>
      {lead ? <span aria-hidden className={`s-button-glyph ${size === 'md' ? 's-button-glyph-md' : 's-button-glyph-sm'}`} data-button-glyph>{lead}</span> : null}
      {children}
    </span>
  );
}

/**
 * The visible note of the footer the button sits in (`FormActions`), so a
 * disabled button whose reason is that same note does not repeat it.
 */
export const FormNoteContext = createContext<string | null>(null);

/** The id of that note, so a disabled button whose reason it is points at it. */
export const FormNoteIdContext = createContext<string | undefined>(undefined);

/** The left-hand slot of a `FormActions` footer, where a disabled button's reason goes. */
export const FormReasonSlotContext = createContext<HTMLElement | null>(null);

export default Button;

interface LinkButtonBase extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'className' | 'children'> {
  /** Where the link goes. It renders a real `<a href>`, so middle-click and "copy link" work. */
  href: string;
  /** The button look, as `Button`'s `variant`. Defaults to `secondary`. */
  variant?: ButtonVariant;
  /** Leading glyph. Decorative; give the link a text label or an `aria-label` as well. */
  icon?: ReactNode;
  /** As `Button`'s: glyph and label in one inline run (one baseline). */
  inlineLabel?: boolean;
  /** As `Button`'s: a stable name for interaction analytics, rendered as `data-iluisa-id`. */
  trackId?: string;
  className?: string;
  /** The link's label. */
  children?: ReactNode;
}

/**
 * An icon-only link must carry its own name, exactly as an icon-only button
 * must. Same discriminated shape, same reason: `size="icon-sm"` without
 * `aria-label` does not compile.
 */
type LinkButtonProps =
  | (LinkButtonBase & {
    /**
     * As `Button`'s: `md` (default) or `sm`; `icon` and `icon-sm` are square
     * glyph-only links and require an `aria-label`.
     */
    size?: 'sm' | 'md';
  })
  | (LinkButtonBase & { size: 'icon' | 'icon-sm'; 'aria-label': string });

/**
 * A link that wears the button. It is a link: it navigates, and it says so.
 *
 * It has the two icon sizes for a glyph link in a header beside other glyphs,
 * such as *Open in a new tab*, which must be a real anchor with a real `href`
 * (a popup blocker eats `window.open`, and Safari eats it whenever an `await`
 * moved it off the tap's stack).
 */
export function LinkButton(props: LinkButtonProps) {
  const {
    href, variant = 'secondary', size = 'md', icon, className = '', children, inlineLabel = false, trackId, ...rest
  } = props as LinkButtonBase & { size?: ButtonSize };
  return (
    <a href={href} className={buttonClasses(variant, size, className)} {...trackAttrs(trackId)} {...rest}>
      {inlineLabel ? labelRun(icon, children, size) : <>{icon}{children}</>}
    </a>
  );
}
