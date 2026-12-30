/**
 * Gallery specimens for the environment and run pieces: an environment's
 * stages, the variables bar, the nodes readout, the attention
 * list, actor lines, the promote diff, ring and node strips, a run's logs,
 * the connect command and CNAME record, and the delete-cluster confirm.
 * The data is an example and fixed, so screenshots do not change between runs.
 *
 * Registered by `gallery.tsx` (`...ENV_ENTRIES` in `ENTRIES`).
 */
import { useState, type ReactNode } from 'react';
import type { Entry } from './gallery';
import { Button } from './Button';
import { DataTable, NameCell } from './DataTable';
import { StatusTag } from './StatusTag';
import { Well } from './Panel';
import { UnitGrid, type Unit } from './UnitGrid';
import { StageLanes, StageCard } from './StageLanes';
import { PendingChangesBar } from './PendingChangesBar';
import { ReadoutSplit } from './ReadoutSplit';
import { AttentionList } from './AttentionList';
import { ActorLine } from './ActorLine';
import { DiffRows, type DiffRow } from './DiffRows';
import { UnitStrip } from './UnitStrip';
import { LogView } from './LogView';
import { parseLogText } from './logModel';
import { CommandBlock } from './CommandBlock';
import { TypedConfirm } from './TypedConfirm';
import type { StatusState } from './status';
import { ReleaseCell, ReleaseChips, ReleaseLegend, type ReleaseState } from './ReleaseCell';
import { TimelineLanes, AttemptWaterfall, type TimelineLane } from './TimelineLanes';
import { SentenceRows, Term } from './SentenceRows';
import { WorldMap, type WorldMapPin } from './WorldMap';
import { SummaryBars } from './SummaryBars';
import { ReorderList, type ReorderItem } from './ReorderList';
import { Select } from './Field';

function Hold<T>({ initial, children }: { initial: T; children: (v: T, set: (n: T) => void) => ReactNode }) {
  const [v, setV] = useState<T>(initial);
  return <>{children(v, setV)}</>;
}

/** A fixed "now" so the actor lines read the same in every shot. */
const NOW = Date.UTC(2026, 9, 20, 14, 0);
const ago = (min: number) => NOW - min * 60_000;

// --- lanes -----------------------------------------------------------------
interface Thing { id: string; name: string; state: StatusState; meta: string }
const LANES: { id: string; label: string; items: Thing[] }[] = [
  { id: 'build', label: 'Build', items: [
    { id: 'b1', name: 'api', state: 'succeeded', meta: 'main · 3f9c2a1 · 4 min' },
    { id: 'b2', name: 'worker', state: 'failed', meta: 'main · 3f9c2a1 · Test step' },
  ] },
  { id: 'deploy', label: 'Deploy', items: [
    { id: 'd1', name: 'api', state: 'deploying', meta: '2.0.3 · 1 of 3 replicas' },
  ] },
  { id: 'serve', label: 'Serve', items: [
    { id: 's1', name: 'web', state: 'healthy', meta: '3 replicas · 41 ms p95' },
    { id: 's2', name: 'api', state: 'degraded', meta: '2 of 3 replicas ready' },
  ] },
  { id: 'jobs', label: 'Jobs', items: [] },
];

// --- readout ---------------------------------------------------------------
interface Node { id: string; name: string; state: StatusState; pool: string; gpus: Unit[] }
const gpu = (n: number, s: (i: number) => string): Unit[] => Array.from({ length: n }, (_, i) => ({ id: `g${i}`, name: `GPU ${i}`, state: s(i) }));
const NODES: Node[] = [
  { id: 'n1', name: 'node-a1', state: 'healthy', pool: 'h100-8x', gpus: gpu(8, () => 'running') },
  { id: 'n2', name: 'node-a2', state: 'degraded', pool: 'h100-8x', gpus: gpu(8, (i) => (i === 5 ? 'failed' : 'running')) },
  { id: 'n3', name: 'node-a3', state: 'starting', pool: 'h100-8x', gpus: gpu(8, () => 'starting') },
  { id: 'n4', name: 'node-b1', state: 'asleep', pool: 'l4-1x', gpus: gpu(1, () => 'empty') },
];

