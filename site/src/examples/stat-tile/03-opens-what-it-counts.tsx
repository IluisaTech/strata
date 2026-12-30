import { StatTile } from '@iluisa/strata/kit';

export default function OpensWhatItCounts() {
  return (
    <div className="page-content-read grid grid-cols-2 gap-3">
      <StatTile
        label="Incidents open"
        value="2"
        subtext="1 since yesterday"
        onClick={() => {
          window.location.hash = '#/list';
        }}
      />
      <StatTile label="Spend this month" value={null} subtext="Not measured yet" />
    </div>
  );
}
