import { useLayoutEffect, useRef, useState, type ComponentType } from 'react';
import { KeyRound, Search, Settings, Users } from 'lucide-react';
import {
  BarChart, Button, Callout, CopyButton, Disclosure, FileInput, SliderField, FormActions, FormSection, IdMeta, Input, KeyValue, KeyValues, LineChart, LinkButton, List, LogView, PageHeading, Toolbar,
  AsyncRegion, Avatar, CallGrid, CaptionsOverlay, CallTranscriptPanel, EmojiPicker, HeadingLevel, MessageRow, ParticipantsPanel, ReactionBar, ShareStage, Progress, Radio, ReadoutSplit, Sparkline, Section, SectionBand, StatusTag, Surface,
} from '@iluisa/strata/kit';
import CORE from '@iluisa/strata/kit/docs/core-set.json';
import API from '@iluisa/strata/kit/docs/api.generated.json';
import { FOLDED_ROWS } from '../pages/folded';
import { byCategory, ENTRIES } from '../registry';
import type { ComponentEntry } from '../registry/types';
import { configFor } from '../configs';
import { defaultsOf } from '../configs/codegen';
import { examplesFor } from './examples';
import { hrefOf } from './router';

/**
 * The first look, like Blueprint's overview:
 * every component as a small live render with its name, grouped, on about one
 * and a half screens at 1280. No descriptions; the name links to the page.
 */

/**
 * Overlays render into a portal and open on a click, so their tile draws the
 * open surface in place: the same kit pieces, laid out as the overlay lays
 * them out. Everything else is the live component.
 */
function ModalFace() {
  return (
    <Surface className="w-72 shadow-raised">
      <div className="mb-1 text-sm font-semibold text-ink">Revoke the token?</div>
      <p className="mb-3 text-sm text-ink-muted">CI jobs using it stop.</p>
      <FormActions cancel={<Button>Cancel</Button>} primary={<Button variant="danger">Revoke token</Button>} />
    </Surface>
  );
}

function SidePanelFace() {
  return (
    <Surface flush className="h-40 w-80 overflow-hidden">
      <div className="flex h-full">
        <div className="flex-1 space-y-2 bg-canvas p-3">
          <div className="h-2 w-3/4 rounded-sm bg-neutral-bg" />
          <div className="h-2 w-1/2 rounded-sm bg-neutral-bg" />
          <div className="h-2 w-2/3 rounded-sm bg-neutral-bg" />
        </div>
        <div className="flex w-44 flex-col border-l border-edge bg-raised p-3 shadow-raised">
          <div className="text-sm font-semibold text-ink">Edit connection</div>
          <div className="mt-2"><Input aria-label="Name" defaultValue="payments-db" /></div>
          <div className="mt-auto flex justify-end"><Button size="sm" variant="primary">Save</Button></div>
        </div>
      </div>
    </Surface>
  );
}

function PopoverFace() {
  return (
    <div className="flex flex-col items-start gap-1">
      <Button>Last 24h</Button>
      <Surface flush className="w-40 py-1 text-sm shadow-raised">
        {['Last hour', 'Last 24h', 'Last 7 days'].map((t) => (
          <div key={t} className={`px-3 py-1 ${t === 'Last 24h' ? 'bg-neutral-bg text-ink' : 'text-ink-muted'}`}>{t}</div>
        ))}
      </Surface>
    </div>
  );
}

function TooltipFace() {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="rounded-md bg-ink px-2 py-1 text-xs text-canvas">Copies the address</div>
      <Button size="sm">Copy link</Button>
    </div>
  );
}

/** Two pages' default renders are laid out for a page, not a tile; these are the same components, smaller. */
function KeyValuesFace() {
  return (
    <KeyValues variant="rows">
      <KeyValue label="Region">us-east</KeyValue>
      <KeyValue label="Owner">Platform</KeyValue>
      <KeyValue label="Replicas">3 of 3</KeyValue>
    </KeyValues>
  );
}

function MenuFace() {
  return (
    <div className="flex flex-col items-start gap-1">
      <Button>Actions</Button>
      <Surface flush className="w-40 py-1 text-sm shadow-raised">
        <div className="px-3 py-1 text-ink">Rename</div>
        <div className="px-3 py-1 text-ink">Duplicate</div>
        <div className="my-1 border-t border-edge" />
        <div className="px-3 py-1 text-danger">Delete</div>
      </Surface>
    </div>
  );
}

