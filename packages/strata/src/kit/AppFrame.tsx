/**
 * `AppFrame`: content that is not this app's, shown inside it, in a sandboxed frame.
 *
 *   <AppFrame src={panelUrl} title="Acme Tracker" />                       // third-party (default)
 *   <AppFrame src={ticketUrl} title="Preview" content="platform" />       // the product's own hosts
 *
 * The only way the kit draws an `<iframe>` (the T-51 rail), and the only way a
 * product frames anything it did not write. It is always sandboxed, and the
 * sandbox is never the caller's to write:
 *
 *  - `allow-scripts allow-forms allow-popups allow-downloads` always;
 *  - `allow-same-origin` and `allow-popups-to-escape-sandbox` **only** when the
 *    frame's registrable domain differs from this page's. A same-site frame with its own
 *    origin could send requests carrying this page's `SameSite=Lax` session;
 *    without `allow-same-origin` it runs in an opaque origin instead;
 *  - never `allow-top-navigation*`, never `allow-modals` (`alert`/`confirm` are no-ops).
 *
 * Where a frame may come from is configuration, not a prop (`KitConfig.frames`):
 *
 *  - `content="third-party"` (the default) frames only a host on the
 *    frames-only domain (`frames.sandboxDomain`), one label deep, named
 *    `i-<32 hex>` (one install) or `r-<52 base32>` (one piece of content). With
 *    no frames-only domain set, or one that is same-site with this page or
 *    with a platform host, nothing third-party is framed: the frame says so and
 *    fails closed. Third-party frames may hold only `clipboard-write` and
 *    `fullscreen`.
 *  - `content="platform"` frames only a host matched by `frames.platformHosts`
 *    (exact hosts or `*.domain`), the product's own preview and app hosts.
 *    Unset, nothing is framed.
 *  - `appFrameSources(frames)` is the page's CSP `frame-src` contract: every
 *    address AppFrame frames is matched by one of those sources.
 *
 * When the domains cannot be told apart safely (an IP address, `localhost`, a
 * one-label host) the frame is treated as same-site. A `src` that is not a
 * whole `https:` address, or carries a user name or password, is not framed at
 * all: the frame says "This app can't be shown here."
 *
 * `src` comes whole from the server (a ticket URL): it is never built here and
 * never logged. `allow` (Permissions Policy) is empty unless the app's owner
 * approved a permission from the short list below. `referrerPolicy="no-referrer"`,
 * `loading="lazy"`, and `title` names the frame for assistive tech.
 *
 * There is no bridge yet: the frame adds no `message` listener and posts nothing.
 * While it loads it runs on the kit clock: nothing for the first second, then
 * "Starting {title}"; with no load after `loadTimeoutMs` (30 s) it says
 * "{title} isn't responding" with Reload.
 *
 * The styles are plain CSS (`AppFrame.css`, classes `strata-app-frame*`).
 */
import { useEffect, useState } from 'react';
import { Button } from './Button';
import { useKit } from './KitProvider';
import { useHeldState } from './state';

/** What an app's owner may grant a frame (Permissions Policy features). */
export type AppFramePermission = 'clipboard-write' | 'fullscreen' | 'camera' | 'microphone' | 'geolocation';

const PERMISSIONS: ReadonlySet<AppFramePermission> = new Set(['clipboard-write', 'fullscreen', 'camera', 'microphone', 'geolocation']);
/** The most a third-party frame may hold (no camera, microphone or location). */
const THIRD_PARTY_PERMISSIONS: ReadonlySet<AppFramePermission> = new Set(['clipboard-write', 'fullscreen']);

/** Where frames may come from: `KitConfig.frames`. */
export interface KitFrameConfig {
  /**
   * The frames-only domain for third-party content (a registrable domain used
   * for nothing else, on the Public Suffix List), such as `examplecontent.com`.
   * Unset: third-party content is refused.
   */
  sandboxDomain?: string;
  /** The product's own frame hosts: exact hosts (`app.example.com`) or `*.example.com`. Unset: platform content is refused. */
  platformHosts?: readonly string[];
}

/** Whose content a frame shows. */
export type AppFrameContent = 'third-party' | 'platform';

export interface AppFrameProps {
  /** The app's address, whole from the server (`https:` only). */
  src: string;
  /** The app's name: the frame's accessible name and the "Starting" line. */
  title: string;
  /** `third-party` (default): only the frames-only domain. `platform`: only `frames.platformHosts`. */
  content?: AppFrameContent;
  /** `fill` (default) takes the whole pane; `inline` is a box of `height`. */
  placement?: 'fill' | 'inline';
  /** Height in px for `inline`. Default 480. */
  height?: number;
  /** Permissions the app's owner approved. Anything off the short list is dropped; third-party content keeps only `clipboard-write` and `fullscreen`. */
  allow?: readonly AppFramePermission[];
  /** This page's origin, for the same-site test. Default `window.location.origin`. */
  hostOrigin?: string;
  /** How long to wait for the page to load before saying it isn't responding, in ms. Default 30000. */
  loadTimeoutMs?: number;
  /** Called when the app's page has loaded. */
  onLoad?: () => void;
}

