import { Tooltip } from '@iluisa/strata/kit';

export default function OnlyWhenTruncated() {
  const name = 'ri.code.main.repository.payments-service-invoices-reconciliation';
  return (
    <div className="w-56">
      <Tooltip content={name} whenTruncated>
        <span tabIndex={0} className="block truncate text-sm text-ink">{name}</span>
      </Tooltip>
    </div>
  );
}
