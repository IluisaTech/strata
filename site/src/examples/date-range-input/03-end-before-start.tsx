import { Field } from '@iluisa/strata/kit';
import { DateRangeInput } from '@iluisa/strata/kit/datetime';

export default function EndBeforeStart() {
  return (
    <div className="page-content-read">
      <Field label="Report period">
        <DateRangeInput defaultValue={{ start: '2026-06-20', end: '2026-06-10' }} />
      </Field>
    </div>
  );
}
