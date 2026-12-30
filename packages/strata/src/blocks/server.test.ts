import { generateKeyPairSync, sign, type JsonWebKey, type KeyObject } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RENDER_PATH, seedId } from './contract';
import { bodyHash, renderConfigFromEnv, renderHandler, verifyRenderToken, type RenderConfig } from './server';
import { createRegistry, defineBlock, definePage, region, text, block } from './define';

const Title = defineBlock({ type: 'a.title', label: 'Title', props: { t: text({ default: 'Hi' }) }, render: () => null });
const page = definePage({ route: '/', template: 'home', regions: { main: region({ max: 2 }) }, seed: { main: [block(Title)] } });
const registry = createRegistry({ blocks: [Title], pages: [page] });

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = (k: KeyObject, kid: string): JsonWebKey => ({ ...k.export({ format: 'jwk' }), kid, use: 'sig' });
const keys = { keys: [jwk(rsa.publicKey, 'r1'), jwk(ec.publicKey, 'e1')] };
const cfg: RenderConfig = { issuer: 'https://issuer.test', audience: 'site-render:env-1', jwks: keys };

function token(body: string, over: Record<string, unknown> = {}, opts: { alg?: 'RS256' | 'ES256'; kid?: string } = {}) {
  const alg = opts.alg ?? 'RS256';
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg, kid: opts.kid ?? (alg === 'RS256' ? 'r1' : 'e1'), typ: 'JWT' });
  const claims = b64({ iss: cfg.issuer, aud: cfg.audience, iat: now, exp: now + 30, bsh: bodyHash(body), ...over });
  const data = Buffer.from(`${head}.${claims}`);
  const sig = alg === 'RS256' ? sign('sha256', data, rsa.privateKey) : sign('sha256', data, { key: ec.privateKey, dsaEncoding: 'ieee-p1363' });
  return `${head}.${claims}.${sig.toString('base64url')}`;
}

const body = (over: Record<string, unknown> = {}) => JSON.stringify({
  v: 1, route: '/', mode: 'live', parts: {},
  page: { v: 1, id: seedId('p'), route: '/', template: 'home', regions: { main: [{ id: seedId('b'), type: 'a.title', props: { t: 'Stored' } }] } },
  ...over,
});

describe('verifyRenderToken', () => {
  it('accepts RS256 and ES256 for this body', async () => {
    const b = body();
    await expect(verifyRenderToken(token(b), b, cfg)).resolves.toMatchObject({ iss: cfg.issuer });
    await expect(verifyRenderToken(token(b, {}, { alg: 'ES256' }), b, cfg)).resolves.toBeTruthy();
  });
  it('refuses a wrong body, audience, issuer, lifetime, expiry and algorithm', async () => {
    const b = body();
    const now = Math.floor(Date.now() / 1000);
    await expect(verifyRenderToken(token(b), `${b} `, cfg)).rejects.toThrow(/another body/);
    await expect(verifyRenderToken(token(b, { aud: 'site-render:env-2' }), b, cfg)).rejects.toThrow(/audience/);
    await expect(verifyRenderToken(token(b, { iss: 'https://gateway' }), b, cfg)).rejects.toThrow(/issuer/);
    await expect(verifyRenderToken(token(b, { exp: now + 600 }), b, cfg)).rejects.toThrow(/60 s/);
    await expect(verifyRenderToken(token(b, { iat: now - 100, exp: now - 50 }), b, cfg)).rejects.toThrow(/expired/);
    await expect(verifyRenderToken(token(b, {}, { alg: 'ES256', kid: 'r1' }), b, cfg)).rejects.toThrow(/Key type/);
    const none = `${b64({ alg: 'none', kid: 'r1' })}.${b64({})}.`;
    await expect(verifyRenderToken(none, b, cfg)).rejects.toThrow(/not accepted/);
    const hs = `${b64({ alg: 'HS256', kid: 'r1' })}.${b64({})}.x`;
    await expect(verifyRenderToken(hs, b, cfg)).rejects.toThrow(/not accepted/);
    const t = token(b).split('.');
    await expect(verifyRenderToken(`${t[0]}.${b64({ iss: cfg.issuer })}.${t[2]}`, b, cfg)).rejects.toThrow(/signature/);
  });
  it('reads a key set by URL with one refetch for an unknown kid', async () => {
    let calls = 0;
    const fetchImpl = (async () => { calls++; return new Response(JSON.stringify(keys)); }) as typeof fetch;
    const { keySource } = await import('./server');
    let t = 0;
    const src = keySource({ ...cfg, jwks: undefined, jwksUrl: 'https://issuer.test/jwks' }, fetchImpl, () => t);
    expect(await src('r1')).toBeTruthy();
    expect(await src('r1')).toBeTruthy();
    expect(calls).toBe(1);
    t = 31_000;
    expect(await src('nope')).toBeUndefined();
    expect(calls).toBe(2);
    expect(await src('nope')).toBeUndefined();
    expect(calls).toBe(2);
  });
});

