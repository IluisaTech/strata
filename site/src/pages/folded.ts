import { DEPRECATIONS, type Deprecation } from '@iluisa/strata/kit';
import { ENTRIES } from '../registry';

/** One folded name: what it was, what replaces it and the page that documents the replacement. */
export interface FoldedRow {
  name: string;
  use: string;
  note?: string;
  /** The replacement's page. */
  to?: string;
  /** The folded name's own page, when the site still keeps one (its export still works). */
  page?: string;
}

/** The component a replacement names: its first export-shaped word (`Surface frame="none"` → Surface). */
function replacementSlug(d: Deprecation): string | undefined {
  const first = /\b([A-Z][A-Za-z]+)\b/.exec(d.use)?.[1];
  if (!first) return undefined;
  // `KeyValue span="full"` names one row of KeyValues: the plural is the page.
  return [first, `${first}s`].map((n) => ENTRIES.find((e) => e.name === n && !e.deprecated)?.slug).find(Boolean);
}

/**
 * Each folded name's move as real code: the old call with its own props, and
 * the new call those props become. The free names (`rows`, `close`) are the
 * reader's own.
 */
const MOVES: Record<string, [before: string, after: string]> = {
  EmptyState: ['<EmptyState message="No buckets yet." hint="Buckets hold this organization\'s objects." action={<Button>Create bucket</Button>} />', '<StateMessage kind="empty" what="No buckets yet." why="Buckets hold this organization\'s objects." action={<Button>Create bucket</Button>} />'],
  NotAvailable: ['<NotAvailable feature="Backups" gate={gate} />', '<StateMessage kind="unconfigured" feature="Backups" gate={gate} />'],
  UnconfiguredState: ['<UnconfiguredState title="Backups are not set up." what="Nothing is copied off-site." who="An owner can turn them on." />', '<StateMessage kind="unconfigured" what="Backups are not set up." why="Nothing is copied off-site." who="An owner can turn them on." />'],
  Skeleton: ["{rows ? <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} /> : <Skeleton />}", "<DataTable columns={columns} rows={rows ?? []} rowKey={(r) => r.id} state={rows ? 'ready' : 'loading'} />"],
  Card: ['<Card>{children}</Card>', '<Surface frame="none">{children}</Surface>'],
  Panel: ['<Panel title="Placement" tag={<StatusTag state="ready" />} actions={actions}>{children}</Panel>', '<Surface title="Placement" status={<StatusTag state="ready" />} actions={actions}>{children}</Surface>'],
  Well: ['<Well label="Preview">{children}</Well>', '<Surface frame="sunken" label="Preview">{children}</Surface>'],
  SectionCard: ['<SectionCard id="access" title="Access" description="Who can open this bucket." action={<Button>Invite</Button>}>{children}</SectionCard>', '<Surface id="access" title="Access" description="Who can open this bucket." actions={<Button>Invite</Button>}>{children}</Surface>'],
  ChartCard: ['<ChartCard title="Requests">{() => <LineChart title="Requests" series={series} />}</ChartCard>', '<Surface title="Requests" actions={<Button onClick={expand}>Expand</Button>}><LineChart title="Requests" hideTitle series={series} /></Surface>'],
  ClickableCard: ['<ClickableCard onClick={open} selected={picked} density="row">prod</ClickableCard>', '<Surface onClick={open} selected={picked} density="row">prod</Surface>'],
  ResourceCard: ['<ResourceCard title="payments" href="/apps/payments" status={<StatusTag state="running" />} summary="3 replicas" />', '<Surface href="/apps/payments" title="payments" status={<StatusTag state="running" />}>3 replicas</Surface>'],
  SectionTitle: ['<SectionTitle title="Members" action={<Button>Invite</Button>} />', '<Section title="Members" actions={<Button>Invite</Button>}>{children}</Section>'],
  DetailSection: ['<DetailSection title="Details" ruled action={edit}>{children}</DetailSection>', '<Section title="Details" ruled actions={edit}>{children}</Section>'],
  AttentionList: ['<AttentionList title="Needs you" items={items} />', '<List preset="attention" label="Needs you" items={items} />'],
  CheckList: ['<CheckList label="Checks" items={checks} />', '<List preset="checks" label="Checks" items={checks} />'],
  OfferList: ['<OfferList label="Plans" offers={offers} />', '<List label="Plans" items={offers} />'],
  DiffRows: ['<DiffRows label="Changes" rows={rows} />', '<List preset="diff" label="Changes" items={rows} />'],
  ReorderList: ['<ReorderList label="Order" items={items} onChange={setItems} />', '<List label="Order" items={items} reorderable onReorder={setOrder} />'],
  TableFrame: ['<TableFrame label="Nodes"><table>{/* hand-built rows */}</table></TableFrame>', '<DataTable caption="Nodes" columns={columns} rows={rows} rowKey={(r) => r.id} />'],
  DetailGrid: ['<DetailGrid>{facts}</DetailGrid>', '<KeyValues variant="grid">{facts}</KeyValues>'],
  DetailGridFull: ['<DetailGridFull>{notes}</DetailGridFull>', '<KeyValue label="Notes" span="full">{notes}</KeyValue>'],
  SentenceRows: ['<SentenceRows label="Rules" rows={rows} />', '<KeyValues variant="sentence">{rows.map((r) => <KeyValue key={r.id} label={r.label}>{r.value}</KeyValue>)}</KeyValues>'],
  Term: ['<Term>{children}</Term>', '<KeyValues variant="sentence">{children}</KeyValues>'],
  TransferProgress: ['<TransferProgress state={upload} name="model.bin" />', '<Progress label="model.bin" value={upload.percent} eta="2 min left" />'],
  Modal: ['<Modal open={open} title="Rename" onClose={close}>{form}</Modal>', '<Dialog kind="form" open={open} title="Rename" onClose={close}>{form}</Dialog>'],
  TypedConfirm: ['<TypedConfirm open={open} title="Delete bucket?" name="assets" confirmLabel="Delete bucket" onConfirm={remove} onCancel={close} />', '<Dialog kind="confirm" open={open} title="Delete bucket?" requireText="assets" confirmLabel="Delete bucket" onConfirm={remove} onClose={close} />'],
  SidePanel: ['<SidePanel open={open} title="Run" width="lg" onClose={close}>{children}</SidePanel>', '<Drawer open={open} title="Run" size="lg" onClose={close}>{children}</Drawer>'],
  MenuButton: ['<MenuButton label="Actions">{(close) => <MenuItem onSelect={() => { rename(); close(); }}>Rename</MenuItem>}</MenuButton>', "<Menu label=\"Actions\" items={[{ label: 'Rename', onSelect: rename }]} />"],
  PageActions: ["<PageActions primary={<Button variant=\"primary\" onClick={deploy}>Deploy</Button>} secondary={[{ label: 'Export', onSelect: exportAll }]} />", "<Toolbar label=\"Page actions\" actions={[{ label: 'Deploy', onSelect: deploy, primary: true }, { label: 'Export', onSelect: exportAll }]} />"],
  CopyCommandButton: ['<CopyCommandButton text="acme login" />', '<CopyButton variant="text" value="acme login" />'],
};