// --- diff ------------------------------------------------------------------
const DIFF: DiffRow[] = [
  { id: '1', change: 'new', label: 'FEATURE_SEARCH', after: 'on' },
  { id: '2', change: 'edited', label: 'Replicas', before: '2', after: '3' },
  { id: '3', change: 'edited', label: 'Image', before: 'api:2.0.2', after: 'api:2.0.3' },
  { id: '4', change: 'removed', label: 'LEGACY_AUTH', before: 'true' },
];

// --- logs ------------------------------------------------------------------
const LOG_TEXT = [
  '2026-10-20T13:58:01Z Starting server on :8080',
  '2026-10-20T13:58:02Z Connected to postgres (pool 10)',
  '2026-10-20T13:58:04Z WARN cache warm-up slower than 2 s',
  '2026-10-20T13:58:09Z GET /healthz 200 3ms',
  '2026-10-20T13:58:12Z ERROR failed to load model weights: s3://models/summarizer/shard-04 not found',
  '2026-10-20T13:58:12Z Retrying in 5 s',
  '2026-10-20T13:58:17Z GET /healthz 200 2ms',
  '2026-10-20T13:58:21Z GET /v1/chat 200 412ms',
].join('\n');
const LOG_LINES = parseLogText(LOG_TEXT).map((l, i) => ({ ...l, facets: { replica: String(i % 3) } }));

// --- releases --------------------------------------------------------------
interface Rel { v: string; msg: string; sha: string; p: [ReleaseState, ReleaseState, ReleaseState] }
const STAGES = ['dev', 'staging', 'prod'] as const;
const RELEASES: Rel[] = [
  { v: '1.8.0', msg: 'Retry card declines once', sha: '3f9c2a1', p: ['running', 'none', 'none'] },
  { v: '1.7.2', msg: 'Fix tax rounding for EU orders', sha: 'a41e0d7', p: ['before', 'running', 'waiting'] },
  { v: '1.7.1', msg: 'Faster receipt rendering', sha: '9b02c55', p: ['before', 'before', 'some'] },
  { v: '1.7.0', msg: 'Card network tokens', sha: 'c7d1e08', p: ['before', 'before', 'some'] },
  { v: '1.6.4', msg: 'Bump Go to 1.25', sha: 'e1a9f30', p: ['before', 'before', 'before'] },
];

// --- timeline --------------------------------------------------------------
const H = 3_600_000;
const T0 = Date.UTC(2026, 9, 20, 12, 0);
const WAIT_LANES: TimelineLane[] = [
  { id: 'run', label: 'running', bars: [{ id: 'r1', from: T0, to: T0 + 2.33 * H, label: 'train-classifier · stops 14:20', state: 'running' }] },
  { id: 'head', label: 'head', bars: [{ id: 'h1', from: T0 + 2.33 * H, to: T0 + 5 * H, label: 'train-summarizer · reserved 14:20', state: 'queued', word: 'Reserved', planned: true }] },
  { id: 'fill', label: 'backfill', bars: [{ id: 'b1', from: T0 + 0.67 * H, to: T0 + 1.83 * H, label: 'eval-mmlu · to 13:50', state: 'running' }] },
  { id: 'ref', label: 'refused', bars: [{ id: 'x1', from: T0 + 0.67 * H, to: T0 + 3.2 * H, label: 'sweep-lr-32 · no time limit', state: 'stopped', word: 'Refused', planned: true }] },
];
const JOB_LANES: TimelineLane[] = [
  { id: 'build', label: 'build', bars: [{ id: 'j1', from: 0, to: 94_000, label: 'build', state: 'succeeded' }] },
  { id: 'test', label: 'test', bars: [{ id: 'j2', from: 94_000, to: 260_000, label: 'test · 3 failed', state: 'failed' }] },
  { id: 'scan', label: 'scan', bars: [{ id: 'j3', from: 94_000, to: 151_000, label: 'scan', state: 'succeeded' }] },
  { id: 'publish', label: 'publish', bars: [{ id: 'j4', from: 260_000, to: 300_000, label: 'publish', state: 'deploying', live: true }] },
];

