import { useState } from 'react';
import { Field, NumberInput } from '@iluisa/strata/kit';

export default function MoneyAndPercent() {
  const [limit, setLimit] = useState<number | null>(250);
  const [share, setShare] = useState<number | null>(80);
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <Field label="Monthly limit">
        <NumberInput value={limit} onChange={setLimit} currency="USD" min={0.01} step={0.01} />
      </Field>
      <Field label="Alert at" help="Of the monthly limit.">
        <NumberInput value={share} onChange={setShare} unit="percent" min={0} max={100} commit="validate" />
      </Field>
    </div>
  );
}