/** Every name `DEPRECATIONS` folds, in its order (by step), with the page that replaces it. */
export const FOLDED_ROWS: FoldedRow[] = Object.entries(DEPRECATIONS).map(([name, d]) => ({
  name,
  use: d.use,
  note: d.note,
  to: replacementSlug(d),
  page: ENTRIES.find((e) => e.name === name)?.slug,
}));

const KIT = '@iluisa/strata/kit';
/** The kit names a line uses, as one import. */
const importFor = (code: string) => {
  const names = [...new Set([...code.matchAll(/<([A-Z]\w*)/g)].map((m) => m[1]))].sort();
  return `import { ${names.join(', ')} } from '${KIT}';`;
};

/**
 * One element over 80 characters puts each top-level attribute on its own
 * line, so the move reads without scrolling sideways.
 */
export function formatJsx(code: string): string {
  if (code.length <= 80 || !code.startsWith('<')) return code;
  const tag = /^<([\w.]+)/.exec(code)![1];
  let i = tag.length + 1;
  let depth = 0;
  let q: string | null = null;
  const attrs: string[] = [];
  let cur = '';
  for (; i < code.length; i++) {
    const ch = code[i];
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if ((ch === '"' || ch === "'") && depth === 0) { q = ch; cur += ch; continue; }
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    if (depth === 0 && (ch === '>' || (ch === '/' && code[i + 1] === '>'))) break;
    if (depth === 0 && ch === ' ') { if (cur) attrs.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur) attrs.push(cur);
  const rest = code.slice(i);
  return `<${tag}\n${attrs.map((a) => `  ${a}`).join('\n')}\n${rest.startsWith('/>') ? '/>' : `>${rest.slice(1)}`}`;
}

/** The old call, with its import. */
export function beforeCode(row: FoldedRow): string {
  const code = MOVES[row.name]?.[0] ?? `<${row.name} />`;
  return `${importFor(code)}\n\n${formatJsx(code)}`;
}

/** The new call those props become, with its import. */
export function afterCode(row: FoldedRow): string {
  const code = MOVES[row.name]?.[1] ?? `<${row.use.split(' ')[0]} />`;
  return `${importFor(code)}\n\n${formatJsx(code)}`;
}

/** Every folded name has a written move. */
export const MOVE_NAMES = Object.keys(MOVES);
