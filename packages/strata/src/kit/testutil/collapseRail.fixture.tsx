/**
 * The collapse rail's page (`collapse.rail.test.ts`): every row and pane
 * component, each in a container of every `COLLAPSE_RAIL_WIDTHS` width, in a
 * 1280 px viewport; a stability strip whose width the rail steps; and the
 * negative controls (plants), drawn with inline styles only, that each check
 * must catch. Bundled by the rail with esbuild; not shipped.
 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toolbar } from '../Toolbar';
import { Tabs } from '../Tabs';
import { Breadcrumbs } from '../Breadcrumbs';
import { ToggleChips } from '../ToggleChips';
import { PageHeading } from '../Surfaces';
import { Button } from '../Button';
import { CollapsiblePane } from '../CollapsiblePane';
import { SplitPane } from '../SplitPane';
import { COLLAPSE_RAIL_WIDTHS } from '../collapse';

const noop = () => {};

function ToolbarCase() {
  return (
    <Toolbar label="Run actions" visible={6} align="between" actions={[
      { label: 'Export', onSelect: noop, priority: 2 },
      { label: 'Share', onSelect: noop },
      { label: 'Duplicate', onSelect: noop },
      { label: 'Archive', onSelect: noop, priority: 1 },
      { label: 'Delete', onSelect: noop, tone: 'danger' },
      { label: 'New run', onSelect: noop, primary: true },
    ]}>
      <input aria-label="Filter runs" placeholder="Filter" style={{ width: 160, height: 28, padding: '0 8px', font: 'inherit' }} />
    </Toolbar>
  );
}

function TabsCase() {
  const [v, setV] = useState('settings');
  return (
    <Tabs label="Project" value={v} onChange={setV} overflow="menu" tabs={[
      { value: 'overview', label: 'Overview', priority: 1 },
      { value: 'runs', label: 'Runs', count: 12 },
      { value: 'datasets', label: 'Datasets' },
      { value: 'settings', label: 'Settings' },
      { value: 'members', label: 'Members' },
      { value: 'activity', label: 'Activity' },
      { value: 'billing', label: 'Billing' },
    ]} />
  );
}

function CrumbsCase() {
  return (
    <Breadcrumbs current="invoices-2026.csv" items={['Home', 'Acme', 'Payments', 'Buckets'].map((l) => ({ label: l, href: `#${l}` }))} />
  );
}

function ChipsCase() {
  const [v, setV] = useState<string[]>(['gpu']);
  return (
    <ToggleChips label="Hardware" overflow="menu" value={v} onChange={setV} onAdd={noop} addLabel="Add filter" options={[
      { value: 'cpu', label: 'CPU' }, { value: 'gpu', label: 'GPU' }, { value: 'tpu', label: 'TPU' },
      { value: 'fpga', label: 'FPGA' }, { value: 'arm', label: 'Arm', priority: 1 }, { value: 'x86', label: 'x86' },
      { value: 'spot', label: 'Spot capacity' }, { value: 'reserved', label: 'Reserved' },
    ]} />
  );
}

/* Four chips that never fold, wider together than the narrowest rows. */
function ChipsPressedCase() {
  const [v, setV] = useState<string[]>(['gpu', 'fpga', 'spot', 'reserved']);
  return (
    <ToggleChips label="Hardware" overflow="menu" value={v} onChange={setV} onAdd={noop} addLabel="Add filter" options={[
      { value: 'cpu', label: 'CPU' }, { value: 'gpu', label: 'GPU' }, { value: 'tpu', label: 'TPU' },
      { value: 'fpga', label: 'FPGA' }, { value: 'arm', label: 'Arm', priority: 1 }, { value: 'x86', label: 'x86' },
      { value: 'spot', label: 'Spot capacity' }, { value: 'reserved', label: 'Reserved' },
    ]} />
  );
}

function HeadingCase() {
  return (
    <PageHeading title="Release candidates" as="h2"
      action={<Button variant="primary">New release</Button>}
      secondary={[
        { label: 'Duplicate', onSelect: noop },
        { label: 'Export', onSelect: noop, priority: 1 },
        { label: 'Archive', onSelect: noop, tone: 'danger' },
      ]} />
  );
}

function PaneCase() {
  return (
    <CollapsiblePane label="Details" pane={<div style={{ padding: 8 }}><p>Run 4812</p><button type="button">Copy id</button></div>}>
      <div style={{ padding: 8 }}><p>The run log goes here.</p><button type="button">Retry</button></div>
    </CollapsiblePane>
  );
}