/** Granted to every frame. */
export const APP_FRAME_SANDBOX = 'allow-scripts allow-forms allow-popups allow-downloads';
/** Added only for a frame on another registrable domain. */
export const APP_FRAME_CROSS_SITE = 'allow-same-origin allow-popups-to-escape-sandbox';

/** The registrable domain, approximated by the last two labels (errs toward "same", which is the strict side). */
export function registrableDomain(host: string): string {
  return host.toLowerCase().replace(/\.$/, '').split('.').slice(-2).join('.');
}

const IP = /^(\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:.]+\])$/i;
const DOMAIN = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
/** A host label on the frames-only domain: one install (`i-` + 32 hex) or one piece of content (`r-` + 52 base32). */
const SANDBOX_LABEL = /^(i-[0-9a-f]{32}|r-[a-z2-7]{52})$/;

/** The frame's address as a URL when it may be framed at all: `https:`, a named host, no user name or password. */
export function frameableSrc(src: string | null | undefined): URL | null {
  if (typeof src !== 'string' || src !== src.trim() || /[\u0000-\u001f\u007f\\]/.test(src)) return null;
  if (!/^https:\/\//i.test(src)) return null;
  let u: URL;
  try { u = new URL(src); } catch { return null; }
  if (u.protocol !== 'https:' || !u.hostname || u.username || u.password) return null;
  return u;
}

/** Whether a host's registrable domain can be compared at all. */
function comparable(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  return !!h && !IP.test(h) && h !== 'localhost' && !h.endsWith('.localhost') && h.includes('.');
}

function pageUrl(hostOrigin?: string): URL | null {
  try { return new URL(hostOrigin ?? (typeof window !== 'undefined' && window.location ? window.location.origin : '')); } catch { return null; }
}

/**
 * The `sandbox` attribute for a frame of `src` on a page at `hostOrigin`.
 * Same-site, or unsure: the strict set. Another registrable domain: the strict
 * set plus `allow-same-origin allow-popups-to-escape-sandbox`.
 */
export function frameSandbox(src: string, hostOrigin?: string): string {
  const frame = frameableSrc(src);
  const page = pageUrl(hostOrigin);
  if (!frame || !page) return APP_FRAME_SANDBOX;
  if (!comparable(frame.hostname) || !comparable(page.hostname)) return APP_FRAME_SANDBOX;
  return registrableDomain(frame.hostname) === registrableDomain(page.hostname)
    ? APP_FRAME_SANDBOX
    : `${APP_FRAME_SANDBOX} ${APP_FRAME_CROSS_SITE}`;
}

/** The `allow` attribute: approved permissions from the short list (third-party: `clipboard-write` and `fullscreen` only). */
export function frameAllow(allow: readonly string[] | undefined, content: AppFrameContent = 'platform'): string {
  if (!allow) return '';
  const list = content === 'third-party' ? THIRD_PARTY_PERMISSIONS : PERMISSIONS;
  return [...new Set(allow)].filter((p): p is AppFramePermission => list.has(p as AppFramePermission)).join('; ');
}

/** A frames-only domain as configured, when it is a plain domain name (no scheme, port, path or wildcard). */
function sandboxDomainOf(frames: KitFrameConfig | undefined): string | null {
  const d = frames?.sandboxDomain;
  if (typeof d !== 'string') return null;
  const n = d.toLowerCase().replace(/\.$/, '');
  return n === d.replace(/\.$/, '') && DOMAIN.test(n) && comparable(n) ? n : null;
}

/** A platform host pattern as configured: `host` or `*.domain`, lower case, a plain name. */
function hostPatternOf(p: unknown): { wildcard: boolean; host: string } | null {
  if (typeof p !== 'string') return null;
  const wildcard = p.startsWith('*.');
  const host = (wildcard ? p.slice(2) : p).replace(/\.$/, '');
  return host === host.toLowerCase() && DOMAIN.test(host) ? { wildcard, host } : null;
}

function matchesPattern(hostname: string, p: { wildcard: boolean; host: string }): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, '');
  if (!p.wildcard) return h === p.host;
  // One label deep, as a CSP `*.` source matches any depth but a cert and the rule here do not need more.
  return h.endsWith(`.${p.host}`) && !h.slice(0, -(p.host.length + 1)).includes('.');
}

/** Why a frame is not drawn: `refused` (this address may not be framed) or `disabled` (frames of this kind are off here). */
export type AppFrameRefusal = 'refused' | 'disabled';