function CopyButtonFace() {
  return (
    <div className="flex items-center gap-1.5 text-sm">
      <span className="font-mono text-ink">cl_7f3a92c1</span>
      <CopyButton value="cl_7f3a92c1" what="the cluster id" />
    </div>
  );
}

function IdMetaFace() {
  return <IdMeta value="7f3c9a2e41b8" label="Copy" />;
}

/*
 * Compact faces for components whose page render is taller than a tile:
 * the same component with less data, so the tile reads at true size.
 */
const DAYS = Array.from({ length: 10 }, (_, i) => Date.UTC(2026, 9, 1 + i));

function LineChartFace() {
  return (
    <LineChart
      hideTitle
      title="Requests per minute"
      height="sm"
      x={{ kind: 'time', values: DAYS, timeZone: 'UTC' }}
      series={[{ id: 'rpm', label: 'Requests', values: DAYS.map((_, i) => Math.round(120 + 30 * Math.sin(i / 1.6))) }]}
      area
    />
  );
}

function BarChartFace() {
  return (
    <BarChart
      hideTitle
      title="Usage by day"
      height="sm"
      x={{ kind: 'time', values: DAYS.slice(0, 7), timeZone: 'UTC', granularity: 'day' }}
      series={[
        { id: 'compute', label: 'Compute', values: [44, 51, 38, 47, 55, 42, 49] },
        { id: 'storage', label: 'Storage', values: [12, 15, 13, 14, 12, 16, 15] },
      ]}
    />
  );
}

function LogViewFace() {
  const t0 = Date.UTC(2026, 9, 30, 12, 0, 0);
  return (
    <LogView
      label="Run log"
      lines={[
        { id: '1', ts: t0, text: 'Image pulled in 1.8s' },
        { id: '2', ts: t0 + 2_000, text: 'Starting server on :8080' },
        { id: '3', ts: t0 + 9_000, text: 'warning: connection pool at 80%', level: 'warn' },
      ]}
    />
  );
}

function ReadoutSplitFace() {
  return (
    <ReadoutSplit
      open
      title="node-3"
      tag={<StatusTag state="failed" />}
      readout={<KeyValues variant="rows"><KeyValue label="Zone">us-central1-c</KeyValue></KeyValues>}
    >
      <List label="Nodes" dense items={[{ id: '1', title: 'node-1' }, { id: '2', title: 'node-2' }, { id: '3', title: 'node-3' }]} />
    </ReadoutSplit>
  );
}

function SectionBandFace() {
  return (
    // Tall enough for every row; the tile scales it to fit rather than cutting a row.
    <div className="flex h-44 overflow-hidden">
      <SectionBand
        title="Organization"
        navLabel="Manage"
        basePath="#"
        active="members"
        onSectionChange={() => {}}
        items={[
          { id: 'general', label: 'General', icon: <Settings className="h-4 w-4" /> },
          { id: 'members', label: 'Members', icon: <Users className="h-4 w-4" /> },
          { id: 'keys', label: 'Access keys', icon: <KeyRound className="h-4 w-4" /> },
        ]}
      >
        {/* The section the band points at, in its content column: the band is navigation for a page. */}
        <div className="space-y-2 py-3 pr-3">
          <div className="text-sm font-semibold text-ink">Members</div>
          <List label="Members" dense items={[{ id: '1', title: 'ada@example.com', meta: 'Owner' }, { id: '2', title: 'grace@example.com', meta: 'Admin' }, { id: '3', title: 'lee@example.com', meta: 'Member' }]} />
        </div>
      </SectionBand>
    </div>
  );
}

function ListFace() {
  return (
    <List
      label="Needs you"
      preset="attention"
      items={[
        { id: 'a', title: 'Approve deploy to prod', meta: 'payments · requested by Ada', tone: 'warning' },
        { id: 'b', title: 'Credentials expire in 6 days', meta: 'registry-pull', tone: 'danger' },
      ]}
    />
  );
}

function RadioFace() {
  return (
    <FormSection title="Visibility">
      <div className="space-y-2">
        <Radio name="ov-visibility" checked onChange={() => {}} label="Private" />
        <Radio name="ov-visibility" checked={false} onChange={() => {}} label="Internal" />
      </div>
    </FormSection>
  );
}

