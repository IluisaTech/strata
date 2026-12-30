import { StatTile } from '@iluisa/strata/kit';

export default function SmallWithUnitAndTone() {
  return (
    <div className="grid grid-cols-3 gap-3">
      <StatTile size="sm" label="In / out price" value="$10.00 / $50.00" unit="per 1M" />
      <StatTile size="sm" label="Uptime, 3 days" value="99.91%" tone="success" />
      <StatTile
        size="sm"
        label="Without routing"
        value="93.4%"
        tone="danger"
        subtext="Every attempt on its own"
      />
    </div>
  );
}
