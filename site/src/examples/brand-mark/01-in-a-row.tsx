import { BrandMark } from '@iluisa/strata/kit';

const SYSTEMS = [
  { brand: 'github', name: 'GitHub' },
  { brand: 'postgres', name: 'Postgres' },
  { brand: 'slack', name: 'Slack' },
  { brand: 'webhook', name: 'Webhook' },
];

export default function InARow() {
  return (
    <div className="space-y-2 text-sm text-ink">
      {SYSTEMS.map((s) => (
        <div key={s.brand} className="flex items-center gap-2">
          <BrandMark brand={s.brand} name={s.name} />
          {s.name}
        </div>
      ))}
    </div>
  );
}