function AsyncRegionFace() {
  return (
    <AsyncRegion resource={{ data: ['Ada Lovelace', 'Grace Hopper', 'Lee Wong'], error: null, loading: false }}>
      {(users) => (
        <ul>
          {users.map((u) => <li key={u} className="flex h-9 items-center border-b border-edge text-sm text-ink last:border-b-0">{u}</li>)}
        </ul>
      )}
    </AsyncRegion>
  );
}

const SPARK_X = Array.from({ length: 24 }, (_, i) => Date.UTC(2026, 8, 30, 12, i));

function SparklineFace() {
  return (
    <Sparkline
      title="Error rate"
      layout="row"
      lead={<span className="whitespace-nowrap text-sm tabular-nums text-ink">0.69%</span>}
      x={SPARK_X}
      values={SPARK_X.map((_, i) => Number((0.4 + 0.3 * Math.sin(i / 3)).toFixed(2)))}
      formatValue={(v) => `${v}%`}
    />
  );
}

function ProgressFace() {
  return <Progress label="Importing" value={42} eta="2 min left" />;
}

function FileInputFace() {
  return <FileInput label="Logo" help="PNG or SVG, 64 KB or smaller." accept="image/svg+xml,image/png" onSelect={() => {}} />;
}

function SliderFace() {
  return <SliderField label="GPUs" value={4} onChange={() => {}} min={1} max={8} steps={[1, 2, 4, 8]} />;
}

// Open, so it reads differently from SectionDisclosure (a closed heading-weight row).
function DisclosureFace() {
  return (
    <Disclosure summary="How billing is counted" defaultOpen>
      <p className="text-ink">Per GPU-hour, billed by the minute.</p>
    </Disclosure>
  );
}

// The shell's parts, not a sentence about them: the page title and the main content. (Its skip link
// shows only on keyboard focus, so a picture of the page at rest does not draw it.)
function PageShellFace() {
  return (
    <div className="space-y-3">
      <PageHeading title="Users" action={<Button size="sm">Invite</Button>} />
      <List label="Users" dense items={[{ id: '1', title: 'ada@example.com' }, { id: '2', title: 'grace@example.com' }]} />
    </div>
  );
}

// A toolbar sits over a list, beside its filter: the row the component is for, not a row of buttons in empty space.
function ToolbarFace() {
  const noop = () => {};
  return (
    <div className="flex items-center gap-3">
      <Input aria-label="Filter buckets" placeholder="Filter buckets" prefix={<Search className="h-4 w-4 text-ink-faint" aria-hidden />} containerClassName="w-44 shrink-0" />
      <div className="min-w-0 flex-1">
        <Toolbar label="Bucket actions" actions={[{ label: 'Import', onSelect: noop }, { label: 'Export', onSelect: noop }, { label: 'New bucket', onSelect: noop, primary: true }]} />
      </div>
    </div>
  );
}

// One message and a follow-on, not the page's whole run: the row reads at true size in a tile.
function MessageRowFace() {
  const ada = { id: 'u-12', name: 'Ada Moss' };
  return (
    <div>
      <MessageRow author={{ name: ada.name, avatar: <Avatar person={ada} size="lg" /> }} time="2026-10-30T09:05:00Z"
        footer={<ReactionBar reactions={[{ emoji: '👍', count: 2 }]} onToggle={() => {}} />}>
        <p>The staging deploy is green. Shipping after lunch.</p>
      </MessageRow>
      <MessageRow compact author={{ name: ada.name }} time="2026-10-30T09:06:00Z"><p>Release notes are in the doc.</p></MessageRow>
    </div>
  );
}

/* The call parts fill the box they are given; their tiles give them a tile-sized box and fewer people. */
const CALL_PEOPLE = [
  { id: 'p1', name: 'Ada Moss', cameraOff: true, level: 0.5 },
  { id: 'p2', name: 'Sam Okafor', cameraOff: true, muted: true },
  { id: 'p3', name: 'Lin Park', cameraOff: true, isLocal: true },
];

function CallGridFace() {
  return <div className="h-40"><CallGrid label="Huddle" participants={CALL_PEOPLE} speakerId="p1" /></div>;
}

function ShareStageFace() {
  return (
    <div className="h-40">
      <ShareStage label="Huddle" presenter={{ id: 'p1', name: 'Ada Moss' }} participants={CALL_PEOPLE} file={{ id: 'f1', name: 'Rollout plan', kind: 'doc' }}
        content={<p className="p-4 text-sm text-ink">Ingress change to 50% of regions.</p>} />
    </div>
  );
}

