import { useState } from 'react';
import { TimelineRows, type TimelineRow } from '@iluisa/strata/kit/datetime';

const ROWS: TimelineRow[] = [
  { id: '1', prefix: 'ENG-12', label: 'Migrate billing', start: '2026-11-09', end: '2026-12-03', done: true },
  { id: '2', prefix: 'ENG-18', label: 'Ship the importer', start: '2026-12-01', end: '2026-12-18' },
  { id: '3', prefix: 'ENG-21', label: 'Fix login on Safari', end: '2026-12-04', tone: 'danger' },
  { id: '4', prefix: 'ENG-24', label: 'Custom domains', start: '2026-12-14', end: '2027-02-12', tone: 'info' },
];

export default function APlan() {
  const [open, setOpen] = useState('');
  return (
    <div className="space-y-2">
      <TimelineRows label="Plan" rows={ROWS} from="2026-11-30" days={56} today="2026-12-02" onRowOpen={(r) => setOpen(r.label)} />
      <p className="text-sm text-ink-muted" aria-live="polite">{open && `Opened ${open}`}</p>
    </div>
  );
}
