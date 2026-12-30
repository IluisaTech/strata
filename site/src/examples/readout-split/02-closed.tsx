import { DataTable, ReadoutSplit } from '@iluisa/strata/kit';

const members = [
  { id: 'lee', name: 'Lee Wong', role: 'Owner' },
  { id: 'ana', name: 'Ana Ruiz', role: 'Member' },
];

export default function Closed() {
  return (
    <ReadoutSplit open={false} label="Member">
      <DataTable
        caption="Members"
        rows={members}
        rowKey={(m) => m.id}
        onRowClick={() => {}}
        columns={[
          { key: 'name', header: 'Name', flex: true, render: (m) => m.name },
          { key: 'role', header: 'Role', width: '8rem', render: (m) => m.role },
        ]}
      />
    </ReadoutSplit>
  );
}
