/**
 * Money as a range: "$11,800–$13,900" — an estimate is a range, and
 * a range is one string with an en dash and no spaces.
 */

/**
 * Whole units at and above 100 ("$11,800"), cents below ("$14.04"). Both ends
 * share the precision of the smaller one, so "$9.50–$12.00" never reads as
 * "$9.50–$12".
 */
export function formatMoneyRange(lo: number, hi: number, currency = 'USD', locale?: string): string {
  const [a, b] = lo <= hi ? [lo, hi] : [hi, lo];
  const digits = Math.abs(a) < 100 ? 2 : 0;
  const f = new Intl.NumberFormat(locale, {
    style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
  return a === b ? f.format(a) : `${f.format(a)}–${f.format(b)}`;
}

/**
 * A dollar amount, grouped: "$3,200.43 of $6,000.00". One formatter:
 *
 *  - grouped thousands at every size ("$12,480.00");
 *  - cents by default; `whole` for an estimate where cents add nothing ("$2,884");
 *  - below $1, four decimals by default (usage is metered in fractions of a
 *    cent: "$0.0042"); `small: 2` for a plain price;
 *  - exactly 0 is "$0.00", or "$0" with `whole`, so a column of whole
 *    dollars stays whole; no number (`null`, NaN) is `empty` ("—").
 */
export function formatUsd(n: number | null | undefined, opts: { whole?: boolean; small?: 2 | 4; empty?: string } = {}): string {
  const { whole = false, small = 4, empty = '—' } = opts;
  if (n === null || n === undefined || !Number.isFinite(n)) return empty;
  if (n === 0) return whole ? '$0' : '$0.00';
  const abs = Math.abs(n);
  const digits = whole && abs >= 1 ? 0 : abs < 1 ? small : 2;
  return new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(n);
}
