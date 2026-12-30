/**
 * The site's internal render endpoint, `POST /.iluisa/render`, called with a
 * short-lived `site-render` token from the platform's identity service. The
 * gateway calls it on publish and on a cache miss; it is never reachable from
 * outside (the gateway 404s the path on public requests).
 *
 *   import { renderHandler } from '@iluisa/strata/blocks/server';
 *   const render = renderHandler({ manifest: registry.manifest, render: (req) => renderDocument(req) });
 *   http.createServer(async (req, res) => { if (await render(req, res)) return; serveStatic(req, res); });
 *
 * A server runtime with Web Crypto and `fetch` (Node 20 or later); no React. Strata owns the token check,
 * the body bounds, validation and the error shapes; the site owns the
 * document.
 */
import { sha256Bytes } from './sha256';
import {
  BLOCKING_RULES, BOUNDS, RENDER_PATH, validateTree,
  type BlocksManifest, type PageTree, type PartTree, type Problem, type RenderRequest,
} from './contract';

export interface RenderConfig {
  issuer: string;
  audience: string;
  /** The inline key set (`ILUISA_RENDER_JWKS`). Wins over `jwksUrl`. */
  jwks?: { keys: JsonWebKey[] };
  /** The issuer's published key set (`ILUISA_RENDER_JWKS_URL`). */
  jwksUrl?: string;
}

/** The config from the environment the platform sets, or null when any part is missing (fail closed). */
export function renderConfigFromEnv(env: Record<string, string | undefined> = process.env): RenderConfig | null {
  const issuer = env.ILUISA_RENDER_ISSUER?.trim();
  const audience = env.ILUISA_RENDER_AUDIENCE?.trim();
  if (!issuer || !audience) return null;
  let jwks: RenderConfig['jwks'];
  if (env.ILUISA_RENDER_JWKS?.trim()) {
    try {
      const parsed = JSON.parse(env.ILUISA_RENDER_JWKS) as { keys?: unknown };
      if (Array.isArray(parsed?.keys)) jwks = { keys: parsed.keys as JsonWebKey[] };
    } catch { /* invalid inline set: treated as missing */ }
    if (!jwks) return null;
  }
  const jwksUrl = env.ILUISA_RENDER_JWKS_URL?.trim() || undefined;
  if (!jwks && !jwksUrl) return null;
  return { issuer, audience, ...(jwks ? { jwks } : {}), ...(jwksUrl ? { jwksUrl } : {}) };
}

export class RenderTokenError extends Error {
  constructor(message: string, readonly unavailable = false) { super(message); }
}

const b64url = (buf: Uint8Array) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (s: string) => Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const bytes = (body: Uint8Array | string) => (typeof body === 'string' ? new TextEncoder().encode(body) : body);

/** base64url(sha256(body)): the `bsh` claim. */
export function bodyHash(body: Uint8Array | string): string {
  return b64url(sha256Bytes(bytes(body)));
}

/** A key-set source with the URL cache rules (10 min; one refetch per 30 s on an unknown `kid`). */
export function keySource(cfg: RenderConfig, fetchImpl: typeof fetch = fetch, now: () => number = Date.now) {
  let cached: { keys: JsonWebKey[]; at: number } | null = cfg.jwks ? { keys: cfg.jwks.keys, at: Infinity } : null;
  let lastFetch = -Infinity;
  const load = async () => {
    lastFetch = now();
    const res = await fetchImpl(cfg.jwksUrl!, { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`key set ${res.status}`);
    const data = (await res.json()) as { keys?: JsonWebKey[] };
    if (!Array.isArray(data?.keys)) throw new Error('key set has no keys');
    cached = { keys: data.keys, at: now() };
  };
  return async (kid: string): Promise<JsonWebKey | undefined> => {
    if (cfg.jwks) return cfg.jwks.keys.find((k) => (k as { kid?: string }).kid === kid);
    const stale = !cached || now() - cached.at > 10 * 60_000;
    try {
      if (stale) await load();
      let key = cached!.keys.find((k) => (k as { kid?: string }).kid === kid);
      if (!key && now() - lastFetch >= 30_000) { await load(); key = cached!.keys.find((k) => (k as { kid?: string }).kid === kid); }
      return key;
    } catch (e) {
      if (!cached) throw new RenderTokenError(`Couldn't read the key set: ${(e as Error).message}`, true);
      return cached.keys.find((k) => (k as { kid?: string }).kid === kid);
    }
  };
}

async function keyFor(jwk: JsonWebKey, alg: string): Promise<CryptoKey> {
  const kty = jwk.kty;
  if (alg === 'RS256' && kty !== 'RSA') throw new RenderTokenError('Key type does not match RS256');
  if (alg === 'ES256' && !(kty === 'EC' && jwk.crv === 'P-256')) throw new RenderTokenError('Key type does not match ES256');
  if ((jwk as { alg?: string }).alg && (jwk as { alg?: string }).alg !== alg) throw new RenderTokenError('Key is for another algorithm');
  if ((jwk as { use?: string }).use && (jwk as { use?: string }).use !== 'sig') throw new RenderTokenError('Key is not a signing key');
  const pub: JsonWebKey = alg === 'RS256' ? { kty: 'RSA', n: jwk.n, e: jwk.e } : { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y };
  const algo = alg === 'RS256' ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } : { name: 'ECDSA', namedCurve: 'P-256' };
  try {
    return await globalThis.crypto.subtle.importKey('jwk', pub, algo, false, ['verify']);
  } catch {
    throw new RenderTokenError('Key is not usable');
  }
}

