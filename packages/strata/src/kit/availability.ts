/**
 * The "not available" contract, the data half.
 *
 * A gate answers `{ available: false, reason, needs: [{ what, who, where }] }`.
 * Until a route answers that way, its adapter turns the route's 404 into the
 * same shape with `gateFrom404`, and probes it once per session with
 * `probeOnce`: an off feature is never polled.
 *
 * The kit renders the shape with one component, `StateMessage kind="unconfigured"` with `gate`.
 */

import { registerTestReset } from './internal/testResets';

/** One thing a gate needs: what, who can provide it, and where they do it. */
export interface AvailabilityNeed {
  /** A noun phrase: "A compute connection", "Artifact signing". */
  what: string;
  /** Who can do it: "platform admin", "org admin", "a platform admin". */
  who: string;
  /** Where it is done, as the server says it: an app path ("/settings/compute") or a breadcrumb ("Settings › Billing"). */
  where?: string | null;
  /** An app path for `where`, when the adapter knows one and `where` is a breadcrumb. */
  href?: string | null;
}

export interface Availability {
  available: boolean;
  /** A sentence, or a code the adapter did not translate (codes are never shown). */
  reason?: string | null;
  needs?: AvailabilityNeed[] | null;
}

/** The gate shape when it is one (`available: false` with or without needs), else null. */
export function parseAvailability(body: unknown): Availability | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (b.available !== false) return null;
  const needs = Array.isArray(b.needs)
    ? b.needs
        .filter((n): n is Record<string, unknown> => !!n && typeof n === 'object')
        .filter((n) => typeof n.what === 'string' && typeof n.who === 'string')
        .map((n) => ({
          what: n.what as string,
          who: n.who as string,
          where: typeof n.where === 'string' ? n.where : null,
          href: typeof n.href === 'string' ? n.href : null,
        }))
    : [];
  return { available: false, reason: typeof b.reason === 'string' ? b.reason : null, needs };
}

/**
 * The codes a server writes when the *route* is the problem, not the object.
 * They arrive as `application/problem+json` (RFC 9457), either top-level
 * (`code`) or nested (`problem.code`). `http_<n>` is accepted only inside a
 * body that declares `schema: "problem.v1"`, where it is the generic
 * route-level code.
 */
const ROUTE_LEVEL_CODES = new Set(['route_not_found', 'method_not_allowed', 'not_implemented']);
const ROUTE_LEVEL_HTTP = new Set(['http_404', 'http_405', 'http_501']);

/** Whether a parsed error body says "no such route here" (a route-level problem). */
export function isRouteLevelProblem(body: unknown): boolean {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const b = body as Record<string, unknown>;
  const nested = b.problem && typeof b.problem === 'object' ? (b.problem as Record<string, unknown>) : undefined;
  const problem = b.schema === 'problem.v1' ? b : nested;
  const problemCode = typeof problem?.code === 'string' ? problem.code : undefined;
  if (problemCode && (ROUTE_LEVEL_CODES.has(problemCode) || (problem!.schema === 'problem.v1' && ROUTE_LEVEL_HTTP.has(problemCode)))) return true;
  return typeof b.code === 'string' && ROUTE_LEVEL_CODES.has(b.code);
}

/**
 * Whether an error means "this service does not serve the route yet".
 *
 * Many routers answer an unknown route with a plain-text 404 (`404 page not
 * found`, no JSON body), while a real handler's 404 is JSON (`{error}`); only
 * the first counts. A server that writes problem details answers an unknown
 * route 404, a wrong method 405 and an unwired operation 501 as
 * `application/problem+json` with `code: route_not_found` /
 * `method_not_allowed` / `not_implemented`; that body is recognised by its
 * code. A handler's own JSON 404 (`not_found`, `service_not_found`) is still
 * an answer: the object is missing, not the route.
 */
export function isRouteMissing(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { status?: number; body?: unknown; response?: { status?: number } };
  const status = e.status ?? e.response?.status;
  if ((status === 404 || status === 405 || status === 501) && isRouteLevelProblem(e.body)) return true;
  return status === 404 && (e.body === undefined || e.body === null || typeof e.body === 'string');
}

/**
 * For an adapter: a missing route becomes the gate shape with the adapter's own
 * words; a 200 carrying the shape is passed through; anything else is rethrown.
 */
export function gateFrom404(err: unknown, fallback: Omit<Availability, 'available'>): Availability {
  const carried = parseAvailability((err as { body?: unknown } | null)?.body);
  if (carried) return carried;
  if (isRouteMissing(err)) return { available: false, reason: fallback.reason ?? null, needs: fallback.needs ?? [] };
  throw err;
}

const memo = new Map<string, Promise<Availability>>();
const STORE = 'kit.availability.';

function readStored(key: string): Availability | null {
  try {
    const raw = sessionStorage.getItem(STORE + key);
    return raw ? parseAvailability(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/**
 * Probe a feature once per session. A "not available" answer is cached in
 * memory and in `sessionStorage`, so neither a remount nor a reload polls it
 * again; an available answer is cached in memory only (it may still turn off).
 * A failed probe (not a gate) is not cached, so the next mount may retry.
 */
export function probeOnce(key: string, probe: () => Promise<Availability>): Promise<Availability> {
  const hit = memo.get(key);
  if (hit) return hit;
  const stored = readStored(key);
  if (stored) {
    const p = Promise.resolve(stored);
    memo.set(key, p);
    return p;
  }
  const p = probe().then((a) => {
    if (!a.available) {
      try { sessionStorage.setItem(STORE + key, JSON.stringify(a)); } catch { /* private window: memory only */ }
    }
    return a;
  }, (err) => {
    memo.delete(key);
    throw err;
  });
  memo.set(key, p);
  return p;
}

/** The test reset (`__resetProbesForTests` from `@iluisa/strata/kit/testing`). */
function resetProbes({ memoryOnly = false }: { memoryOnly?: boolean } = {}): void {
  memo.clear();
  if (memoryOnly) return;
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(STORE)) sessionStorage.removeItem(k);
    }
  } catch { /* no storage */ }
}
registerTestReset('probes', resetProbes);

