/**
 * A picture that is not drawn because of where it comes from (`imageVerdict`, `markdownSafe.ts`): a quiet box
 * with its words and its host, never an `<img>`, so nothing is requested. To someone who can edit the text it
 * also says why ("Images from this site are not allowed here"). The editor and the `Markdown` renderer draw it.
 */
import { ImageOff } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import type { MarkdownImageResolver } from './markdown';
import { imageVerdict, safeHref, type ImageBlock, type ImageOrigins, type ImageVerdict } from './markdownSafe';

export function BlockedPicture({ alt, host, reason, editor }: { alt: string; host: string | null; reason?: ImageBlock; editor: boolean }) {
  const words = alt.trim() || 'Picture';
  const from = host ? ` from ${host}` : '';
  const why = reason === 'origin' ? 'Images from this site are not allowed here.' : 'This picture’s address can’t be used here.';
  return (
    <span className="strata-md-blocked" role="img" aria-label={`${words}: not shown${from}.${editor ? ` ${why}` : ''}`} data-blocked={reason ?? ''}>
      <ImageOff aria-hidden className="strata-md-blocked__icon" />
      <span className="strata-md-blocked__text" aria-hidden>
        <span className="strata-md-blocked__alt">{words}</span>
        {host && <span className="strata-md-blocked__host">{host}</span>}
        {editor && <span className="strata-md-blocked__why">{why}</span>}
      </span>
    </span>
  );
}

/** What is wrong with an address typed into "Insert a picture", in the person's words. */
export function pictureAddressProblem(v: ImageVerdict): string {
  switch (v.reason) {
    case 'origin': return `Images from ${v.host ?? 'that site'} are not allowed here.`;
    case 'credentials': return 'Take the user name and password out of the address.';
    case 'protocol-relative': return 'Write the whole address, starting https://.';
    case 'empty': return 'Enter the picture’s address.';
    default: return 'Use a web address (https://…) or a picture on this site.';
  }
}

/**
 * A picture with its caption under it, inside a line of text (where a `figure` cannot go): the `figure` role,
 * named by the caption. The caption wears the kit Image's (`strata-image__caption`).
 */
export function Captioned({ caption, children }: { caption?: string | null; children: ReactNode }) {
  const id = useId();
  if (!caption) return <>{children}</>;
  return (
    <span className="strata-md-figure" role="figure" aria-labelledby={id}>
      {children}
      <span id={id} className="strata-image__caption strata-md-figure__caption">{caption}</span>
    </span>
  );
}

/**
 * What a written picture is drawn from. The rule is on what the reader's browser would request: the resolver's
 * address when there is a resolver (an app's media proxy may serve another site's picture from this one), the
 * written one when there is none. `null`: the resolver declined it.
 */
export function pictureSource(
  src: string, ref: { alt: string; decorative: boolean }, resolveImage: MarkdownImageResolver | undefined, origins: ImageOrigins | undefined,
): { ok: true; image: NonNullable<ReturnType<MarkdownImageResolver>> } | { ok: false; verdict: ImageVerdict } | null {
  const written = imageVerdict(src, origins);
  // The page's own `http:` origin (a local or LAN install) is drawn as `imageVerdict` says; links stay `https:` only.
  const where = safeHref(src) ?? (written.ok && /^http:/i.test(src.trim()) ? { href: src.trim(), external: false, platform: false } : null);
  if (!where || where.platform) return { ok: false, verdict: written.ok ? { ok: false, reason: 'scheme', host: null } : written };
  const image = resolveImage ? resolveImage({ src: where.href, alt: ref.alt, decorative: ref.decorative }) : { src: where.href, ratio: 'auto' as const };
  if (!image) return null;
  const shown = imageVerdict(image.src, origins);
  const dark = image.darkSrc ? imageVerdict(image.darkSrc, origins) : shown;
  if (shown.ok && dark.ok) return { ok: true, image };
  // Blocked: named by the host the writer gave (the one a person recognises).
  return { ok: false, verdict: { ok: false, reason: (shown.ok ? dark : shown).reason, host: written.host ?? (shown.ok ? dark : shown).host } };
}
