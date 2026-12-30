import { List } from '@iluisa/strata/kit';

export default function PreRunChecks() {
  return (
    <div className="page-content-read">
      <List
        label="Pre-run checks"
        preset="checks"
        items={[
          {
            id: 'gpu',
            title: '20 nodes · GPU health (DCGM level 2)',
            check: 'passed',
            meta: 'node 13 failed → spare 21',
          },
          {
            id: 'fab',
            title: 'Fabric · all-reduce',
            check: 'passed',
            meta: '3.1 TB/s · expected ≥ 2.9',
          },
          {
            id: 'one',
            title: '1-node test run',
            check: 'failed',
            meta: 'out of memory at step 12',
          },
          {
            id: 'data',
            title: 'Weights and data',
            check: 'checking',
            meta: '412 of 610 GB · from peers',
          },
          { id: 'img', title: 'Image', check: 'waiting', meta: 'after the data' },
        ]}
      />
    </div>
  );
}
