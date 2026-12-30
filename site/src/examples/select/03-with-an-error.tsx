import { Field, Select } from '@iluisa/strata/kit';

export default function WithAnError() {
  return (
    <div className="page-content-read">
      <Field label="Cluster" htmlFor="cluster" required error="Choose where it runs.">
        <Select id="cluster" placeholder="Choose a cluster">
          <option value="prod-eu">prod-eu</option>
          <option value="staging-us">staging-us</option>
        </Select>
      </Field>
    </div>
  );
}
