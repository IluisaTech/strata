import { useState } from 'react';
import { Button, Field, Select } from '@iluisa/strata/kit';

export default function GroupsInAForm() {
  const [sent, setSent] = useState<string | null>(null);
  return (
    <form
      className="page-content-read space-y-4"
      onSubmit={(e) => { e.preventDefault(); setSent(String(new FormData(e.currentTarget).get('region'))); }}
      onReset={() => setSent(null)}
    >
      <Field label="Region" required help={sent ? `Submitted: ${sent}` : 'Where the cluster runs.'}>
        <Select name="region" placeholder="Choose a region">
          <optgroup label="Europe">
            <option value="eu-west-1">Ireland (eu-west-1)</option>
            <option value="eu-central-1">Frankfurt (eu-central-1)</option>
            <option value="eu-south-1" disabled>Milan (eu-south-1)</option>
          </optgroup>
          <optgroup label="Americas">
            <option value="us-east-1">Virginia (us-east-1)</option>
            <option value="us-west-2">Oregon (us-west-2)</option>
          </optgroup>
        </Select>
      </Field>
      <div className="flex gap-2">
        <Button type="submit" variant="primary">Create cluster</Button>
        <Button type="reset" variant="secondary">Reset</Button>
      </div>
    </form>
  );
}
