import { Callout, Field, Input } from '@iluisa/strata/kit';

export default function RuleInsideAFormStep() {
  return (
    <div className="page-content-read space-y-3">
      <Field label="Replicas" htmlFor="replicas">
        <Input id="replicas" type="number" defaultValue={3} />
      </Field>
      <Callout tone="warning">More than 3 replicas needs a second node.</Callout>
    </div>
  );
}
