import { Button, LinkButton, List, type ListItem } from '@iluisa/strata/kit';

// Worst first: the dot's tone says how bad, the title opens the thing, the action fixes it.
const items: ListItem[] = [
  {
    id: 'invoices',
    tone: 'danger',
    title: 'invoices in prod',
    meta: 'OOMKilled 3 times in 1 h · Job · batch · Lee Wong',
    href: '#/components/attention-list',
    action: <LinkButton size="sm" href="#/components/log-view">Logs</LinkButton>,
  },
  {
    id: 'okta',
    tone: 'warning',
    title: 'okta-acme',
    meta: 'Credentials expire in 6 days · Identity provider',
    href: '#/components/attention-list',
    action: <Button size="sm">Rotate</Button>,
  },
  {
    id: 'rack',
    tone: 'warning',
    title: 'rack-07',
    meta: '1 of 16 nodes failed its health check',
    href: '#/components/attention-list',
  },
];

export default function NeedsAttention() {
  return <List label="Needs attention" preset="attention" items={items} />;
}
