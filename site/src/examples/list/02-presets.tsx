import { Button, List } from '@iluisa/strata/kit';

export default function Presets() {
  return (
    <div className="grid grid-cols-2 gap-x-10 gap-y-8">
      <List
        label="Needs you"
        preset="attention"
        items={[
          {
            id: '1',
            title: 'Approve deploy to prod',
            meta: 'payments · requested by Ada',
            tone: 'warning',
            href: '#/',
            action: <Button size="sm">Review</Button>,
          },
          {
            id: '2',
            title: 'Credentials expire in 6 days',
            meta: 'registry-pull',
            tone: 'danger',
            href: '#/',
          },
          {
            id: '3',
            title: 'New member waiting',
            meta: 'lee@example.com',
            tone: 'info',
            href: '#/',
          },
        ]}
      />
      <List
        label="Checks"
        preset="checks"
        items={[
          { id: '1', title: 'Build', meta: '1 min 12 s', check: 'passed' },
          { id: '2', title: 'Secret scan', meta: '1 finding in config/prod.yaml', check: 'failed' },
          { id: '3', title: 'Licence review', meta: 'waived by Grace', check: 'waived' },
          { id: '4', title: 'Integration tests', check: 'checking' },
        ]}
      />
      <List
        label="Plan"
        preset="diff"
        items={[
          { id: '1', title: 'service/payments', meta: '3 replicas', change: 'added' },
          { id: '2', title: 'config/invoices', meta: 'memory 2Gi → 4Gi', change: 'changed' },
          { id: '3', title: 'job/nightly-export', change: 'removed' },
        ]}
      />
      <List
        label="Activity"
        preset="feed"
        items={[
          {
            id: '1',
            title: 'Pushed 3 commits to main',
            meta: 'payments',
            actor: 'Ada Lovelace',
            at: '4 min ago',
          },
          {
            id: '2',
            title: 'Opened a pull request',
            meta: 'invoices #142',
            actor: 'Grace Hopper',
            at: '1 h ago',
          },
          { id: '3', title: 'Rotated the deploy token', actor: 'Lee Wong', at: 'yesterday' },
        ]}
      />
    </div>
  );
}