/**
 * Verifies a render token for this body. Throws `RenderTokenError` with the
 * reason; returns the claims.
 */
export async function verifyRenderToken(
  token: string | undefined, body: Uint8Array | string, cfg: RenderConfig,
  options: { keys?: (kid: string) => Promise<JsonWebKey | undefined>; now?: () => number } = {},
): Promise<Record<string, unknown>> {
  if (!token) throw new RenderTokenError('No render token');
  const parts = token.split('.');
  if (parts.length !== 3) throw new RenderTokenError('Malformed token');
  let header: { alg?: string; kid?: string };
  let claims: Record<string, unknown>;
  try {
    header = JSON.parse(fromB64url(parts[0]).toString('utf8'));
    claims = JSON.parse(fromB64url(parts[1]).toString('utf8'));
  } catch {
    throw new RenderTokenError('Malformed token');
  }
  const alg = header.alg;
  if (alg !== 'RS256' && alg !== 'ES256') throw new RenderTokenError(`Algorithm ${String(alg)} is not accepted`);
  if (typeof header.kid !== 'string' || !header.kid) throw new RenderTokenError('Token has no key id');
  const jwk = await (options.keys ?? keySource(cfg))(header.kid);
  if (!jwk) throw new RenderTokenError('Unknown key id');
  const key = await keyFor(jwk, alg);
  const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const sig = fromB64url(parts[2]);
  // ES256 signatures are r||s, as Web Crypto reads them.
  const ok = await globalThis.crypto.subtle.verify(alg === 'RS256' ? { name: 'RSASSA-PKCS1-v1_5' } : { name: 'ECDSA', hash: 'SHA-256' }, key, sig, data);
  if (!ok) throw new RenderTokenError('Bad signature');

  const now = Math.floor((options.now ?? Date.now)() / 1000);
  const SKEW = 5;
  if (claims.iss !== cfg.issuer) throw new RenderTokenError('Wrong issuer');
  const aud = claims.aud;
  if (!(aud === cfg.audience || (Array.isArray(aud) && aud.includes(cfg.audience)))) throw new RenderTokenError('Wrong audience');
  const { exp, iat } = claims;
  if (typeof exp !== 'number' || typeof iat !== 'number') throw new RenderTokenError('Token has no exp or iat');
  if (now > exp + SKEW) throw new RenderTokenError('Token expired');
  if (iat > now + SKEW) throw new RenderTokenError('Token issued in the future');
  if (exp - iat > 60) throw new RenderTokenError('Token lives longer than 60 s');
  if (claims.bsh !== bodyHash(body)) throw new RenderTokenError('Token is for another body');
  return claims;
}

// ---------------------------------------------------------------- handler --

export interface RenderHandlerOptions {
  /** The site's `blocks.json` (its registry's manifest): routes and validation. */
  manifest: BlocksManifest;
  /** The full document for a request. */
  render: (req: RenderRequest) => string | Promise<string>;
  /** Default: from the environment (`renderConfigFromEnv`). Null answers 503. */
  config?: RenderConfig | null;
  /** Tests: the key lookup and the clock. */
  keys?: (kid: string) => Promise<JsonWebKey | undefined>;
  now?: () => number;
  timeoutMs?: number;
}

type Next = (err?: unknown) => void;

/** The parts of Node's `IncomingMessage` the handler reads. */
export interface RenderIncoming extends AsyncIterable<Uint8Array | string> {
  url?: string;
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}
/** The parts of Node's `ServerResponse` the handler writes. */
export interface RenderOutgoing {
  headersSent: boolean;
  setHeader(name: string, value: string): unknown;
  writeHead(status: number, headers?: Record<string, string>): unknown;
  end(body?: string): unknown;
}

function send(res: RenderOutgoing, status: number, code: string, message: string, details?: unknown) {
  if (res.headersSent) { res.end(); return; }
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ error: { code, message, ...(details ? { details } : {}) } }));
}

