import { Breadcrumbs, type BreadcrumbsProps } from '@iluisa/strata/kit';
import { lit, type ConfiguratorConfig, type PropValues } from './types';

const SETS: Record<string, { label: string; href: string }[]> = {
  two: [{ label: 'Code', href: '#/code' }, { label: 'payments-api', href: '#/code/payments-api' }],
  five: [
    { label: 'Infrastructure', href: '#/infra' },
    { label: 'eu-west', href: '#/infra/eu-west' },
    { label: 'cluster-a', href: '#/infra/eu-west/cluster-a' },
    { label: 'payments', href: '#/infra/eu-west/cluster-a/payments' },
    { label: 'payments-api', href: '#/infra/eu-west/cluster-a/payments/payments-api' },
  ],
};
const itemsOf = (v: PropValues) => SETS[String(v.parents)];

export const config: ConfiguratorConfig = {
  slug: 'breadcrumbs',
  tag: 'Breadcrumbs',
  imports: "import { Breadcrumbs } from '@iluisa/strata/kit';",
  controls: [
    { name: 'current', kind: 'text', default: 'Run 482', required: true },
    { name: 'overflow', kind: 'enum', options: ['menu-with-root', 'menu', 'wrap'], default: 'menu-with-root' },
    { name: 'parents', label: 'parents', kind: 'enum', options: ['two', 'five'], default: 'five', inCode: false },
  ],
  fixed: (v) => [`items={${lit(itemsOf(v))}}`],
  render: (v) => <Breadcrumbs items={itemsOf(v)} current={String(v.current)} overflow={v.overflow as BreadcrumbsProps['overflow']} />,
};
