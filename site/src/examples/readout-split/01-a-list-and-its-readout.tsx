import { useState } from 'react';
import {
  Button,
  DataTable,
  KeyValue,
  KeyValues,
  ReadoutSplit,
  StatusTag,
  type StatusState,
} from '@iluisa/strata/kit';

interface Node {
  id: string;
  name: string;
  state: StatusState;
  zone: string;
  gpus: number;
}

const nodes: Node[] = [
  { id: 'n1', name: 'gpu-node-1', state: 'running', zone: 'us-central1-b', gpus: 8 },
  { id: 'n2', name: 'gpu-node-2', state: 'running', zone: 'us-central1-b', gpus: 8 },
  { id: 'n3', name: 'gpu-node-3', state: 'failed', zone: 'us-central1-c', gpus: 8 },
];

export default function AListAndItsReadout() {
  const [picked, setPicked] = useState<string | null>('n3');
  const node = nodes.find((n) => n.id === picked);
  return (
    <ReadoutSplit
      open={!!node}
      selection={picked}
      title={node?.name}
      tag={node && <StatusTag state={node.state} />}
      onClose={() => setPicked(null)}
      readout={
        node && (
          <KeyValues variant="rows">
            <KeyValue label="Zone">{node.zone}</KeyValue>
            <KeyValue label="GPUs">{node.gpus}</KeyValue>
          </KeyValues>
        )
      }
      actions={node && <Button size="sm">Open node</Button>}
    >
      <DataTable
        caption="Nodes"
        rows={nodes}
        rowKey={(n) => n.id}
        selectedKey={picked}
        onRowClick={(n) => setPicked(n.id)}
        arrowKeys
        columns={[
          { key: 'name', header: 'Name', flex: true, render: (n) => n.name },
          {
            key: 'state',
            header: 'State',
            width: '8rem',
            render: (n) => <StatusTag state={n.state} />,
          },
        ]}
      />
    </ReadoutSplit>
  );
}
