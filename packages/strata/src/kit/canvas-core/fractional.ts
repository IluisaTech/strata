/**
 * Fractional order keys: z-order is a string per shape, so "bring to front"
 * writes one key and two people reordering never fight over an array. The scheme
 * is the one Figma describes
 * (https://www.figma.com/blog/realtime-editing-of-ordered-sequences/, 2017) in
 * the base-62 variable-length integer + fraction form popularised by rocicorp's
 * CC0 `fractional-indexing` (https://github.com/rocicorp/fractional-indexing);
 * written here so the core has no dependency.
 *
 * A key is an integer part (its head letter gives its length: `a`..`z` positive,
 * `A`..`Z` negative) and a fraction with no trailing zero. Appending always
 * increments the integer part, so a board where every new shape goes on top
 * keeps short keys. Keys compare as plain strings (`<`), never with
 * `localeCompare`.
 */
export const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const ZERO = DIGITS[0];
const SMALLEST_INT = `A${ZERO.repeat(26)}`;

function midpoint(a: string, b: string | null): string {
  if (b !== null && a >= b) throw new Error(`order keys out of order: ${a} >= ${b}`);
  if (a.slice(-1) === ZERO || (b && b.slice(-1) === ZERO)) throw new Error('trailing zero in an order key');
  if (b) {
    let n = 0;
    while ((a[n] || ZERO) === b[n]) n++;
    if (n > 0) return b.slice(0, n) + midpoint(a.slice(n), b.slice(n));
  }
  const da = a ? DIGITS.indexOf(a[0]) : 0;
  const db = b !== null ? DIGITS.indexOf(b[0]) : DIGITS.length;
  if (db - da > 1) return DIGITS[Math.round(0.5 * (da + db))];
  if (b && b.length > 1) return b.slice(0, 1);
  return DIGITS[da] + midpoint(a.slice(1), null);
}

function integerLength(head: string): number {
  if (head >= 'a' && head <= 'z') return head.charCodeAt(0) - 97 + 2;
  if (head >= 'A' && head <= 'Z') return 90 - head.charCodeAt(0) + 2;
  throw new Error(`invalid order key head: ${head}`);
}

function integerPart(key: string): string {
  const n = integerLength(key[0]);
  if (n > key.length) throw new Error(`invalid order key: ${key}`);
  return key.slice(0, n);
}

/** True when `key` is a well-formed order key (the validator's check). */
export function isOrderKey(key: unknown): key is string {
  if (typeof key !== 'string' || key.length === 0 || key.length > 128 || key === SMALLEST_INT) return false;
  for (const c of key) if (!DIGITS.includes(c)) return false;
  try {
    const i = integerPart(key);
    return key.slice(i.length).slice(-1) !== ZERO;
  } catch {
    return false;
  }
}

function assertKey(key: string) {
  if (!isOrderKey(key)) throw new Error(`invalid order key: ${key}`);
}

function increment(x: string): string | null {
  const [head, ...digs] = x.split('');
  let carry = true;
  for (let i = digs.length - 1; carry && i >= 0; i--) {
    const d = DIGITS.indexOf(digs[i]) + 1;
    if (d === DIGITS.length) digs[i] = ZERO;
    else { digs[i] = DIGITS[d]; carry = false; }
  }
  if (!carry) return head + digs.join('');
  if (head === 'Z') return `a${ZERO}`;
  if (head === 'z') return null;
  const h = String.fromCharCode(head.charCodeAt(0) + 1);
  if (h > 'a') digs.push(ZERO);
  else digs.pop();
  return h + digs.join('');
}

function decrement(x: string): string | null {
  const [head, ...digs] = x.split('');
  let borrow = true;
  for (let i = digs.length - 1; borrow && i >= 0; i--) {
    const d = DIGITS.indexOf(digs[i]) - 1;
    if (d === -1) digs[i] = DIGITS.slice(-1);
    else { digs[i] = DIGITS[d]; borrow = false; }
  }
  if (!borrow) return head + digs.join('');
  if (head === 'a') return `Z${DIGITS.slice(-1)}`;
  if (head === 'A') return null;
  const h = String.fromCharCode(head.charCodeAt(0) - 1);
  if (h < 'Z') digs.push(DIGITS.slice(-1));
  else digs.pop();
  return h + digs.join('');
}

/** A key strictly between `a` and `b` (null = open end). */
export function keyBetween(a: string | null, b: string | null): string {
  if (a !== null) assertKey(a);
  if (b !== null) assertKey(b);
  if (a !== null && b !== null && a >= b) throw new Error(`order keys out of order: ${a} >= ${b}`);
  if (a === null) {
    if (b === null) return `a${ZERO}`;
    const ib = integerPart(b);
    const fb = b.slice(ib.length);
    if (ib === SMALLEST_INT) return ib + midpoint('', fb);
    if (ib < b) return ib;
    const r = decrement(ib);
    if (r === null) throw new Error('cannot order below this key');
    return r;
  }
  const ia = integerPart(a);
  const fa = a.slice(ia.length);
  if (b === null) {
    const i = increment(ia);
    return i === null ? ia + midpoint(fa, null) : i;
  }
  const ib = integerPart(b);
  const fb = b.slice(ib.length);
  if (ia === ib) return ia + midpoint(fa, fb);
  const i = increment(ia);
  if (i === null) throw new Error('cannot order above this key');
  if (i < b) return i;
  return ia + midpoint(fa, null);
}

/** `n` ascending keys strictly between `a` and `b`. */
export function keysBetween(a: string | null, b: string | null, n: number): string[] {
  if (n <= 0) return [];
  if (n === 1) return [keyBetween(a, b)];
  if (b === null) {
    const out: string[] = [];
    let c = keyBetween(a, b);
    out.push(c);
    for (let i = 1; i < n; i++) { c = keyBetween(c, b); out.push(c); }
    return out;
  }
  if (a === null) {
    const out: string[] = [];
    let c = keyBetween(a, b);
    out.push(c);
    for (let i = 1; i < n; i++) { c = keyBetween(a, c); out.push(c); }
    return out.reverse();
  }
  const mid = Math.floor(n / 2);
  const c = keyBetween(a, b);
  return [...keysBetween(a, c, mid), c, ...keysBetween(c, b, n - mid - 1)];
}

/**
 * A key between `a` and `b` with two random trailing digits, so two people inserting at the same place at the
 * same time rarely produce the same key (ties are still broken by shape id at render time).
 */
export function jitteredKeyBetween(a: string | null, b: string | null, random: () => number = Math.random): string {
  const k = keyBetween(a, b);
  const d1 = DIGITS[Math.floor(random() * DIGITS.length) % DIGITS.length];
  const d2 = DIGITS[1 + (Math.floor(random() * (DIGITS.length - 1)) % (DIGITS.length - 1))];
  const c = k + d1 + d2;
  return (b === null || c < b) && (a === null || c > a) ? c : k;
}

/** Compare two (index, id) pairs: order key first, id breaks ties. */
export function compareOrder(a: { index: string; id: string }, b: { index: string; id: string }): number {
  if (a.index < b.index) return -1;
  if (a.index > b.index) return 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
