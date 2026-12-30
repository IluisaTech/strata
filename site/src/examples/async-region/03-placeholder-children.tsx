import { AsyncRegion, DataTable, type Column } from '@iluisa/strata/kit';

type Bucket = { name: string; size: string };

const columns: Column<Bucket>[] = [
  { key: 'name', header: 'Name', flex: true, render: (r) => r.name },
  { key: 'size', header: 'Size', width: '8rem', render: (r) => r.size },
];

// With a placeholder, the region renders its children with it while the read runs:
// the table keeps its header and draws its own placeholder rows (after the 1 s delay).
export default function PlaceholderChildren() {
  const resource = { data: undefined as Bucket[] | undefined, error: null, loading: true };
  return (
    <AsyncRegion resource={resource} label="Buckets" placeholder={[] as Bucket[]}>
      {(rows) => (
        <DataTable<Bucket>
          caption="Buckets"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.name}
          placeholderRows={3}
        />
      )}
    </AsyncRegion>
  );
}
