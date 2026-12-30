/**
 * The mark of a system that is **not** ours.
 *
 * A person setting up a Stripe webhook is not reading; they are scanning for
 * the thing they already have a picture of in their head, and a catalogue of
 * twelve text cards makes them read all twelve. A mark is how a row says
 * *this one* before any word is parsed.
 *
 * ## One component, because two would drift
 *
 * Sign-in, a provider list, a connector catalogue, a connection list, a
 * connection hero and a handler row all draw the same mark, and they must
 * agree, so the drawing is one component and a sign-in logo is a thin
 * resolver over it.
 *
 * Two sources, one shape:
 *
 *  - **`brand`** — a closed enum the connector registry sends,
 *    resolved to a mark bundled with the kit. Nothing is fetched, so the catalogue draws the same thing on a
 *    disconnected laptop as it does in the cluster.
 *  - **`src`** — bytes an operator uploaded, for the one case where the
 *    platform cannot know the logo in advance: a customer's own identity
 *    provider. Only a sign-in logo passes this.
 *
 * Neither is required. With no brand it knows and no `src`, it draws the
 * system's initial (`name`) in a neutral tile, or a plug glyph when there is
 * no name either — a shape rather than a ragged left edge, quieter than the
 * name beside it.
 *
 * ## Trademarks
 *
 * Every vendor mark under `marks/` is the vendor's **own published artwork**,
 * copied unmodified, with the brand page it came from in the file's header.
 * None of them is redrawn here, because a redrawn trademark is a wrong
 * trademark. They are used nominatively — at 24 px or less, beside the
 * system's name as real text, to say which system a connection talks to — and
 * they are drawn in `currentColor`, so a mark takes the ink of the surface it
 * sits on and is never tinted with the accent or a tone. That is the same
 * rule `Mark` follows, and it is the rule that keeps your own identity and
 * somebody else's apart.
 *
 * A brand whose mark could not be sourced from its own brand page gets a
 * **glyph**, not an approximation.
 *
 * ## `aria-hidden`, always
 *
 * As with `Mark`, and for the same reason: the
 * name is always beside it as real text, so a screen reader that also
 * announced the glyph would say it twice.
 */
import { Database, Globe, MessagesSquare, Plug, Webhook } from 'lucide-react';
import type { ReactNode } from 'react';
import { GithubMark } from './marks/GithubMark';
import { StripeMark } from './marks/StripeMark';
import { PostgresMark } from './marks/PostgresMark';
import { MysqlMark } from './marks/MysqlMark';
import { UploadedOrInitialMark } from './brandMarkBase';

/**
 * The closed set the connector registry sends.
 *
 * Closed on purpose: a registry that invents a brand gets the fallback rather
 * than a broken image, and the set can only grow by shipping the artwork with
 * it. `isBrand` is the guard, so a string off the wire never indexes this map
 * directly.
 */
export const BRANDS = [
  'github', 'slack', 'stripe', 'postgres', 'mysql',
  'webhook', 'rest', 'database', 'generic',
] as const;

export type Brand = (typeof BRANDS)[number];

export function isBrand(value: unknown): value is Brand {
  return typeof value === 'string' && (BRANDS as readonly string[]).includes(value);
}

/**
 * The four vendor marks that are the vendors' own artwork.
 *
 * Slack is deliberately absent: its mark is not published as a single-colour
 * SVG, and redrawing it is not ours to do. It falls through to the
 * conversation glyph, which is honest about being a glyph.
 */
const VENDOR: Partial<Record<Brand, (p: { className?: string }) => ReactNode>> = {
  github: GithubMark,
  stripe: StripeMark,
  postgres: PostgresMark,
  mysql: MysqlMark,
};

/**
 * What a brand with no vendor artwork draws.
 *
 * These are **glyphs about the mechanism**, not likenesses: a webhook is an
 * arrow into a hook, a REST destination is the network, a database is a
 * database. `generic` gets a plug, so an unrecognised type looks like a connection
 * rather than like a failure.
 */
const GLYPH: Record<string, (p: { className?: string }) => ReactNode> = {
  slack: MessagesSquare,
  webhook: Webhook,
  rest: Globe,
  database: Database,
  generic: Plug,
};

export function BrandMark({
  brand, src, name, size = 20, className = '', testId,
}: {
  /**
   * The system's name. With no artwork and no glyph, the mark falls back to
   * its **initial** in a neutral tile, never to a generic logo that could be
   * mistaken for another vendor's.
   */
  name?: string;
  /** The registry's `brand`. Anything outside `BRANDS` falls back. */
  brand?: string;
  /**
   * An uploaded logo's URL, for a system the platform cannot know in advance.
   * Wins over `brand` — an operator who uploaded a logo meant it.
   */
  src?: string;
  /** Rendered edge, in pixels. 20 in a row, 24 on a card, 28 on a hero. */
  size?: number;
  className?: string;
  /**
   * Only a test hook on the element; never rendered to the user. It is
   * `data-brand-mark-**id**` and not `data-brand-mark`, because `Mark` already
   * uses the bare attribute as a boolean flag and one attribute meaning two
   * things is how a selector quietly starts matching the wrong element.
   */
  testId?: string;
}) {
  const box = { width: size, height: size };

  if (src) return <UploadedOrInitialMark src={src} size={size} className={className} testId={testId} />;

  const Vendor = isBrand(brand) ? VENDOR[brand] : undefined;
  if (Vendor) {
    return (
      <span
        style={box}
        aria-hidden="true"
        className={`shrink-0 inline-flex items-center justify-center text-ink ${className}`}
        data-brand-mark-kind="vendor"
        data-brand-mark-id={testId ?? brand}
      >
        <Vendor className="w-full h-full" />
      </span>
    );
  }

  const Glyph = brand ? GLYPH[brand] : undefined;
  if (Glyph) {
    return (
      <span
        style={box}
        aria-hidden="true"
        className={`shrink-0 inline-flex items-center justify-center text-ink-muted ${className}`}
        data-brand-mark-kind="glyph"
        data-brand-mark-id={testId ?? brand}
      >
        <Glyph className="w-[85%] h-[85%]" />
      </span>
    );
  }

  return <UploadedOrInitialMark name={name} size={size} className={className} testId={testId} />;
}

export default BrandMark;
