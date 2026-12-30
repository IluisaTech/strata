import { Field, Input } from '@iluisa/strata/kit';

export default function InAField() {
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <Field label="Name" help="Lowercase, 3–63 characters.">
        <Input placeholder="payments" />
      </Field>
      <Field label="Name" error="A name must start with a letter.">
        <Input defaultValue="9payments" />
      </Field>
    </div>
  );
}