function SplitCase() {
  return (
    <div style={{ height: 160 }}>
      <SplitPane label="Preview width" paneLabel="Preview" collapseBelow={720} min={200} defaultWidth={280}
        secondary={<div style={{ padding: 8 }}><button type="button">Open preview</button></div>}>
        <div style={{ flex: 1, minWidth: 0, padding: 8 }}><button type="button">Send</button></div>
      </SplitPane>
    </div>
  );
}

/** Each case: its component and the name of what must never fold. */
export const CASES: Record<string, { el: () => ReactNode; primary: string }> = {
  toolbar: { el: () => <ToolbarCase />, primary: 'New run' },
  tabs: { el: () => <TabsCase />, primary: 'Settings' },
  breadcrumbs: { el: () => <CrumbsCase />, primary: 'invoices-2026.csv' },
  chips: { el: () => <ChipsCase />, primary: 'GPU' },
  'chips-pressed': { el: () => <ChipsPressedCase />, primary: 'Add filter' },
  heading: { el: () => <HeadingCase />, primary: 'New release' },
  pane: { el: () => <PaneCase />, primary: 'Details' },
  split: { el: () => <SplitCase />, primary: 'Send' },
};

/* The plants: what each check must catch, drawn without the kit. */
const row: CSSProperties = { display: 'flex', gap: 8, alignItems: 'center' };
const btn: CSSProperties = { height: 28, padding: '0 10px', whiteSpace: 'nowrap', font: 'inherit' };
const PLANTS: Record<string, { el: ReactNode; primary: string; catches: string }> = {
  'plant-nowrap': {
    catches: 'overflow',
    primary: 'Save',
    el: <div style={row}>{['Export', 'Share', 'Duplicate', 'Archive', 'Delete', 'Rename', 'Move', 'Copy link'].map((l) => <button key={l} type="button" style={btn}>{l}</button>)}<button type="button" style={btn}>Save</button></div>,
  },
  'plant-primary-in-menu': {
    catches: 'primary',
    primary: 'Save',
    el: <div style={row}><button type="button" style={btn}>Export</button><div role="menu" hidden><button type="button" role="menuitem">Save</button></div></div>,
  },
  'plant-squeeze': {
    catches: 'squeeze',
    primary: 'Save',
    el: <div style={{ ...row, width: 120 }}>{['Export everything', 'Share with team'].map((l) => <button key={l} type="button" data-fold-key={l} style={{ font: 'inherit', padding: '0 10px' }}>{l}</button>)}<button type="button" style={btn}>Save</button></div>,
  },
  'plant-clip': {
    catches: 'focus',
    primary: 'Run',
    el: <div style={{ ...row, overflow: 'hidden', height: 28 }}><button type="button" style={btn}>Run</button></div>,
  },
};

function Case({ name, width, children, primary, plant }: { name: string; width: number; children: ReactNode; primary: string; plant?: string }) {
  return (
    <section data-case={name} data-w={width} data-primary={primary} data-plant={plant}
      style={{ width, margin: '0 0 24px 0', padding: 0, outline: '1px dashed transparent' }}>
      {children}
    </section>
  );
}

function Page() {
  const cfg = (window as unknown as { __RAIL?: { cases?: string[]; widths?: number[]; plants?: boolean; strip?: boolean } }).__RAIL ?? {};
  const names = cfg.cases ?? Object.keys(CASES);
  const widths = cfg.widths ?? [...COLLAPSE_RAIL_WIDTHS];
  return (
    <main style={{ padding: 16, width: 1280, boxSizing: 'border-box' }}>
      {names.map((n) => widths.map((w) => <Case key={`${n}-${w}`} name={n} width={w} primary={CASES[n].primary}>{CASES[n].el()}</Case>))}
      {cfg.plants !== false && Object.entries(PLANTS).map(([n, p]) => <Case key={n} name={n} width={320} primary={p.primary} plant={p.catches}>{p.el}</Case>)}
      {cfg.strip !== false && (
        <div id="strip" style={{ width: 1200 }}>
          {['toolbar', 'tabs', 'breadcrumbs', 'chips', 'heading'].map((n) => <div key={n} data-strip={n} style={{ marginBottom: 16 }}>{CASES[n].el()}</div>)}
        </div>
      )}
    </main>
  );
}

const mount = document.getElementById('root');
if (mount) createRoot(mount).render(<Page />);
