import { Field, Input } from '@iluisa/strata/kit';

export default function FieldStates() {
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <Field label="Name" required help="How it appears in the list.">
        <Input placeholder="payments" />
      </Field>
      <Field label="Name" error="A repository with this name already exists.">
        <Input defaultValue="payments" />
      </Field>
      <Field label="Region" help="Set when the cluster was created.">
        <Input defaultValue="eu-west-1" disabled />
      </Field>
    </div>
  );
}