/**
 * Whether `src` may be framed as `content` under `frames` on a page at
 * `hostOrigin`: `null` when it may, else why not. Third-party content fails
 * closed: no frames-only domain, or one same-site with this page or a
 * platform host, turns it off.
 */
export function appFrameRefusal(src: string, content: AppFrameContent, frames: KitFrameConfig | undefined, hostOrigin?: string): AppFrameRefusal | null {
  const u = frameableSrc(src);
  if (content === 'platform') {
    const patterns = (frames?.platformHosts ?? []).map(hostPatternOf).filter((p): p is { wildcard: boolean; host: string } => p !== null);
    if (patterns.length === 0) return 'disabled';
    if (!u || u.port) return 'refused';
    return patterns.some((p) => matchesPattern(u.hostname, p)) ? null : 'refused';
  }
  const domain = sandboxDomainOf(frames);
  if (!domain) return 'disabled';
  const page = pageUrl(hostOrigin);
  if (!page || !comparable(page.hostname) || registrableDomain(page.hostname) === registrableDomain(domain)) return 'disabled';
  for (const p of frames?.platformHosts ?? []) {
    const hp = hostPatternOf(p);
    if (hp && registrableDomain(hp.host) === registrableDomain(domain)) return 'disabled';
  }
  if (!u || u.port) return 'refused';
  const host = u.hostname.toLowerCase();
  if (!host.endsWith(`.${domain}`)) return 'refused';
  return SANDBOX_LABEL.test(host.slice(0, -(domain.length + 1))) ? null : 'refused';
}

/**
 * The CSP `frame-src` sources the page must allow for the frames configured:
 * `https://*.<sandboxDomain>` and each platform host. Empty when nothing is
 * configured, so the policy names nothing it does not need.
 */
export function appFrameSources(frames: KitFrameConfig | undefined): string[] {
  const out: string[] = [];
  const domain = sandboxDomainOf(frames);
  if (domain) out.push(`https://*.${domain}`);
  for (const p of frames?.platformHosts ?? []) {
    const hp = hostPatternOf(p);
    if (hp) out.push(`https://${hp.wildcard ? '*.' : ''}${hp.host}`);
  }
  return [...new Set(out)];
}

export function AppFrame({ src, title, content = 'third-party', placement = 'fill', height = 480, allow, hostOrigin, loadTimeoutMs = 30000, onLoad }: AppFrameProps) {
  const { frames } = useKit();
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [stalled, setStalled] = useState<string | null>(null);
  const loaded = loadedSrc === src;
  const held = useHeldState(loaded ? 'ready' : 'loading');
  const refusal = appFrameRefusal(src, content, frames, hostOrigin);
  const key = `${attempt}:${src}`;
  const style = placement === 'inline' ? { height: `${Math.max(120, height)}px` } : undefined;

  useEffect(() => {
    if (refusal || loaded) return undefined;
    const t = setTimeout(() => setStalled(key), Math.max(1000, loadTimeoutMs));
    return () => clearTimeout(t);
  }, [refusal, loaded, key, loadTimeoutMs]);

  if (refusal) {
    return (
      <div className="strata-app-frame" data-placement={placement} data-state={refusal} style={style}>
        <div className="strata-app-frame__message" role="status">
          {refusal === 'disabled' ? (
            <>
              <p className="strata-app-frame__title">{title} can't be shown here</p>
              <p className="strata-app-frame__reason">
                {content === 'third-party' ? 'Content from other apps is turned off: no frames-only domain is set up.' : 'No hosts are set up for frames.'}
              </p>
            </>
          ) : (
            <p className="strata-app-frame__title">This app can't be shown here.</p>
          )}
        </div>
      </div>
    );
  }

  const failed = !loaded && stalled === key;
  const starting = !failed && held.state === 'loading' && held.phase !== 'wait';
  return (
    <div className="strata-app-frame" data-placement={placement} data-state={failed ? 'error' : loaded ? 'ready' : 'loading'} style={style} aria-busy={loaded || failed ? undefined : true}>
      <iframe
        key={key}
        className="strata-app-frame__frame"
        src={src}
        title={title}
        sandbox={frameSandbox(src, hostOrigin)}
        allow={frameAllow(allow, content)}
        referrerPolicy="no-referrer"
        loading="lazy"
        data-loaded={loaded ? '' : undefined}
        onLoad={() => { setLoadedSrc(src); onLoad?.(); }}
      />
      {starting && (
        <p className="strata-app-frame__starting" role="status">Starting {title}</p>
      )}
      {failed && (
        <div className="strata-app-frame__message" role="alert">
          <p className="strata-app-frame__title">{title} isn't responding</p>
          <Button variant="secondary" size="sm" onClick={() => { setStalled(null); setAttempt((n) => n + 1); }}>Reload</Button>
        </div>
      )}
    </div>
  );
}
