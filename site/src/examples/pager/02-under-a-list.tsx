import { useState } from 'react';
import { DataTable, Pager } from '@iluisa/strata/kit';

type Run = { id: number };

const RUNS: Run[] = Array.from({ length: 23 }, (_, i) => ({ id: 1200 - i }));
const PER_PAGE = 5;

export default function UnderAList() {
  const [page, setPage] = useState(1);
  const total = Math.ceil(RUNS.length / PER_PAGE);
  const shown = RUNS.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  return (
    <div className="page-content-read">
      <DataTable<Run>
        caption="Runs"
        headless
        rows={shown}
        rowKey={(r) => String(r.id)}
        columns={[{ key: 'run', header: 'Run', flex: true, render: (r) => `Run #${r.id}` }]}
      />
      <Pager page={page} totalPages={total} onChange={setPage} />
    </div>
  );
}
