import { Field } from '@iluisa/strata/kit';
import { TimeInput } from '@iluisa/strata/kit/datetime';

export default function WithinHours() {
  return (
    <div className="page-content-read">
      <Field label="Call back at" help="Between 09:00 and 17:00.">
        <TimeInput defaultValue="18:30" minValue="09:00" maxValue="17:00" hourCycle={24} />
      </Field>
    </div>
  );
}