describe('renderConfigFromEnv', () => {
  it('is null unless issuer, audience and a key set are all there', () => {
    expect(renderConfigFromEnv({})).toBeNull();
    expect(renderConfigFromEnv({ ILUISA_RENDER_ISSUER: 'i', ILUISA_RENDER_AUDIENCE: 'a' })).toBeNull();
    expect(renderConfigFromEnv({ ILUISA_RENDER_ISSUER: 'i', ILUISA_RENDER_AUDIENCE: 'a', ILUISA_RENDER_JWKS: 'nope' })).toBeNull();
    expect(renderConfigFromEnv({ ILUISA_RENDER_ISSUER: 'i', ILUISA_RENDER_AUDIENCE: 'a', ILUISA_RENDER_JWKS_URL: 'https://x' })).toMatchObject({ jwksUrl: 'https://x' });
    expect(renderConfigFromEnv({ ILUISA_RENDER_ISSUER: 'i', ILUISA_RENDER_AUDIENCE: 'a', ILUISA_RENDER_JWKS: JSON.stringify(keys), ILUISA_RENDER_JWKS_URL: 'https://x' })?.jwks).toBeTruthy();
  });
});

describe('renderHandler', () => {
  let server: Server;
  let base = '';
  let slow = false;
  beforeAll(async () => {
    const handle = renderHandler({
      manifest: registry.manifest, config: cfg, timeoutMs: 200,
      render: async (req) => {
        if (slow) await new Promise((r) => setTimeout(r, 400));
        return `<!doctype html><title>${req.route}</title>${JSON.stringify(req.page.regions.main[0].props)}`;
      },
    });
    server = createServer(async (req, res) => { if (!(await handle(req, res))) { res.writeHead(418); res.end(); } });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  const post = (b: string, t?: string) => fetch(`${base}${RENDER_PATH}`, { method: 'POST', body: b, headers: t ? { 'x-iluisa-render': t, 'content-type': 'application/json' } : {} });

  it('renders a valid request', async () => {
    const b = body();
    const res = await post(b, token(b));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('x-iluisa-render-sha')).toBe(registry.manifest.sha);
    expect(await res.text()).toContain('Stored');
  });
  it('answers the error codes', async () => {
    const b = body();
    expect((await post(b)).status).toBe(401);
    expect((await fetch(`${base}${RENDER_PATH}`)).status).toBe(405);
    expect((await fetch(`${base}/other`)).status).toBe(418);
    const nf = body({ route: '/nope', page: { v: 1, id: seedId('p'), route: '/nope', template: 'x', regions: {} } });
    const r404 = await post(nf, token(nf));
    expect(r404.status).toBe(404);
    expect((await r404.json()).error.code).toBe('unknown_route');
    const bad = body({ page: { v: 1, id: seedId('p'), route: '/', template: 'home', regions: { main: [1, 2, 3].map((i) => ({ id: seedId(`b${i}`), type: 'a.title', props: {} })) } } });
    const r422 = await post(bad, token(bad));
    expect(r422.status).toBe(422);
    expect((await r422.json()).error.details.problems[0].rule).toBe('too_many');
    const junk = '{"v":2}';
    expect((await post(junk, token(junk))).status).toBe(400);
    const big = 'x'.repeat(5 * 1024 * 1024 + 1);
    expect((await post(big, token('x'))).status).toBe(413);
    slow = true;
    const r504 = await post(b, token(b));
    slow = false;
    expect(r504.status).toBe(504);
  });
  it('is closed with no config', async () => {
    const handle = renderHandler({ manifest: registry.manifest, config: null, render: () => '' });
    const s = createServer((req, res) => { void handle(req, res); });
    await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
    const res = await fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}${RENDER_PATH}`, { method: 'POST', body: '{}' });
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe('render_not_configured');
    await new Promise<void>((r) => s.close(() => r()));
  });
});
