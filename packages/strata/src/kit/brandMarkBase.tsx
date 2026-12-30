/**
 * The two halves of `BrandMark` that need no vendor artwork: an uploaded logo
 * (`src`) and the initial / plug fallback.
 *
 * A separate module for the entry bundle, not for the API: a sign-in screen
 * is in the first-paint graph and only ever draws an operator-uploaded
 * identity-provider logo or a fallback, so importing `BrandMark` there would
 * ship the GitHub/Stripe/Postgres/MySQL SVGs to every visitor. `BrandMark`
 * renders through this module for those two
 * cases, so the markup cannot drift. Everything else keeps importing
 * `BrandMark` from the kit barrel; this file is not part of the barrel.
 */
import { Plug } from 'lucide-react';

export interface BaseMarkProps {
  /** The system's name: its initial is the fallback. */
  name?: string;
  /** An uploaded logo's URL. */
  src?: string;
  size?: number;
  className?: string;
  /** `data-brand-mark-id`, a test hook only. */
  testId?: string;
}

export function UploadedOrInitialMark({ src, name, size = 20, className = '', testId }: BaseMarkProps) {
  const box = { width: size, height: size };

  if (src) {
    return (
      <img
        src={src}
        alt=""
        style={box}
        width={size}
        height={size}
        // Eager: on the sign-in page it is above the fold on the one screen
        // that has to be instant, and a logo that fades in after the button is
        // a layout shift on a page people are about to click.
        loading="eager"
        decoding="async"
        className={`shrink-0 rounded-sm bg-neutral-bg object-contain ${className}`}
        data-brand-mark-kind="image"
        data-brand-mark-id={testId}
      />
    );
  }

  // The system's initial, or the generic plug when its name is unknown. The
  // app's own mark means "us" and nothing else. The fallback is the bare glyph
  // or letter, untinted (`TASTE.md` T-15, "no tinted icon squares"), so a plug
  // never sits in a grey square beside another system's bare plug.
  const initial = name?.trim().charAt(0).toUpperCase();
  return (
    <span
      style={{ ...box, fontSize: Math.max(10, Math.round(size * 0.55)) }}
      aria-hidden="true"
      className={`shrink-0 inline-flex items-center justify-center font-semibold leading-none text-ink-muted ${className}`}
      data-brand-mark-kind={initial ? 'initial' : 'glyph'}
      data-brand-mark-id={testId}
    >
      {initial || <Plug className="w-[70%] h-[70%]" />}
    </span>
  );
}
