import { LabelChip, LabelChips } from '@iluisa/strata/kit';

export default function Labels() {
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <LabelChip name="Bug" color="red" />
        <LabelChip name="Design" color="purple" />
        <LabelChip name="Docs" color="blue" />
        <LabelChip name="Infra" color="teal" />
        <LabelChip name="Later" color="gray" />
      </div>
      <LabelChips max={2} labels={[{ name: 'Bug', color: 'red' }, { name: 'Release', color: 'orange' }, { name: 'Billing', color: 'yellow' }, { name: 'Q4', color: 'pink' }]} />
    </div>
  );
}
