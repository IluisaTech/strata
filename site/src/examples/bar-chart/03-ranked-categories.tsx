import { BarChart } from '@iluisa/strata/kit';

export default function RankedCategories() {
  return (
    <BarChart
      as="h4"
      title="Sources by type"
      orientation="horizontal"
      x={{ kind: 'category', values: ['web', 'filing', 'interview', 'other'] }}
      series={[{ id: 'n', label: 'Sources', values: [30, 12, 5, 2] }]}
    />
  );
}
