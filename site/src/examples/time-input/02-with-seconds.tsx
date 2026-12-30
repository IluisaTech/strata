import { Field } from '@iluisa/strata/kit';
import { TimeInput } from '@iluisa/strata/kit/datetime';

export default function WithSeconds() {
  return (
    <div className="page-content-read">
      <Field label="Run at">
        <TimeInput defaultValue="02:00:15" granularity="second" hourCycle={24} />
      </Field>
    </div>
  );
}