// --- priority --------------------------------------------------------------
const PRIORITY: ReorderItem[] = [
  { id: 'production', label: 'production', sub: 'Services and Machines always come first', pinned: true, pinnedNote: 'always first' },
  { id: 'ci', label: 'ci' },
  { id: 'research', label: 'research' },
  { id: 'batch', label: 'batch' },
];
const SERVING: ReorderItem[] = [
  { id: 'beta', label: 'Group beta-testers', sub: 'staging · 4.13.0-rc.2' },
  { id: 'mara', label: 'User Mara Ilves', sub: 'mara-dev · 4.13.0-dev.41' },
  { id: 'all', label: 'Everyone', sub: 'production · 4.12.0', pinned: true, pinnedNote: 'default' },
];

const MAP_PINS: WorldMapPin[] = [
  { id: 'region:us-central', label: 'Iowa', name: 'Iowa: 2 clusters, 52 services', lat: 41.26, lon: -95.86, weight: 52, state: 'healthy', stateLabel: 'Healthy', badge: 2 },
  { id: 'ctl', label: 'Control plane', name: 'Control plane: Iowa', lat: 41.26, lon: -95.86, weight: 0, state: 'healthy', stateLabel: 'Healthy', kind: 'control' },
  { id: 'region:us-west', label: 'Denver', name: 'Denver: 2 clusters, 6 services (1 not reporting)', lat: 39.74, lon: -104.99, weight: 6, state: 'attention', stateLabel: '1 not reporting', badge: 2 },
  { id: 'region:eu-central', label: 'Frankfurt', name: 'Frankfurt: 1 cluster, 0 services', lat: 50.11, lon: 8.68, weight: 1, state: 'asleep', stateLabel: 'Asleep' },
];

