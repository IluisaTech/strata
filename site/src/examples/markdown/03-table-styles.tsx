import { useId, useState } from 'react';
import { SegmentedControl, Switch, type TableDensity, type TableRules } from '@iluisa/strata/kit';
import { Markdown } from '@iluisa/strata/kit/markdown';

const PLAN = `| Step | Accounts | Starts | Owner |
| --- | ---: | --- | --- |
| Canary | 10% | 7 Nov | Sam |
| Half | 50% | 16 Nov | Lin |
| Everyone | 100% | 23 Nov | Ada |
`;

export default function TableStyles() {
  // The DataTable choices, for every table in the document. MarkdownEditor takes the same tableStyle.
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
      <Markdown tableStyle={{ rules, density, striped, header: tinted ? 'tinted' : 'plain' }}>{PLAN}</Markdown>
    </div>
  );
}