async function readBody(req: RenderIncoming, limit: number): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const b = typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength);
    size += b.length;
    if (size > limit) return null;
    chunks.push(b);
  }
  return Buffer.concat(chunks);
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Checks a request body's shape; returns the request or why not. */
export function parseRenderRequest(data: unknown): RenderRequest | string {
  if (!isObj(data) || data.v !== 1) return 'Expected {v: 1, …}';
  if (typeof data.route !== 'string' || !data.route.startsWith('/')) return 'route must be a path';
  if (data.mode !== 'live' && data.mode !== 'edit') return 'mode must be live or edit';
  const page = data.page;
  if (!isObj(page) || page.v !== 1 || typeof page.id !== 'string' || page.route !== data.route || !isObj(page.regions)) return 'page must be the route\'s page tree';
  if (!isObj(data.parts)) return 'parts must be an object';
  for (const [k, p] of Object.entries(data.parts)) {
    if (!isObj(p) || p.v !== 1 || p.key !== k || !isObj(p.regions)) return `parts.${k} must be a part tree`;
  }
  return {
    v: 1, route: data.route, mode: data.mode, page: page as unknown as PageTree, parts: data.parts as Record<string, PartTree>,
    ...(isObj(data.variant) ? { variant: data.variant as RenderRequest['variant'] } : {}),
  };
}

/**
 * The handler. Answers `POST /.iluisa/render` and returns true; any other
 * path calls `next` (when given) and returns false.
 */
export function renderHandler(options: RenderHandlerOptions) {
  const config = options.config === undefined ? renderConfigFromEnv() : options.config;
  const keys = options.keys ?? (config ? keySource(config) : undefined);
  const timeout = options.timeoutMs ?? BOUNDS.renderMs;

  return async function handle(req: RenderIncoming, res: RenderOutgoing, next?: Next): Promise<boolean> {
    const path = (req.url ?? '').split('?')[0];
    if (path !== RENDER_PATH) { next?.(); return false; }
    if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); send(res, 405, 'method_not_allowed', 'Use POST'); return true; }
    if (!config || !keys) { send(res, 503, 'render_not_configured', 'The render endpoint has no issuer, audience or key set'); return true; }
    const body = await readBody(req, BOUNDS.renderBody);
    if (!body) { send(res, 413, 'too_large', `The body takes ${BOUNDS.renderBody} bytes at most`); return true; }
    try {
      const header = req.headers['x-iluisa-render'];
      await verifyRenderToken(Array.isArray(header) ? header[0] : header, body, config, { keys, now: options.now });
    } catch (e) {
      if (e instanceof RenderTokenError && e.unavailable) { send(res, 503, 'render_not_configured', e.message); return true; }
      send(res, 401, 'render_token', e instanceof Error ? e.message : 'Bad token');
      return true;
    }
    let data: unknown;
    try { data = JSON.parse(body.toString('utf8')); } catch { send(res, 400, 'bad_request', 'The body is not JSON'); return true; }
    const parsed = parseRenderRequest(data);
    if (typeof parsed === 'string') { send(res, 400, 'bad_request', parsed); return true; }
    const page = options.manifest.pages.find((p) => p.route === parsed.route);
    if (!page) { send(res, 404, 'unknown_route', `${parsed.route} is not a block page in this build`); return true; }

    const problems: Problem[] = [];
    const blocking = (p: Problem) => BLOCKING_RULES.includes(p.rule) && p.rule !== 'unknown_type';
    problems.push(...validateTree(parsed.page.regions, { kind: 'page', route: parsed.route }, options.manifest).problems.filter(blocking));
    for (const [key, part] of Object.entries(parsed.parts)) {
      if (!options.manifest.parts.some((p) => p.key === key)) { problems.push({ rule: 'unknown_region', path: `/parts/${key}`, message: `There is no part "${key}" in this build` }); continue; }
      problems.push(...validateTree(part.regions, { kind: 'part', key }, options.manifest).problems.filter(blocking).map((p) => ({ ...p, path: `/parts/${key}${p.path}` })));
    }
    if (problems.length) { send(res, 422, 'invalid_value', problems[0].message, { problems }); return true; }

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const html = await Promise.race([
        Promise.resolve().then(() => options.render(parsed)),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('__timeout')), timeout); }),
      ]);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Iluisa-Render-Sha': options.manifest.sha ?? '',
      });
      res.end(html);
    } catch (e) {
      if ((e as Error)?.message === '__timeout') send(res, 504, 'render_timeout', `The render took longer than ${timeout} ms`);
      else send(res, 500, 'render_failed', 'The page failed to render');
    } finally {
      if (timer) clearTimeout(timer);
    }
    return true;
  };
}
