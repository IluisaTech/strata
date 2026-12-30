import { Meter } from '@iluisa/strata/kit';

export default function BorrowedAndLent() {
  return (
    <div className="page-content-read space-y-4">
      <Meter
        label="GPUs in use"
        value={72}
        max={90}
        guaranteed={64}
        formatValue={(n) => `${n} GPUs`}
        valueText="72 of 64 guaranteed · 8 borrowed"
      />
      <Meter
        label="L4 GPUs in use"
        value={3}
        max={8}
        guaranteed={8}
        lent={5}
        formatValue={(n) => `${n} GPUs`}
        valueText="3 of 8 guaranteed · 5 lent"
      />
    </div>
  );
}
