/**
 * The Stripe mark.
 *
 * **Source:** https://stripe.com/newsroom/information
 * **Fetched from:** https://github.com/simple-icons/simple-icons/blob/master/icons/stripe.svg
 * (the monochrome single-path normalisation of the asset on that page)
 *
 * Stripe’s brand guidance allows the "S" mark for nominative use and requires it be shown in one colour when it is not on Stripe purple. It is `currentColor` here, so it is one colour by construction.
 *
 * Used **nominatively**: it names the system a connection talks to, at 24 px or
 * less, beside that system’s name as real text. It is `aria-hidden` for the
 * reason `Mark` is — the name is already there for a screen reader, and a glyph
 * that announced it a second time would be noise — and it is never redrawn,
 * recoloured into an accent, or used as an icon for anything of the app's own.
 */
export function StripeMark({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.594-7.305h.003z" />
    </svg>
  );
}

export default StripeMark;
