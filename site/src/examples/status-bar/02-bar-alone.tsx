import { StatusBar } from '@iluisa/strata/kit';

export default function BarAlone() {
  return (
    <div className="page-content-read">
      <StatusBar
        size="sm"
        legend={false}
        label="Rollout of 6 products"
        segments={[
          { state: 'up_to_date', count: 4, label: 'Up to date' },
          { state: 'blocked', count: 2, label: 'Blocked' },
        ]}
      />
    </div>
  );
}
