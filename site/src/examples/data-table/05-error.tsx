import { DataTable } from '@iluisa/strata/kit';

type Row = { name: string };

// The same look as `state="error"` in the States matrix: the header stays,
// and the row says what failed, in the service's own words, with Retry.
export default function ErrorExample() {
  return (
    <DataTable<Row>
      caption="Buckets"
      columns={[{ key: 'name', header: 'Name', flex: true, render: (r) => r.name }]}
      rows={[]}
      rowKey={(r) => r.name}
      state="error"
      error={new Error('The storage service did not answer within 10 s (503).')}
      onRetry={() => {}}
    />
  );
}
