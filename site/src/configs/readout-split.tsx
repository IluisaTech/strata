import { Button, DataTable, KeyValue, KeyValues, ReadoutSplit, StatusTag, type Column, type StatusState } from '@iluisa/strata/kit';
import { type ConfiguratorConfig } from './types';

// The demo data, written into the snippet as the same consts.
interface Node { id: string; name: string; state: StatusState; zone: string }
const nodes: Node[] = [
  { id: 'n1', name: 'gpu-node-1', state: 'running', zone: 'us-central1-b' },
  { id: 'n2', name: 'gpu-node-2', state: 'running', zone: 'us-central1-b' },
  { id: 'n3', name: 'gpu-node-3', state: 'failed', zone: 'us-central1-c' },
];
const columns: Column<Node>[] = [
  { key: 'name', header: 'Name', flex: true, render: (n) => n.name },
  { key: 'state', header: 'State', width: '8rem', render: (n) => <StatusTag state={n.state} /> },
];
// The snippet declares the row type first, then the data, as a reader writes it.
const DATA = `interface Node { id: string; name: string; state: StatusState; zone: string }
const nodes: Node[] = [
  { id: 'n1', name: 'gpu-node-1', state: 'running', zone: 'us-central1-b' },
  { id: 'n2', name: 'gpu-node-2', state: 'running', zone: 'us-central1-b' },
  { id: 'n3', name: 'gpu-node-3', state: 'failed', zone: 'us-central1-c' },
];
const columns: Column<Node>[] = [
  { key: 'name', header: 'Name', flex: true, render: (n) => n.name },
  { key: 'state', header: 'State', width: '8rem', render: (n) => <StatusTag state={n.state} /> },
];`;

const FIXED = [
  'selection="n3"',
  'tag={<StatusTag state="failed" />}',
  [
    'readout={',
    '    <KeyValues variant="rows">',
    '      <KeyValue label="Zone">us-central1-c</KeyValue>',
    '      <KeyValue label="GPUs">8</KeyValue>',
    '    </KeyValues>',
    '  }',
  ].join('\n'),
  'actions={<Button size="sm">Open node</Button>}',
  'onClose={() => {}}',
];
const CHILDREN = '  <DataTable caption="Nodes" rows={nodes} columns={columns} rowKey={(n) => n.id} selectedKey="n3" />';

export const config: ConfiguratorConfig = {
  slug: 'readout-split',
  tag: 'ReadoutSplit',
  imports: "import { Button, DataTable, KeyValue, KeyValues, ReadoutSplit, StatusTag, type Column, type StatusState } from '@iluisa/strata/kit';",
  controls: [
    { name: 'open', required: true, kind: 'boolean', default: true },
    { name: 'title', kind: 'text', default: 'gpu-node-3' },
    { name: 'scrollReadout', kind: 'boolean', default: false },
  ],
  fixed: FIXED,
  render: (v) => (
    <div className="w-full">
      <ReadoutSplit
        selection="n3"
        tag={<StatusTag state="failed" />}
        readout={<KeyValues variant="rows"><KeyValue label="Zone">us-central1-c</KeyValue><KeyValue label="GPUs">8</KeyValue></KeyValues>}
        actions={<Button size="sm">Open node</Button>}
        onClose={() => {}}
        open={v.open === true}
        title={v.title === '' ? undefined : String(v.title)}
        scrollReadout={v.scrollReadout === true}
      >
        <DataTable caption="Nodes" rows={nodes} columns={columns} rowKey={(n) => n.id} selectedKey="n3" />
      </ReadoutSplit>
    </div>
  ),
  wrap: (jsx) => `${DATA}\n\nexport default function Nodes() {\n  return (\n${jsx.replace(/\s*\/>$/, `>\n${CHILDREN}\n</ReadoutSplit>`).split('\n').map((l) => `    ${l}`).join('\n')}\n  );\n}`,
};
