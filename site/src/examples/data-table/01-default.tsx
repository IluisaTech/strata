import { DataTable, NameCell, StatusTag } from '@iluisa/strata/kit';

type Service = {
  name: string;
  env: string;
  state: 'ready' | 'pending' | 'failed';
  replicas: number;
};

const rows: Service[] = [
  { name: 'payments', env: 'prod', state: 'ready', replicas: 3 },
  { name: 'invoices', env: 'prod', state: 'pending', replicas: 2 },
  { name: 'notifier', env: 'staging', state: 'failed', replicas: 1 },
];

export default function Default() {
  return (
    <DataTable<Service>
      caption="Services"
      rows={rows}
      rowKey={(r) => r.name}
      columns={[
        {
          key: 'name',
          header: 'Name',
          flex: true,
          render: (r) => <NameCell name={r.name} sub={r.env} />,
        },
        {
          key: 'state',
          header: 'State',
          width: '9rem',
          render: (r) => <StatusTag state={r.state} />,
        },
        {
          key: 'replicas',
          header: 'Replicas',
          width: '6rem',
          align: 'right',
          render: (r) => r.replicas,
        },
      ]}
    />
  );
}
