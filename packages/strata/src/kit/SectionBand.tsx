/**
 * `SectionBand` — an app's section nav, with a drill-in. A file of its own so
 * it ships with the surfaces that draw a band, not with the first paint (the
 * package's `sideEffects` list leaves it out).
 */
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { BrowseBand } from './BrowseBand';
import { NavItem } from './Surfaces';

/** One row of an app's section nav. */
export interface SectionNavItem {
  id: string;
  label: string;
  icon?: ReactNode;
  /** Group heading this row sits under. */
  group?: string;
  /** Reachable by its route, absent from the nav. */
  unlisted?: boolean;
}

/**
 * A **drill-in**: the band switches to one object's own sections
 * (a "sub sidebar"). Opening an object (say, an environment) replaces the
 * app's sections with the object's (Overview, Activity, Settings → …), under
 * a link back to the list. The object registers it from inside the
 * band with `useSectionBandDrill`; when it unmounts, the app's sections
 * return. Generic: any `SectionBand` host gets it, nothing here knows about
 * environments.
 */
export interface SectionBandDrill {
  /** The object the band now navigates ("prod"). */
  title: string;
  /** The way back to the list ("All environments"), the band's first row. */
  backLabel: string;
  backHref: string;
  onBack: () => void;
  items: SectionNavItem[];
  active?: string;
  hrefFor: (id: string) => string;
  onSelect: (id: string) => void;
}

const DrillContext = createContext<((drill: SectionBandDrill | null) => void) | null>(null);

/**
 * Register this object's sections with the `SectionBand` around it, for as
 * long as the caller is mounted. Returns whether a band is hosting it. A
 * caller never falls back to tabs in its bar; an object with one view passes no items and
 * the band shows only the way back and its name.
 */
export function useSectionBandDrill(drill: SectionBandDrill | null): boolean {
  const set = useContext(DrillContext);
  const latest = useRef(drill);
  latest.current = drill;
  // Re-register only when what the band draws changes; the callbacks are read
  // through the ref, so a parent re-render does not loop through the band.
  const key = drill
    ? JSON.stringify([drill.title, drill.backLabel, drill.backHref, drill.active,
      drill.items.map((i) => [i.id, i.label, i.group ?? '', !!i.unlisted])])
    : '';
  useEffect(() => {
    if (!set) return;
    const d = latest.current;
    set(d ? {
      ...d,
      onBack: () => latest.current?.onBack(),
      onSelect: (id) => latest.current?.onSelect(id),
      hrefFor: (id) => latest.current?.hrefFor(id) ?? '',
    } : null);
  }, [set, key]);
  useEffect(() => () => { set?.(null); }, [set]);
  return !!set;
}

/**
 * Arrow keys walk the band's rows: Down and Up move focus to the next and
 * previous row (wrapping), Home and End to the first and last. Tab still
 * moves through the page as before; Enter follows the focused link.
 */
function moveFocus(e: KeyboardEvent<HTMLElement>) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey) return;
  const rows = [...e.currentTarget.querySelectorAll<HTMLAnchorElement>('a[href]')];
  if (rows.length === 0) return;
  const at = rows.indexOf(document.activeElement as HTMLAnchorElement);
  const next = e.key === 'Home' ? 0
    : e.key === 'End' ? rows.length - 1
      : at < 0 ? 0
        : (at + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
  e.preventDefault();
  rows[next].focus();
}

