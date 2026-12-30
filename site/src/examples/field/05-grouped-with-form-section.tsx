import { Field, FormSection, Input, Select } from '@iluisa/strata/kit';

export default function GroupedWithFormSection() {
  return (
    <div className="page-content-read space-y-section">
      <FormSection title="Where it runs" description="You can move it later.">
        <Field label="Cluster">
          <Select defaultValue="prod-eu">
            <option value="prod-eu">prod-eu (eu-west-1)</option>
            <option value="staging-us">staging-us (us-central1)</option>
          </Select>
        </Field>
        <Field label="Namespace" help="Created if it does not exist.">
          <Input defaultValue="payments" />
        </Field>
      </FormSection>
      <FormSection title="Scaling">
        <Field label="Replicas">
          <Input type="number" defaultValue="2" />
        </Field>
        <Field label="Memory per replica" help="In MiB.">
          <Input type="number" defaultValue="512" />
        </Field>
      </FormSection>
    </div>
  );
}
