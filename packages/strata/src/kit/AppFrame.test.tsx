// @vitest-environment jsdom
/**
 * AppFrame: always sandboxed; `allow-same-origin` (with scripts) only for a
 * frame on another registrable domain; never top navigation or modals; no
 * bridge; a bad address is not framed. Each rule has a planted regression.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { APP_FRAME_SANDBOX, AppFrame, appFrameRefusal, appFrameSources, frameAllow, frameSandbox, frameableSrc, registrableDomain, type KitFrameConfig } from './AppFrame';
import { KIT_DEFAULTS, KitProvider, configureKit } from './KitProvider';
import { doc } from './AppFrame.docs';
import { axeCheck } from './testing';

const FRAMES: KitFrameConfig = { sandboxDomain: 'examplecontent.com', platformHosts: ['*.platform.test', '*.hosted.test'] };
beforeEach(() => { configureKit({ ...KIT_DEFAULTS, frames: FRAMES }); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); configureKit(KIT_DEFAULTS); });

const HOST = 'https://app.platform.test';
const SAME_SITE = 'https://a-42.platform.test/__iluisa/app/start?ticket=t1';
const CROSS_SITE = 'https://a-42.hosted.test/__iluisa/app/start?ticket=t1';

/** The security invariant, as one check over a rendered frame. */
function problems(frame: HTMLIFrameElement | null, host = HOST): string[] {
  if (!frame) return [];
  const out: string[] = [];
  if (!frame.hasAttribute('sandbox')) return ['no sandbox'];
  const tokens = new Set((frame.getAttribute('sandbox') ?? '').split(/\s+/).filter(Boolean));
  const src = frame.getAttribute('src') ?? '';
  const crossSite = (() => {
    try { return registrableDomain(new URL(src).hostname) !== registrableDomain(new URL(host).hostname); } catch { return false; }
  })();
  if (tokens.has('allow-same-origin') && tokens.has('allow-scripts') && !crossSite) out.push('allow-same-origin with scripts on a same-site frame');
  if (tokens.has('allow-popups-to-escape-sandbox') && !crossSite) out.push('escaping popups on a same-site frame');
  for (const t of tokens) if (t.startsWith('allow-top-navigation')) out.push(t);
  if (tokens.has('allow-modals')) out.push('allow-modals');
  if (tokens.has('allow-storage-access-by-user-activation')) out.push('storage access');
  if (!/^https:\/\//.test(src)) out.push('not https');
  if (frame.getAttribute('referrerpolicy') !== 'no-referrer') out.push('sends a referrer');
  if (!frame.getAttribute('title')) out.push('no title');
  return out;
}
const frame = () => document.querySelector('iframe');

describe('the sandbox rule', () => {
  it('withholds allow-same-origin from a same-site frame', () => {
    expect(frameSandbox(SAME_SITE, HOST)).toBe(APP_FRAME_SANDBOX);
    expect(frameSandbox('https://platform.test/x', HOST)).toBe(APP_FRAME_SANDBOX);
  });
  it('gives the full set to a frame on another registrable domain (§2.3)', () => {
    expect(frameSandbox(CROSS_SITE, HOST).split(' ').sort()).toEqual(
      ['allow-downloads', 'allow-forms', 'allow-popups', 'allow-popups-to-escape-sandbox', 'allow-same-origin', 'allow-scripts'],
    );
  });
  it('takes the strict set when it cannot tell', () => {
    for (const [src, host] of [
      [CROSS_SITE, ''], ['', HOST], [CROSS_SITE, 'not a url'],
      ['https://127.0.0.1/x', HOST], ['https://[::1]/x', HOST], ['https://localhost/x', HOST], ['https://intranet/x', HOST],
      [CROSS_SITE, 'https://10.0.0.1'], [CROSS_SITE, 'http://localhost:5173'], ['https://a.localhost/x', HOST],
    ]) expect(frameSandbox(src, host)).toBe(APP_FRAME_SANDBOX);
  });
  it('never grants top navigation or modals, on either side', () => {
    const all = `${frameSandbox(SAME_SITE, HOST)} ${frameSandbox(CROSS_SITE, HOST)}`;
    expect(all).not.toMatch(/allow-top-navigation|allow-modals|allow-storage-access|allow-presentation|allow-pointer-lock/);
  });
});

describe('what may be framed', () => {
  it('only a whole https address with a named host and no credentials', () => {
    expect(frameableSrc(SAME_SITE)).not.toBeNull();
    for (const bad of [
      'http://a.example.com/', 'javascript:alert(1)', 'data:text/html,<script>x</script>', 'blob:https://a/1', '//a.example.com/',
      '/app/start', 'https://user:pw@a.example.com/', 'https://user@a.example.com/', ' https://a.example.com/', 'https:a.example.com',
      'https:\\\\a.example.com', 'https://a.example.com/\n', '', undefined, null,
    ]) expect(frameableSrc(bad as string)).toBeNull();
  });
  it('does not frame a refused address, and says so', () => {
    render(<AppFrame content="platform" src="javascript:alert(1)" title="Notes" hostOrigin={HOST} />);
    expect(frame()).toBeNull();
    expect(screen.getByRole('status').textContent).toBe("This app can't be shown here.");
  });
});

const INSTALL = `https://i-${'a1'.repeat(16)}.examplecontent.com/b/d1/index.html`;
const CONTENT = `https://r-${'a2'.repeat(26)}.examplecontent.com/view.html`;

describe('third-party content: the frames-only domain', () => {
  it('frames an install or a content host on the frames-only domain, with its own origin', () => {
    render(<AppFrame src={INSTALL} title="Acme Tracker" hostOrigin={HOST} />);
    const f = frame()!;
    expect(f.getAttribute('src')).toBe(INSTALL);
    expect(f.getAttribute('sandbox')).toContain('allow-same-origin');
    expect(problems(f)).toEqual([]);
    expect(appFrameRefusal(CONTENT, 'third-party', FRAMES, HOST)).toBeNull();
  });
  it('fails closed with no frames-only domain: no frame, and a clear disabled state', () => {
    configureKit({ ...KIT_DEFAULTS, frames: { platformHosts: FRAMES.platformHosts } });
    render(<AppFrame src={INSTALL} title="Acme Tracker" hostOrigin={HOST} />);
    expect(frame()).toBeNull();
    const msg = screen.getByRole('status');
    expect(msg.textContent).toContain("Acme Tracker can't be shown here");
    expect(msg.textContent).toContain('no frames-only domain is set up');
    expect(msg.closest('[data-state]')!.getAttribute('data-state')).toBe('disabled');
  });
  it('with no config at all, frames nothing of either kind', () => {
    configureKit(KIT_DEFAULTS);
    render(<><AppFrame src={INSTALL} title="A" hostOrigin={HOST} /><AppFrame content="platform" src={SAME_SITE} title="B" hostOrigin={HOST} /></>);
    expect(frame()).toBeNull();
    expect(screen.getAllByRole('status')).toHaveLength(2);
  });
  it('a provider wins over configureKit', () => {
    configureKit(KIT_DEFAULTS);
    render(<KitProvider value={{ ...KIT_DEFAULTS, frames: FRAMES }}><AppFrame src={INSTALL} title="A" hostOrigin={HOST} /></KitProvider>);
    expect(frame()).not.toBeNull();
  });
  it('refuses third-party content anywhere but an install or content label one level under the domain', () => {
    for (const bad of [
      SAME_SITE, CROSS_SITE,
      'https://examplecontent.com/x', `https://a.i-${'a1'.repeat(16)}.examplecontent.com/`, 'https://i-xyz.examplecontent.com/',
      `https://i-${'A1'.repeat(16)}x.examplecontent.com/`, `https://i-${'a1'.repeat(16)}.examplecontent.com:8443/`,
      `https://i-${'a1'.repeat(16)}.examplecontent.com.evil.example/`, `https://i-${'a1'.repeat(16)}.notexamplecontent.com/`,
      `http://i-${'a1'.repeat(16)}.examplecontent.com/`, `https://login-${'a1'.repeat(16)}.examplecontent.com/`,
    ]) expect(appFrameRefusal(bad, 'third-party', FRAMES, HOST)).toBe('refused');
  });
  it('turns third-party content off when the frames-only domain is same-site with the page or a platform host', () => {
    expect(appFrameRefusal('https://i-' + 'a1'.repeat(16) + '.platform.test/', 'third-party', { sandboxDomain: 'platform.test' }, HOST)).toBe('disabled');
    expect(appFrameRefusal(INSTALL, 'third-party', { sandboxDomain: 'examplecontent.com', platformHosts: ['*.examplecontent.com'] }, HOST)).toBe('disabled');
    for (const d of ['https://examplecontent.com', '*.examplecontent.com', 'localhost', '10.0.0.1', 'intranet', 'ExampleContent.com', ''])
      expect(appFrameRefusal(INSTALL, 'third-party', { sandboxDomain: d }, HOST)).toBe('disabled');
    expect(appFrameRefusal(INSTALL, 'third-party', FRAMES, 'http://localhost:5173')).toBe('disabled');
  });
  it('third-party frames hold only clipboard-write and fullscreen', () => {
    render(<AppFrame src={INSTALL} title="Acme" hostOrigin={HOST} allow={['camera', 'microphone', 'geolocation', 'clipboard-write', 'fullscreen']} />);
    expect(frame()!.getAttribute('allow')).toBe('clipboard-write; fullscreen');
    expect(frameAllow(['camera'], 'platform')).toBe('camera');
  });
  it('platform content only from the configured hosts, one label deep', () => {
    expect(appFrameRefusal(SAME_SITE, 'platform', FRAMES, HOST)).toBeNull();
    expect(appFrameRefusal('https://a.b.platform.test/', 'platform', FRAMES, HOST)).toBe('refused');
    expect(appFrameRefusal('https://platform.test.evil.example/', 'platform', FRAMES, HOST)).toBe('refused');
    expect(appFrameRefusal(INSTALL, 'platform', FRAMES, HOST)).toBe('refused');
    expect(appFrameRefusal('https://a-1.platform.test:444/', 'platform', FRAMES, HOST)).toBe('refused');
    expect(appFrameRefusal(SAME_SITE, 'platform', { sandboxDomain: 'examplecontent.com' }, HOST)).toBe('disabled');
  });
});

describe('the CSP frame-src contract', () => {
  /** A CSP host-source match, as a browser does it (`*.` matches any depth). */
  const cspAllows = (sources: string[], src: string) => {
    const u = new URL(src);
    return sources.some((s) => {
      const m = /^https:\/\/(\*\.)?(.+)$/.exec(s);
      if (!m || u.protocol !== 'https:' || u.port) return false;
      return m[1] ? u.hostname.endsWith(`.${m[2]}`) : u.hostname === m[2];
    });
  };
  it('names the frames-only domain and each platform host', () => {
    expect(appFrameSources(FRAMES)).toEqual(['https://*.examplecontent.com', 'https://*.platform.test', 'https://*.hosted.test']);
    expect(appFrameSources(undefined)).toEqual([]);
    expect(appFrameSources({ sandboxDomain: 'https://x.example' })).toEqual([]);
  });
  it('every address AppFrame frames is allowed by those sources', () => {
    const sources = appFrameSources(FRAMES);
    const candidates = [INSTALL, CONTENT, SAME_SITE, CROSS_SITE, 'https://a.b.platform.test/', 'https://examplecontent.com/', 'https://x.example.org/'];
    for (const content of ['third-party', 'platform'] as const)
      for (const c of candidates) if (appFrameRefusal(c, content, FRAMES, HOST) === null) expect(cspAllows(sources, c)).toBe(true);
  });
});

describe('the error state', () => {
  it('says the app is not responding after the timeout, and Reload tries again', () => {
    vi.useFakeTimers();
    render(<AppFrame content="platform" src={SAME_SITE} title="Preview" hostOrigin={HOST} loadTimeoutMs={5000} />);
    const first = frame()!;
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.getByRole('alert').textContent).toContain("Preview isn't responding");
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(frame()).not.toBe(first);
    fireEvent.load(frame()!);
    act(() => { vi.advanceTimersByTime(10000); });
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('a loaded frame never shows the error', () => {
    vi.useFakeTimers();
    render(<AppFrame content="platform" src={SAME_SITE} title="Preview" hostOrigin={HOST} loadTimeoutMs={2000} />);
    fireEvent.load(frame()!);
    act(() => { vi.advanceTimersByTime(5000); });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('AppFrame', () => {
  it('draws a sandboxed, named, lazy frame with no referrer and no permissions', () => {
    render(<AppFrame content="platform" src={SAME_SITE} title="Release notes" hostOrigin={HOST} />);
    const f = frame()!;
    expect(f.getAttribute('src')).toBe(SAME_SITE);
    expect(f.getAttribute('title')).toBe('Release notes');
    expect(f.getAttribute('sandbox')).toBe(APP_FRAME_SANDBOX);
    expect(f.getAttribute('loading')).toBe('lazy');
    expect(f.getAttribute('allow')).toBe('');
    expect(problems(f)).toEqual([]);
  });
  it('a cross-site frame passes the invariant too', () => {
    render(<AppFrame content="platform" src={CROSS_SITE} title="Status board" hostOrigin={HOST} />);
    expect(frame()!.getAttribute('sandbox')).toContain('allow-same-origin');
    expect(problems(frame())).toEqual([]);
  });
  it('grants only approved permissions from the short list', () => {
    expect(frameAllow(['clipboard-write', 'fullscreen', 'clipboard-write'])).toBe('clipboard-write; fullscreen');
    expect(frameAllow(['payment', 'usb', "camera *; geolocation 'src'"] as never)).toBe('');
    expect(frameAllow(undefined)).toBe('');
  });
  it('says "Starting {title}" after a second, and stops when loaded', () => {
    vi.useFakeTimers();
    const onLoad = vi.fn();
    render(<AppFrame content="platform" src={SAME_SITE} title="Release notes" hostOrigin={HOST} onLoad={onLoad} />);
    expect(screen.queryByText('Starting Release notes')).toBeNull();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByRole('status').textContent).toBe('Starting Release notes');
    fireEvent.load(frame()!);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.queryByText('Starting Release notes')).toBeNull();
    expect(onLoad).toHaveBeenCalledTimes(1);
  });
  it('inline placement is a box of the given height', () => {
    const { container } = render(<AppFrame content="platform" src={SAME_SITE} title="Board" placement="inline" height={300} hostOrigin={HOST} />);
    expect((container.firstChild as HTMLElement).style.height).toBe('300px');
  });
  it('adds no message listener and posts nothing (no bridge)', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const post = vi.spyOn(window, 'postMessage');
    render(<AppFrame content="platform" src={SAME_SITE} title="Notes" hostOrigin={HOST} />);
    fireEvent.load(frame()!);
    expect(add.mock.calls.filter(([type]) => type === 'message')).toEqual([]);
    expect(post).not.toHaveBeenCalled();
  });
  it('never logs the address (it carries a ticket)', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    render(<AppFrame content="platform" src={SAME_SITE} title="Notes" hostOrigin={HOST} />);
    render(<AppFrame content="platform" src="https://user:pw@a.example.com/?ticket=t2" title="Notes" hostOrigin={HOST} />);
    expect(spies.flatMap((s) => s.mock.calls).flat().join(' ')).not.toMatch(/ticket/);
  });
  it('passes axe, loading, loaded and refused', async () => {
    const { container } = render(
      <main>
        <AppFrame content="platform" src={SAME_SITE} title="Release notes" placement="inline" hostOrigin={HOST} />
        <AppFrame content="platform" src="http://a.example.com/" title="Old app" placement="inline" hostOrigin={HOST} />
        <AppFrame src={INSTALL} title="Acme" placement="inline" hostOrigin="http://localhost:5173" />
      </main>,
    );
    // jsdom has no frame window for axe to post into: the frame element's own rules (frame-title) still run.
    const check = async () => (await axeCheck(container, { iframes: false })).map((f) => f.rule);
    expect(await check()).toEqual([]);
    fireEvent.load(frame()!);
    expect(await check()).toEqual([]);
    frame()!.removeAttribute('title');
    expect(await check()).toContain('frame-title');
  });
  it('the source has no sandbox prop, and draws exactly one iframe', () => {
    const src = readFileSync(join(__dirname, 'AppFrame.tsx'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(src.match(/<iframe\b/g)).toHaveLength(1);
    expect(src).not.toMatch(/sandbox\??:\s/);
    expect(src).not.toMatch(/addEventListener\(\s*['"]message/);
  });
});

describe('planted regressions', () => {
  const plant = (mutate: (f: HTMLIFrameElement) => void, src = SAME_SITE) => {
    render(<AppFrame content="platform" src={src} title="Notes" hostOrigin={HOST} />);
    const f = frame()!;
    expect(problems(f)).toEqual([]);
    mutate(f);
    const found = problems(f);
    cleanup();
    return found;
  };
  it('allow-same-origin on a same-site frame is caught', () => {
    expect(plant((f) => f.setAttribute('sandbox', `${APP_FRAME_SANDBOX} allow-same-origin`))).toContain('allow-same-origin with scripts on a same-site frame');
  });
  it('a frame with no sandbox is caught', () => {
    expect(plant((f) => f.removeAttribute('sandbox'))).toEqual(['no sandbox']);
  });
  it('top navigation is caught, even cross-site', () => {
    expect(plant((f) => f.setAttribute('sandbox', `${f.getAttribute('sandbox')} allow-top-navigation-by-user-activation`), CROSS_SITE)).toContain('allow-top-navigation-by-user-activation');
  });
  it('allow-modals is caught', () => {
    expect(plant((f) => f.setAttribute('sandbox', `${APP_FRAME_SANDBOX} allow-modals`))).toEqual(['allow-modals']);
  });
  it('a referrer and a missing name are caught', () => {
    expect(plant((f) => { f.removeAttribute('referrerpolicy'); f.removeAttribute('title'); })).toEqual(['sends a referrer', 'no title']);
  });
  it('a rule that compares whole hosts instead of registrable domains is caught', () => {
    const naive = (src: string, host: string) => (new URL(src).host === new URL(host).host ? APP_FRAME_SANDBOX : `${APP_FRAME_SANDBOX} allow-same-origin`);
    expect(naive(SAME_SITE, HOST)).toContain('allow-same-origin');
    expect(frameSandbox(SAME_SITE, HOST)).not.toContain('allow-same-origin');
  });
});

describe('AppFrame docs', () => {
  it('covers the export', () => { expect(doc.components).toEqual(['AppFrame']); });
});
