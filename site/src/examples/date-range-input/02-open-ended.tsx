import { Field } from '@iluisa/strata/kit';
import { DateRangeInput } from '@iluisa/strata/kit/datetime';

export default function OpenEnded() {
  return (
    <div className="page-content-read">
      <Field label="Maintenance window" help="Leave the end empty to keep it open.">
        <DateRangeInput defaultValue={{ start: '2026-07-01', end: '' }} presets="future" allowOpenEnd />
      </Field>
    </div>
  );
}