function ParticipantsPanelFace() {
  return <div className="h-40"><ParticipantsPanel participants={[{ ...CALL_PEOPLE[2], role: 'host' }, CALL_PEOPLE[0], { ...CALL_PEOPLE[1], hand: 1 }]} /></div>;
}

function CallTranscriptPanelFace() {
  return (
    <div className="h-40">
      <CallTranscriptPanel lines={[
        { id: '1', speaker: 'Ada Moss', at: '10:02', text: 'Errors are flat at fifty percent.', final: true },
        { id: '2', speaker: 'Sam Okafor', at: '10:03', text: 'Then roll the rest in an hour.', final: true },
      ]} />
    </div>
  );
}

function CaptionsOverlayFace() {
  return (
    <div className="relative h-36 rounded-lg bg-edge">
      <div className="absolute inset-x-0 bottom-3"><CaptionsOverlay lines={[{ id: '1', speaker: 'Ada Moss', text: 'Errors are flat at fifty percent.', final: true }]} /></div>
    </div>
  );
}

function EmojiPickerFace() {
  return <div className="h-40 overflow-hidden"><EmojiPicker onPick={() => {}} /></div>;
}

const FACES: Record<string, ComponentType> = {
  'message-row': MessageRowFace,
  'call-grid': CallGridFace,
  'share-stage': ShareStageFace,
  'participants-panel': ParticipantsPanelFace,
  'call-transcript-panel': CallTranscriptPanelFace,
  'emoji-picker': EmojiPickerFace,
  'captions-overlay': CaptionsOverlayFace,
  toolbar: ToolbarFace,
  'line-chart': LineChartFace,
  'bar-chart': BarChartFace,
  'log-view': LogViewFace,
  'readout-split': ReadoutSplitFace,
  'section-band': SectionBandFace,
  'file-input': FileInputFace,
  slider: SliderFace,
  disclosure: DisclosureFace,
  'page-shell': PageShellFace,
  list: ListFace,
  radio: RadioFace,
  progress: ProgressFace,
  'async-region': AsyncRegionFace,
  sparkline: SparklineFace,
  'key-values': KeyValuesFace,
  'id-meta': IdMetaFace,
  modal: ModalFace,
  dialog: ModalFace,
  'side-panel': SidePanelFace,
  drawer: SidePanelFace,
  menu: MenuFace,
  'copy-button': CopyButtonFace,
  popover: PopoverFace,
  tooltip: TooltipFace,
};

/**
 * Width follows the render, not the list order. Tiles that need two columns
 * to read at overview size: a table, a chart, a row of controls (a button
 * pair, chips, a toolbar), a framed surface. Every render is
 * drawn at the tile's own width and at true size, so a tile's text is the
 * page's text; a render a little too tall for its tile is scaled, never
 * below `MIN_SCALE`, and a component that needs more room than that gets a
 * compact face above instead of shrinking.
 */
const WIDE = new Set(['file-input', 'data-table', 'list', 'log-view', 'line-chart', 'bar-chart', 'readout-split', 'section-band', 'toolbar', 'state-message', 'surface', 'form-actions', 'dialog', 'sparkline', 'toggle-chips', 'breadcrumbs', 'markdown', 'geo-map', 'calendar', 'date-range-input', 'time-range-picker', 'markdown-editor', 'action', 'list-state', 'message-row', 'message-list', 'split-pane', 'video-tile', 'call-grid', 'share-stage', 'captions-overlay', 'participants-panel', 'call-transcript-panel', 'emoji-picker']);
/** Small components drawn at their own width, centred. */
const NATURAL = new Set(['button', 'menu-button', 'menu', 'copy-button', 'checkbox', 'status-tag', 'type-tag', 'segmented-control', 'tooltip', 'popover', 'switch', 'id-meta', 'toast', 'pager']);
/** One control on its own: never widened, however the row falls (a lone Button in two columns reads as a mistake). */
const NEVER_WIDE = new Set(['button', 'menu-button', 'copy-button', 'checkbox', 'radio', 'switch', 'status-tag', 'type-tag', 'id-meta', 'tooltip', 'input', 'select']);
/** When a group's tiles do not fill whole rows, these widen first (they gain the most from room). */
const WIDEN_FIRST = ['page-shell', 'command-block', 'key-values', 'stat-tile', 'progress', 'tabs', 'field', 'callout', 'async-region', 'unit-grid', 'status-bar', 'stepper', 'dot-facts', 'section', 'page-heading', 'drawer'];
export const MIN_SCALE = 0.85;

