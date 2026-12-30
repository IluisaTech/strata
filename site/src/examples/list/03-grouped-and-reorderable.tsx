import { useState } from 'react';
import { List, type ListItem } from '@iluisa/strata/kit';

const steps: ListItem[] = [
  { id: 'build', title: 'Build' },
  { id: 'scan', title: 'Scan' },
  { id: 'deploy', title: 'Deploy to staging' },
];

export default function GroupedAndReorderable() {
  const [order, setOrder] = useState(steps.map((s) => s.id));
  return (
    <div className="grid grid-cols-2 gap-x-10">
      <List
        label="Inbox"
        grouped
        items={[
          {
            id: '1',
            title: 'Review invoices #142',
            meta: 'Grace Hopper',
            group: 'Today',
            href: '#/',
          },
          { id: '2', title: 'Quota at 90%', meta: 'gpu-pool', group: 'Today', href: '#/' },
          {
            id: '3',
            title: 'Release 0.1.220 published',
            meta: 'payments',
            group: 'Earlier',
            href: '#/',
          },
        ]}
      />
      <List
        label="Pipeline order"
        reorderable
        onReorder={setOrder}
        items={order.map((id) => steps.find((s) => s.id === id)!)}
      />
    </div>
  );
}