export const ENV_ENTRIES: Entry[] = [
  {
    name: 'StageLanes',
    when: 'An environment\'s things by stage, worst first in each lane.',
    specimens: [
      { label: 'build · deploy · serve, empty jobs lane hidden', node: (
        <Hold<string | null> initial="s2">{(sel, set) => (
          <StageLanes
            label="Environment production"
            lanes={LANES}
            itemKey={(t) => t.id}
            stateOf={(t) => t.state}
            renderCard={(t) => (
              <StageCard title={t.name} state={t.state} meta={t.meta} selected={sel === t.id} onSelect={() => set(t.id)} />
            )}
          />
        )}</Hold>
      ) },
      { label: 'an empty lane kept', node: (
        <StageLanes
          label="Environment staging"
          lanes={[LANES[0], { id: 'jobs', label: 'Jobs', items: [] }]}
          itemKey={(t) => t.id}
          stateOf={(t) => t.state}
          keepEmpty
          empty="No jobs in staging."
          renderCard={(t) => <StageCard title={t.name} state={t.state} meta={t.meta} href="#" />}
        />
      ) },
    ],
  },
  {
    name: 'PendingChangesBar',
    when: 'Edits that are not applied yet, with Discard and the apply verb.',
    specimens: [
      { label: 'variables: two edited rows', node: (
        <Hold<string[]> initial={['DATABASE_URL', 'LOG_LEVEL']}>{(edited, set) => (
          <div className="grid gap-3">
            <DataTable
              caption="Variables"
              rows={[{ k: 'DATABASE_URL', v: 'postgres://db.internal/app' }, { k: 'LOG_LEVEL', v: 'debug' }, { k: 'REGION', v: 'us-east' }]}
              rowKey={(r) => r.k}
              editedKeys={edited}
              columns={[
                { key: 'k', header: 'Name', mono: true, width: '14rem', render: (r) => r.k },
                { key: 'v', header: 'Value', flex: true, mono: true, muted: true, render: (r) => r.v },
              ]}
            />
            <PendingChangesBar count={edited.length} noun={['variable', 'variables']} primaryLabel="Apply and restart" onPrimary={() => set([])} onDiscard={() => set([])} />
          </div>
        )}</Hold>
      ) },
      { label: 'applying', node: <PendingChangesBar count={1} primaryLabel="Save" onPrimary={() => {}} onDiscard={() => {}} busy /> },
      { label: 'failed', node: <PendingChangesBar count={3} primaryLabel="Apply and restart" onPrimary={() => {}} onDiscard={() => {}} error="The restart did not finish: api-7f9 did not become ready in 5 minutes." /> },
    ],
  },
  {
    name: 'ReadoutSplit',
    when: 'A list with the chosen row read out beside it; ↑ and ↓ walk the rows.',
    specimens: [
      { label: 'nodes with a readout (click a row, then use the arrow keys)', node: (
        <Hold<string | null> initial="n2">{(sel, set) => {
          const n = NODES.find((x) => x.id === sel);
          return (
            <ReadoutSplit
              open={!!n}
              title={n?.name}
              tag={n && <StatusTag state={n.state} />}
              status={n?.pool}
              onClose={() => set(null)}
              readout={n && (
                <Well>
                  <UnitGrid label={`GPUs on ${n.name}`} units={n.gpus} size="cell" />
                </Well>
              )}
              actions={n && <Button size="sm">Drain</Button>}
            >
              <DataTable
                caption="Nodes"
                rows={NODES}
                rowKey={(r) => r.id}
                selectedKey={sel}
                onRowClick={(r) => set(r.id)}
                arrowKeys
                columns={[
                  { key: 'name', header: 'Node', flex: true, render: (r) => <NameCell name={r.name} sub={r.pool} /> },
                  { key: 'state', header: 'State', width: '9rem', render: (r) => <StatusTag state={r.state} /> },
                ]}
              />
            </ReadoutSplit>
          );
        }}</Hold>
      ) },
    ],
  },
  {
    name: 'AttentionList',
    when: 'What needs a person, one row each, with the action that clears it.',
    specimens: [
      { label: 'two rows; Approve clears its row', node: (
        <AttentionList items={[
          { id: 'a1', state: 'failed', title: 'rack-07 stopped reporting', detail: 'Not reporting · 14 min', source: 'Clusters', action: { label: 'Open cluster', href: '#' } },
          { id: 'a2', state: 'waiting-for-approval', title: 'Promote api 2.0.3 to production', detail: '3 changes', source: 'Products', action: { label: 'Approve', onClick: () => true } },
          { id: 'a3', state: 'degraded', title: 'api: 2 of 3 replicas ready', source: 'production', action: { label: 'Open logs', href: '#' } },
        ]} />
      ) },
      { label: 'empty', node: <AttentionList items={[]} empty={<p className="text-sm text-ink-muted">Nothing needs a look.</p>} /> },
    ],
  },
  {
    name: 'ActorLine',
    when: 'Who did something: the agent, for whom, and when.',
    specimens: [
      { label: 'caption: agent for a person', node: <ActorLine verb="Deployed" actor={{ agent: 'Build CI', agentDetail: 'evals.yml', person: 'Lee Wong' }} when={ago(4)} /> },
      { label: 'caption: a schedule', node: <ActorLine verb="Promoted" actor={{ schedule: 'nightly' }} when={ago(600)} /> },
      { label: 'by column', node: <ActorLine variant="by" actor={{ agent: 'Assistant', person: 'Ana Ruiz' }} /> },
    ],
  },
  {
    name: 'DiffRows',
    when: 'What an apply or a promote will change, before it runs.',
    specimens: [
      { label: 'promote api 2.0.2 → 2.0.3', node: <DiffRows label="Changes to production" rows={DIFF} summary /> },
      { label: 'no changes', node: <DiffRows label="Changes to staging" rows={[]} summary /> },
    ],
  },
  {
    name: 'UnitStrip',
    when: 'One row of units with a label and its status: a ring, a cluster\'s nodes.',
    specimens: [
      { label: 'release rings', node: (
        <div className="grid gap-2">
          <UnitStrip label="Ring 1" sub="canary" units={gpu(1, () => 'healthy')} status={<StatusTag state="healthy" />} />
          <UnitStrip label="Ring 2" sub="us-east clusters" units={gpu(6, (i) => (i < 3 ? 'healthy' : i < 5 ? 'deploying' : 'empty'))} status={<StatusTag state="deploying" label="Installing" />} />
          <UnitStrip label="Ring 3" sub="customers" units={gpu(12, () => 'empty')} status={<span className="text-ink-muted">Waits for ring 2</span>} />
        </div>
      ) },
      { label: 'a cluster\'s nodes, with overflow', node: (
        <UnitStrip label="rack-07" sub="40 nodes" max={32} units={Array.from({ length: 40 }, (_, i) => ({ id: `n${i}`, name: `Node ${i}`, state: i === 7 ? 'failed' : i === 12 ? 'not-reporting' : i > 35 ? 'other' : 'running' }))} status={<StatusTag state="degraded" />} />
      ) },
    ],
  },
  {
    name: 'LogView',
    when: 'A run\'s, a build\'s or an app\'s logs: live or a range, first error pinned.',
    specimens: [
      { label: 'live, with replica chips', node: (
        <Hold<'live' | 'hour' | 'range'> initial="live">{(m, set) => (
          <LogView
            label="Logs for api"
            lines={LOG_LINES}
            live={m === 'live'}
            streaming
            modes={[{ value: 'live', label: 'Live' }, { value: 'hour', label: 'Last hour' }, { value: 'range', label: 'Range…' }]}
            mode={m}
            onModeChange={set}
            facets={[{ key: 'replica', label: 'Replica', values: ['0', '1', '2'].map((v) => ({ value: v, label: `Replica ${v}` })) }]}
            actions={<Button size="sm" variant="ghost">Download</Button>}
          />
        )}</Hold>
      ) },
      { label: 'waiting for output', node: <LogView label="Logs for worker" lines={[]} live streaming={false} /> },
      { label: 'failed', node: <LogView label="Logs for web" lines={[]} error={new Error('The log store did not answer.')} onRetry={() => {}} /> },
    ],
  },
  {
    name: 'CommandBlock',
    when: 'A command or a DNS record to copy, as the server wrote it.',
    specimens: [
      { label: 'connect a cluster', node: (
        <CommandBlock
          label="Run this where kubectl reaches the cluster"
          command={'helm install agent oci://registry.example.com/charts/agent \\\n  --namespace agent-system --create-namespace \\\n  --set join.token=<shown once>'}
          download={{ label: 'Download join file', href: '#', filename: 'join.yaml' }}
          note="The join file works once, for 1 hour."
        />
      ) },
      { label: 'copy in the corner', node: (
        <CommandBlock
          label="Clone the repository"
          command="git clone https://git.example.com/acme/payments-service.git"
          copy="corner"
          copyWhat="the clone command"
          wrap="words"
        />
      ) },
      { label: 'a CNAME record', node: (
        <CommandBlock label="Add this record at your DNS provider" record={{ type: 'CNAME', name: 'shop', value: 's-7f3a.edge.example.com' }} note="Checks every minute; usually live within 10 minutes." />
      ) },
    ],
  },
  {
    name: 'TypedConfirm',
    when: 'Deleting or isolating something other people depend on.',
    specimens: [
      { label: 'delete a launched cluster', node: (
        <Hold<boolean> initial={false}>{(open, set) => (
          <>
            <Button variant="danger" onClick={() => set(true)}>Delete cluster</Button>
            <TypedConfirm
              open={open}
              title="Delete rack-07?"
              name="rack-07"
              body="Its 40 nodes are released and the 6 workloads on it stop. This cannot be undone."
              confirmLabel="Delete cluster"
              onConfirm={() => set(false)}
              onCancel={() => set(false)}
            />
          </>
        )}</Hold>
      ) },
    ],
  },
  {
    name: 'ReleaseCell',
    when: 'Where a release is per stage, in the All releases matrix; an environment card\'s version chips.',
    specimens: [
      { label: 'all releases: a pip per stage, a selectable row per release', node: (
        <Hold<string | null> initial="1.7.2">{(sel, set) => (
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
            <DataTable
              caption="Releases"
              rows={RELEASES}
              rowKey={(r) => r.v}
              selectedKey={sel}
              onRowClick={(r) => set(r.v)}
              arrowKeys
              columns={[
                { key: 'v', header: 'Version', width: '5rem', render: (r) => <span className="font-semibold tabular-nums">{r.v}</span> },
                { key: 'msg', header: 'Change', flex: true, render: (r) => <NameCell name={r.msg} sub={r.sha} /> },
                ...STAGES.map((st, k) => ({
                  key: st, header: st, width: '5.5rem', render: (r: Rel) => <ReleaseCell state={r.p[k]} stage={st} />,
                })),
              ]}
            />
            <ReleaseLegend />
          </div>
        )}</Hold>
      ) },
      { label: 'every state', node: (
        <div className="grid max-w-md grid-cols-3 gap-2 sm:grid-cols-6">
          {(['running', 'some', 'waiting', 'promoting', 'before', 'none'] as ReleaseState[]).map((s) => <ReleaseCell key={s} state={s} stage="prod" />)}
        </div>
      ) },
      { label: 'version chips on an environment card', node: (
        <div className="grid gap-1.5">
          <ReleaseChips label="Versions in staging" releases={[{ name: 'payments', version: '1.3.2' }, { name: 'invoices', version: '2.0.4', state: 'waiting' }, { name: 'web-portal', version: '0.9.0' }]} />
          <ReleaseChips label="Versions in dev" releases={[{ name: 'checkout-api', version: '1.4.0', state: 'promoting' }]} />
        </div>
      ) },
    ],
  },
  {
    name: 'TimelineLanes',
    when: 'A few lanes of spans over time: what runs, what is reserved, what backfills; a run\'s jobs; a request\'s attempts.',
    specimens: [
      { label: 'waiting: reserved start and backfill', node: (
        <TimelineLanes
          title="us-central1 · 8 × H100 · next 6 hours"
          lanes={WAIT_LANES}
          domain={[T0, T0 + 5.5 * H]}
          timeZone="UTC"
          lines={[{ at: T0 + 0.5 * H, label: 'now', kind: 'now' }, { at: T0 + 2.33 * H, label: '14:20', kind: 'reserved', name: 'Reserved start for train-summarizer' }]}
        />
      ) },
      { label: 'a CI run\'s jobs, selectable', node: (
        <Hold<string | null> initial="j2">{(sel, set) => (
          <TimelineLanes title="Jobs in run 412" x="elapsed" lanes={JOB_LANES} onSelect={(b) => set(b.id)} selectedId={sel} />
        )}</Hold>
      ) },
      { label: 'attempt waterfall', node: (
        <AttemptWaterfall attempts={[
          { id: 'a1', provider: 'anthropic', startMs: 0, durationMs: 420, status: 429 },
          { id: 'a2', provider: 'bedrock', startMs: 450, durationMs: 1300, status: 503 },
          { id: 'a3', provider: 'vertex', startMs: 1800, durationMs: 2350, status: 200 },
        ]} />
      ) },
    ],
  },
  {
    name: 'SentenceRows',
    when: 'Rules read as sentences, with Edit turning them into fields and a preview of what changes.',
    specimens: [
      { label: 'access rules, editing, with the impact preview', node: (
        <Hold<string> initial="all">{(who, set) => (
          <SentenceRows
            label="Access rules"
            editing
            editedKeys={who === 'eng' ? [] : ['r1']}
            rows={[
              { id: 'r1', name: 'rule 1', sentence: <><Term>Engineering</Term> → <Term>grafana</Term> · 443 · when the device passes checks</>, fields: (
                <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
                  <Select aria-label="Who" value={who} onChange={(e) => set(e.target.value)} containerClassName="w-auto" compact>
                    <option value="eng">Engineering</option><option value="all">Everyone in Acme</option><option value="ctr">Contractors</option>
                  </Select>
                  → <Term>grafana</Term> · 443 · when the device passes checks
                </div>
              ) },
              { id: 'r2', sentence: <><Term>Finance</Term> → <Term>billing-db</Term> · 5432 · when the device passes checks</> },
              { id: 'r3', sentence: <><Term>storefront (prod-us)</Term> → <Term>Lisbon office</Term> · 1433</>, meta: <ActorLine verb="Added" actor={{ agent: 'Assistant', person: 'Mara Okafor' }} when={ago(2880)} /> },
            ]}
            preview={who === 'eng'
              ? <span className="text-ink-muted">No change from the published rules.</span>
              : <>
                <span>+{who === 'all' ? 41 : 6} people gain grafana</span>
                <span>−12 people in Engineering lose grafana</span>
              </>}
          />
        )}</Hold>
      ) },
      { label: 'stages, one at a time', node: (
        <Hold<string | undefined> initial={undefined}>{(ed, set) => (
          <SentenceRows
            label="Stages"
            editing={ed}
            onEditRow={set}
            rows={[
              { id: 'dev', name: 'dev', sentence: <><Term>dev</Term> gets every release from main</> },
              { id: 'staging', name: 'staging', sentence: <><Term>staging</Term> moves on when checks pass · 1&nbsp;h after dev</>, fields: <p className="text-sm text-ink-muted">Fields for staging</p> },
              { id: 'prod', name: 'prod', sentence: <><Term>prod</Term> moves on when approved by <Term>Payments leads</Term> · canary 10% → 50% → all</>, fields: (
                <div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => set(undefined)}>Cancel</Button><Button size="sm" onClick={() => set(undefined)}>Save stage</Button></div>
              ) },
            ]}
          />
        )}</Hold>
      ) },
    ],
  },
  {
    name: 'ReorderList',
    when: 'An order a person sets: environment priority, first-match rules.',
    specimens: [
      { label: 'priority: production pinned first, ci moved (Alt+↑ / Alt+↓ on a row)', node: (
        <Hold<ReorderItem[]> initial={[PRIORITY[0], PRIORITY[2], PRIORITY[1], PRIORITY[3]]}>{(items, set) => (
          <div className="grid max-w-md gap-3">
            <ReorderList label="Environment priority" items={items} onChange={set} savedOrder={PRIORITY.map((p) => p.id)} />
            <PendingChangesBar count={items.filter((it, i) => PRIORITY[i].id !== it.id).length} noun={['move', 'moves']} primaryLabel="Save order" onPrimary={() => set(PRIORITY)} onDiscard={() => set(PRIORITY)} />
          </div>
        )}</Hold>
      ) },
      { label: 'serving rules: first match wins, the default pinned last', node: (
        <Hold<ReorderItem[]> initial={SERVING}>{(items, set) => (
          <div className="max-w-md"><ReorderList label="Serving rules" items={items} onChange={set} /></div>
        )}</Hold>
      ) },
    ],
  },
  {
    name: 'WorldMap key',
    when: 'Under a fleet or a region picker: what the dots, the ring and the diamond mean, and how size is read. A control-plane diamond on a cluster\'s place steps aside.',
    specimens: [
      { label: 'the fleet map: states with counts, the control plane, a note on size', node: (
        <div className="max-w-3xl">
          <WorldMap label="Fleet" pins={MAP_PINS} legend={[
            { key: 'healthy', label: 'Healthy', count: 1, state: 'healthy' },
            { key: 'attention', label: 'Needs attention', count: 1, state: 'attention' },
            { key: 'asleep', label: 'Asleep', count: 1, state: 'asleep' },
            { key: 'control', label: 'Control plane', swatch: 'control' },
          ]} legendNote="Size follows services" />
        </div>
      ) },
    ],
  },
  {
    name: 'SummaryBars',
    when: 'Under a column\'s header in a data view: press a range or a value to filter every row by it; press it again to clear.',
    specimens: [
      { label: 'a histogram and a share bar; the pressed bin is ink', node: (
        <Hold<string | null> initial="20">{(sel, set) => (
          <div className="flex items-start gap-8 text-xs text-ink-muted">
            <div className="space-y-1">
              <div>duration_ms</div>
              <SummaryBars label="duration_ms: filter by range" onPick={(k) => set(sel === k ? null : k)}
                bins={[0, 10, 20, 30, 40, 50, 60, 70].map((lo, i) => ({ key: String(lo), label: `${lo}–${lo + 10}`, size: [40, 180, 412, 260, 120, 60, 12, 0][i], count: `${[40, 180, 412, 260, 120, 60, 12, 0][i]} rows`, pressed: sel === String(lo) }))} />
            </div>
            <div className="space-y-1">
              <div>region</div>
              <SummaryBars orientation="share" label="region: filter by value" onPick={(k) => set(sel === k ? null : k)}
                bins={[{ key: 'eu-west', label: 'eu-west', size: 62 }, { key: 'us-east', label: 'us-east', size: 30 }, { key: 'empty', label: 'empty', size: 8 }].map((b) => ({ ...b, count: `${b.size}%`, pressed: sel === b.key }))} />
            </div>
          </div>
        )}</Hold>
      ) },
    ],
  },
];