/** The group's tiles in reading order with their spans: every row full (4 columns), wide tiles after narrow ones. */
export function packGroup(entries: ComponentEntry[]): { entry: ComponentEntry; wide: boolean }[] {
  const wide = new Set(entries.filter((e) => WIDE.has(e.slug)).map((e) => e.slug));
  const units = () => entries.length + wide.size;
  const order = [...WIDEN_FIRST.filter((s) => entries.some((e) => e.slug === s)), ...entries.map((e) => e.slug)];
  // A small render widens only when nothing else can close the row: a hole in the grid is worse than air in a tile.
  const pool = [...order.filter((s) => !NEVER_WIDE.has(s)), ...order.filter((s) => NEVER_WIDE.has(s))];
  for (const slug of pool) {
    if (units() % COLUMNS === 0) break;
    wide.add(slug);
  }
  const narrow = entries.filter((e) => !wide.has(e.slug));
  const wides = entries.filter((e) => wide.has(e.slug));
  return [...narrow.map((entry) => ({ entry, wide: false })), ...wides.map((entry) => ({ entry, wide: true }))];
}

export function Preview({ entry }: { entry: ComponentEntry }) {
  const Face = FACES[entry.slug];
  if (Face) return <Face />;
  if (entry.preview) {
    const P = entry.preview;
    return <P />;
  }
  const config = configFor(entry.slug);
  if (config) return <>{config.render(defaultsOf(config))}</>;
  const first = examplesFor(entry.slug)[0];
  return first ? <first.Component /> : null;
}

/**
 * Draws the render at true size across the tile (or at its own width, centred); scales it down only to fit, never below MIN_SCALE.
 *
 * The scale is solved from 1 every time, stepping down only: the render is laid out at each candidate
 * width and measured there before a scale is kept. A render whose height depends on its width (a
 * toolbar that wraps at 100% and not at 110%) used to flip between two scales for ever, each one
 * making the other's measurement true; solved this way the answer depends on the tile and the
 * render, never on the scale it had.
 */
function Fit({ slug, children }: { slug: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const natural = NATURAL.has(slug);
  useLayoutEffect(() => {
    const b = box.current;
    const i = inner.current;
    if (!b || !i) return undefined;
    // Lays the render out as it is drawn at scale `s` (the transform does not change layout) and measures it.
    const at = (s: number) => {
      i.style.width = natural ? 'max-content' : `${100 / s}%`;
      i.style.maxWidth = natural ? `${100 / s}%` : '';
      return [Math.max(i.offsetWidth, i.scrollWidth), Math.max(i.offsetHeight, i.scrollHeight)];
    };
    const fit = () => {
      const bw = b.clientWidth;
      const bh = b.clientHeight;
      if (!bw || !bh) return;
      let s = 1;
      for (let step = 0; step < 6; step++) {
        const [w, h] = at(s);
        if (!w || !h) return;
        // A full-width render is laid out at the tile's width over the scale, so only its height decides.
        const limit = Math.min(1, natural ? bw / w : 1, bh / h);
        if (s <= limit + 0.001 || s <= MIN_SCALE) break;
        s = Math.max(MIN_SCALE, Math.floor(limit * 100) / 100);
      }
      at(s);
      i.style.transform = s === 1 ? '' : `scale(${s})`;
      setScale(s);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(b);
    ro.observe(i);
    return () => ro.disconnect();
  }, [slug, natural]);
  return (
    <div ref={box} className="relative flex h-full items-center justify-center overflow-hidden" data-fit-scale={scale.toFixed(2)}>
      <div
        ref={inner}
        // A config's render may pin its own width (w-96 for a page); in a tile the tile's width wins.
        className={`shrink-0 ${natural ? '' : '[&>div>*]:!w-full [&>div>*]:!max-w-full'}`}
        style={{ width: natural ? 'max-content' : `${100 / scale}%`, maxWidth: natural ? `${100 / scale}%` : undefined, transform: scale === 1 ? undefined : `scale(${scale})`, transformOrigin: 'center' }}
      >
        <div className={natural ? 'flex justify-center' : ''}>{children}</div>
      </div>
    </div>
  );
}

/**
 * A tile's render is a picture: its links and controls lead nowhere, so they
 * lose their address and leave the tab order (the name below is the link).
 */
function useInertPicture() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const quiet = () => {
      for (const a of el.querySelectorAll('a[href]')) a.removeAttribute('href');
      for (const c of el.querySelectorAll<HTMLElement>('button, input, select, textarea, [tabindex]')) if (c.getAttribute('tabindex') !== '-1') c.tabIndex = -1;
      // A picture says nothing: an alert, status or log inside it is a live region no one should hear.
      for (const r of el.querySelectorAll('[role="alert"], [role="status"], [role="log"]')) r.removeAttribute('role');
      for (const r of el.querySelectorAll('[aria-live]:not([aria-live="off"])')) r.setAttribute('aria-live', 'off');
    };
    quiet();
    const mo = new MutationObserver(quiet);
    mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['href', 'tabindex', 'role', 'aria-live'] });
    return () => mo.disconnect();
  }, []);
  return ref;
}

