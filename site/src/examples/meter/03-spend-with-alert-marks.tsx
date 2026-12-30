import { Meter } from '@iluisa/strata/kit';

export default function SpendWithAlertMarks() {
  return (
    <div className="page-content-read">
      <Meter
        label="Spend this month"
        value={286}
        max={560}
        formatValue={(n) => `$${n}`}
        valueText="$286 of $500"
        marks={[
          { value: 250, label: '50%' },
          { value: 375, label: '75%' },
          { value: 500, label: 'Limit $500', kind: 'limit' },
        ]}
      />
    </div>
  );
}