function GroupedNav({
  label, items, active, hrefFor, onSelect, close,
}: {
  label: string;
  items: SectionNavItem[];
  active?: string;
  hrefFor: (id: string) => string;
  onSelect: (id: string) => void;
  close: () => void;
}) {
  return (
    <nav className="space-y-0.5" aria-label={label} onKeyDown={moveFocus}>
      {items.map((item, index) => {
        if (item.unlisted) return null;
        const newGroup = item.group && item.group !== items[index - 1]?.group;
        return (
          <div key={item.id}>
            {newGroup && (
              <div className="px-2.5 pt-4 pb-1 text-xs font-medium text-ink-muted">
                {item.group}
              </div>
            )}
            <NavItem
              active={active === item.id}
              href={hrefFor(item.id)}
              icon={item.icon}
              onClick={() => { onSelect(item.id); close(); }}
            >
              {item.label}
            </NavItem>
          </div>
        );
      })}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// One sidebar column. While your app's sidebar adopts bands, an `adoptable`
// band does not draw its own column; it hands its sections and its drill to
// the sidebar, which draws them.
// ---------------------------------------------------------------------------

/** One row of an adopted band: a `SectionNavItem` without its icon. */
export interface AdoptedBandItem { id: string; label: string; group?: string; unlisted?: boolean }

/** What an `adoptable` `SectionBand` hands your sidebar: its sections, the current one, and the drill it is in, if any. */
export interface AdoptedSectionBand {
  basePath: string;
  title: string;
  items: AdoptedBandItem[];
  active?: string;
  hrefFor: (id: string) => string;
  onSelect: (id: string) => void;
  drill: {
    title: string;
    backLabel: string;
    backHref: string;
    onBack: () => void;
    items: AdoptedBandItem[];
    active?: string;
    hrefFor: (id: string) => string;
    onSelect: (id: string) => void;
  } | null;
}

/**
 * Provided by an app whose own sidebar draws section bands. While it is
 * mounted, every `adoptable` `SectionBand` under it hides its column and
 * calls `adopt` with what it would have drawn (again whenever that changes);
 * the function `adopt` returns is called when the band leaves or changes, and
 * clears the sidebar only if that band is still the one shown.
 *
 * ```tsx
 * const [band, setBand] = useState<AdoptedSectionBand | null>(null);
 * const host = useMemo(() => ({ adopt: (b: AdoptedSectionBand) => { setBand(b); return () => setBand((cur) => (cur === b ? null : cur)); } }), []);
 * <SectionBandHost.Provider value={host}><Sidebar band={band} />{page}</SectionBandHost.Provider>
 * ```
 */
export interface SectionBandHostValue { adopt: (band: AdoptedSectionBand) => () => void }
export const SectionBandHost = createContext<SectionBandHostValue | null>(null);

// The earlier bridge, read only when no `SectionBandHost` is mounted: an object on `window` under
// `__iluisaNav` (`{ adopt: number; band; version: number; listeners: Set<() => void> }`).
// Deprecated: provide `SectionBandHost` instead. Removed in 0.3.0.
interface Bridge {
  adopt: number;
  band: unknown;
  version: number;
  listeners: Set<() => void>;
}
const BRIDGE_KEY = '__iluisaNav';
type BridgeWindow = Record<string, Bridge | undefined>;
// Read at use time, every time: an app may install the bridge after a band has mounted.
const bridge = (): Bridge | undefined => (typeof window === 'undefined' ? undefined : (window as unknown as BridgeWindow)[BRIDGE_KEY]);
// Listeners subscribed before the app installed its bridge. The first assignment to
// `window.__iluisaNav` hands them over and tells them, so the band adopts without waiting for a render.
const waiting = new Set<() => void>();
function awaitBridge() {
  if (typeof window === 'undefined' || bridge() || Object.getOwnPropertyDescriptor(window, BRIDGE_KEY)) return;
  Object.defineProperty(window, BRIDGE_KEY, {
    configurable: true,
    enumerable: true,
    get: () => undefined,
    set(value: Bridge | undefined) {
      Object.defineProperty(window, BRIDGE_KEY, { configurable: true, enumerable: true, writable: true, value });
      const ls = [...waiting];
      waiting.clear();
      if (!value?.listeners) return;
      for (const l of ls) value.listeners.add(l);
      for (const l of ls) l();
    },
  });
}
const bridgeSubscribe = (l: () => void) => {
  const now = bridge();
  if (now) now.listeners.add(l); else { waiting.add(l); awaitBridge(); }
  return () => { waiting.delete(l); bridge()?.listeners.delete(l); };
};
const bridgeAdopts = () => (bridge()?.adopt ?? 0) > 0;
let warned = false;
function warnBridge() {
  if (warned || !import.meta.env?.DEV) return;
  warned = true;
  console.warn('SectionBand: adopting through window.__iluisaNav is deprecated and goes in 0.3.0. Provide SectionBandHost instead.');
}
function bridgePublish(band: unknown, owner: object) {
  const b = bridge();
  if (!b) return;
  if (band === null && (b.band as { owner?: object } | null)?.owner !== owner) return;
  if (band !== null) warnBridge();
  b.band = band === null ? null : { ...(band as object), owner };
  b.version += 1;
  for (const l of [...b.listeners]) l();
}

/**
 * The second-level navigation of an app with sections: a `BrowseBand` of
 * grouped `NavItem` links beside the content. An admin area or a settings
 * app uses it instead of a
 * `Select` or a `SegmentedControl` in the bar. Each row is a link to
 * `${basePath}/${id}`; a plain click goes through `onSectionChange`.
 *
 * A child may drill the band into one object's sections
 * (`useSectionBandDrill`). While it does, the band shows them — even on a
 * detail route that would otherwise fold it away — under a link back.
 */
export function SectionBand({
  title, navLabel, basePath, hrefSearch = '', items, active, onSectionChange, hideBand = false, adoptable = false, children,
}: {
  /**
   * Lets your app's own sidebar, when it adopts bands (`SectionBandHost`), draw this band's sections (and drill into them)
   * instead of a second column. Leave it off for a band that belongs to one
   * object's view, such as a repository's settings. Default `false`.
   */
  adoptable?: boolean;
  /** The app's name: the band is "<title> sections". */
  title: string;
  /** The nav's own heading ("Manage", "Preferences"). Empty draws none, for a band whose app bar already names it. */
  navLabel: string;
  /** The path each section's link is built on: a row links to `${basePath}/${id}`. */
  basePath: string;
  /** A query string appended to every section link, with its leading `?` (`"?org=acme"`). Default `''`. */
  hrefSearch?: string;
  /** The sections, in order; `group` puts rows under a group heading and `unlisted` hides a row. */
  items: SectionNavItem[];
  /** The current section's id; none is current when undefined. */
  active?: string;
  /** Called with a section's id on a plain click; ⌘-click and middle-click are left to the browser's link handling. */
  onSectionChange: (id: string) => void;
  /** A detail route folds the nav away; the way back is the bar's crumb. */
  hideBand?: boolean;
  /** The current section's content, drawn beside the band. */
  children: ReactNode;
}) {
  const [drill, setDrill] = useState<SectionBandDrill | null>(null);
  const host = useContext(SectionBandHost);
  const bridged = useSyncExternalStore(bridgeSubscribe, () => adoptable && !host && bridgeAdopts(), () => false);
  const adopted = adoptable && (!!host || bridged);
  const owner = useRef({}).current;
  const latest = useRef({ onSectionChange, drill });
  latest.current = { onSectionChange, drill };
  const publishKey = adopted
    ? JSON.stringify([basePath, hrefSearch, title, active, items.map((i) => [i.id, i.label, i.group ?? '', !!i.unlisted]),
      drill ? [drill.title, drill.backLabel, drill.backHref, drill.active, drill.items.map((i) => [i.id, i.label, i.group ?? '', !!i.unlisted])] : null])
    : '';
  useEffect(() => {
    if (!publishKey) return undefined;
    const strip = (list: SectionNavItem[]) => list.map(({ id, label, group, unlisted }) => ({ id, label, group, unlisted }));
    const d = latest.current.drill;
    const band: AdoptedSectionBand = {
      basePath,
      title,
      items: strip(items),
      active,
      hrefFor: (id: string) => `${basePath}/${encodeURIComponent(id)}${hrefSearch}`,
      onSelect: (id: string) => latest.current.onSectionChange(id),
      drill: d ? {
        title: d.title, backLabel: d.backLabel, backHref: d.backHref, items: strip(d.items), active: d.active,
        onBack: () => latest.current.drill?.onBack(),
        onSelect: (id: string) => latest.current.drill?.onSelect(id),
        hrefFor: (id: string) => latest.current.drill?.hrefFor(id) ?? '',
      } : null,
    };
    if (host) return host.adopt(band);
    bridgePublish(band, owner);
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `publishKey` is the value of everything published
  }, [publishKey, host]);
  useEffect(() => () => bridgePublish(null, owner), [owner]);
  const current = drill
    ? drill.items.find((s) => s.id === drill.active)
    : items.find((s) => s.id === active);
  const band = (close: () => void) => drill ? (
    <>
      <NavItem
        active={false}
        href={drill.backHref}
        icon={<ArrowLeft className="w-4 h-4" />}
        onClick={() => { drill.onBack(); close(); }}
      >
        {drill.backLabel}
      </NavItem>
      <div className="truncate px-2.5 pt-4 pb-1 text-xs font-semibold text-ink">{drill.title}</div>
      <GroupedNav
        label={`${drill.title} sections`}
        items={drill.items}
        active={drill.active}
        hrefFor={drill.hrefFor}
        onSelect={drill.onSelect}
        close={close}
      />
    </>
  ) : (
    <>
      {/* The nav's own heading is a heading's weight, not an uppercase
          micro-label. Every band is --nav-width. */}
      {/* An empty navLabel draws no heading: the app bar beside it already names the app. */}
      {navLabel && <div className="px-2.5 pb-3 text-xs font-semibold text-ink">{navLabel}</div>}
      <GroupedNav
        label={`${title} sections`}
        items={items}
        active={active}
        hrefFor={(id) => `${basePath}/${encodeURIComponent(id)}${hrefSearch}`}
        onSelect={onSectionChange}
        close={close}
      />
    </>
  );
  // One tree for list and detail: `hideBand` folds the nav away on a detail
  // route without remounting the section under it.
  return (
    <DrillContext.Provider value={setDrill}>
      <BrowseBand
        hideBand={adopted || (hideBand && !drill)}
        rowUnderBar={!!drill}
        label={drill ? `${drill.title} sections` : `${title} sections`}
        browseLabel={current ? current.label : drill ? drill.title : 'Sections'}
        band={band}
        bandClassName="overflow-y-auto"
      >
        {children}
      </BrowseBand>
    </DrillContext.Provider>
  );
}