function Tile({ entry, wide }: { entry: ComponentEntry; wide: boolean }) {
  const href = hrefOf({ kind: 'component', slug: entry.slug });
  const picture = useInertPicture();
  return (
    <div
      className={`group relative flex flex-col rounded-lg has-[a:focus-visible]:outline has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-accent ${wide ? 'sm:col-span-2' : ''}`}
      data-overview-tile={entry.slug}
      data-wide={wide || undefined}
    >
      {/* The render is a picture of the component: inert, out of the tab order and the accessibility tree.
          The stage is a plain plane with no border, so a component that brings its own frame is not boxed twice.
          Below `lg` (a phone, or 200% and 400% zoom) the stage grows to its render instead of clipping it. */}
      <div ref={picture} className="pointer-events-none relative min-h-44 rounded-lg lg:h-44 bg-sunken px-4 py-2" aria-hidden="true" {...{ inert: '' }} data-tile-picture>
        <Fit slug={entry.slug}><HeadingLevel value={4}><Preview entry={entry} /></HeadingLevel></Fit>
      </div>
      {/* The name is the link; its ::after covers the tile so the whole tile is the target, and the tile draws the focus ring. */}
      <a
        href={href}
        data-overview-link={entry.slug}
        title={entry.name} className="mt-1.5 text-small leading-4 text-ink [overflow-wrap:anywhere] no-underline focus-visible:!outline-none after:absolute after:inset-0 after:content-[''] group-hover:underline"
      >
        {entry.name}
      </a>
    </div>
  );
}

/** Every group uses the same four columns, so a tile is the same width on every line of the page. A narrow window (200% and 400% zoom) takes two, then one. */
const COLUMNS = 4;

export function Overview() {
  const groups = byCategory()
    .map((g) => ({ ...g, entries: g.entries.filter((e) => !e.deprecated) }))
    .filter((g) => g.entries.length > 0);
  const live = ENTRIES.filter((e) => !e.deprecated);
  const core = new Set(CORE.components.map((c) => c.name));
  const coreOnSite = live.filter((e) => core.has(e.name)).length;
  // The same count llms.txt gives: a core name ships when the kit exports it.
  const shipped = CORE.components.filter((c) => c.name in API).length;
  return (
    <div data-overview className="space-y-section">
      <PageHeading
        title="Overview"
        action={<LinkButton href="#/get-started" variant="secondary">Get started</LinkButton>}
        meta={`${coreOnSite} core components and ${live.length - coreOnSite} specialist ones. ${core.size - shipped} more core components are planned.`}
      />
      {groups.map((g) => (
        <Section key={g.category} title={g.category} count={g.entries.length} weight="group">
          <div className="grid grid-flow-row-dense grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            {packGroup(g.entries).map(({ entry, wide }) => <Tile key={entry.slug} entry={entry} wide={wide} />)}
          </div>
        </Section>
      ))}
      <div data-overview-folded>
        {/* One destination for the folded names (T-32): the Folded names page holds the table and each move. */}
        <Callout tone="info" title={`${FOLDED_ROWS.length} older names fold into these components in 0.2.0`}>
          Each still works, marked deprecated. <a className="text-accent" href="#/folded">Folded names</a> shows what replaces each one and the move as code.
        </Callout>
      </div>
    </div>
  );
}
