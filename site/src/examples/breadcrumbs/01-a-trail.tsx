import { Breadcrumbs } from '@iluisa/strata/kit';

export default function ATrail() {
  return (
    <Breadcrumbs
      items={[
        { label: 'Code', href: '#/code' },
        { label: 'payments-api', href: '#/code/payments-api' },
      ]}
      current="Run 482"
    />
  );
}
