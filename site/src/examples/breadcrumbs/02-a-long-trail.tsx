import { Breadcrumbs } from '@iluisa/strata/kit';

const ITEMS = [
  { label: 'Infrastructure', href: '#/infra' },
  { label: 'eu-west', href: '#/infra/eu-west' },
  { label: 'cluster-a', href: '#/infra/eu-west/cluster-a' },
  { label: 'payments', href: '#/infra/eu-west/cluster-a/payments' },
  { label: 'payments-api', href: '#/infra/eu-west/cluster-a/payments/payments-api' },
];

export default function ALongTrail() {
  return (
    <div className="grid gap-4">
      <Breadcrumbs items={ITEMS} current="Instance 3" />
      <Breadcrumbs items={ITEMS} current="Instance 3" overflow="wrap" label="Breadcrumb, every level" />
    </div>
  );
}
