import { StatTile } from '@iluisa/strata/kit';

export default function ARowOfTiles() {
  return (
    <div className="page-content-read grid grid-cols-3 gap-3">
      <StatTile label="Repositories" value="12" />
      <StatTile label="Open pulls" value="3" subtext="waiting on review" />
      <StatTile label="Failing checks" value={0} />
    </div>
  );
}
