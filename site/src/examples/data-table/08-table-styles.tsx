import { useId, useState } from 'react';
import { DataTable, SegmentedControl, Switch, type Column, type TableDensity, type TableRules } from '@iluisa/strata/kit';

type Region = { id: string; region: string; nodes: number; gpus: number; used: string; cost: string };

const ROWS: Region[] = [
  { id: 'use1', region: 'us-east-1', nodes: 24, gpus: 96, used: '81%', cost: '$41,280' },
  { id: 'usw2', region: 'us-west-2', nodes: 18, gpus: 72, used: '64%', cost: '$30,960' },
  { id: 'euw1', region: 'eu-west-1', nodes: 12, gpus: 48, used: '92%', cost: '$22,176' },
  { id: 'euc1', region: 'eu-central-1', nodes: 8, gpus: 32, used: '47%', cost: '$14,784' },
  { id: 'apne1', region: 'ap-northeast-1', nodes: 6, gpus: 24, used: '58%', cost: '$11,520' },
];

const COLUMNS: Column<Region>[] = [
  { key: 'region', header: 'Region', flex: true, render: (r) => r.region },
  { key: 'nodes', header: 'Nodes', width: '6rem', align: 'right', render: (r) => r.nodes },
  { key: 'gpus', header: 'GPUs', width: '6rem', align: 'right', render: (r) => r.gpus },
  { key: 'used', header: 'Used', width: '6rem', align: 'right', render: (r) => r.used },
  { key: 'cost', header: 'Cost this month', width: '10rem', align: 'right', render: (r) => r.cost },
];

export default function TableStyles() {
  // One look, four choices; the same set on Markdown and the editor (`tableStyle`).
  const [rules, setRules] = useState<TableRules>('rows');
  const [density, setDensity] = useState<TableDensity>('default');
  const [striped, setStriped] = useState(false);
  const [tinted, setTinted] = useState(false);
  const id = useId();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <span className="flex items-center gap-2"><span id={`${id}-lines`} className="text-sm text-ink-muted">Lines</span><SegmentedControl labelledBy={`${id}-lines`} value={rules} onChange={setRules} segments={[{ value: 'rows', label: 'Rows' }, { value: 'grid', label: 'Grid' }, { value: 'none', label: 'None' }]} /></span>
        <span className="flex items-center gap-2"><span id={`${id}-density`} className="text-sm text-ink-muted">Density</span><SegmentedControl labelledBy={`${id}-density`} value={density} onChange={setDensity} segments={[{ value: 'compact', label: 'Compact' }, { value: 'default', label: 'Default' }, { value: 'comfortable', label: 'Comfortable' }]} /></span>
        <Switch label="Striped" checked={striped} onChange={setStriped} />
        <Switch label="Tinted header" checked={tinted} onChange={setTinted} />
      </div>
      <DataTable
        caption="GPU capacity by region"
        columns={COLUMNS}
        rows={ROWS}
        rowKey={(r) => r.id}
        rules={rules}
        density={density}
        striped={striped}
        header={tinted ? 'tinted' : 'plain'}
      />
    </div>
  );
}
