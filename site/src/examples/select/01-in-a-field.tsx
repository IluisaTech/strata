import { useState } from 'react';
import { Field, Select } from '@iluisa/strata/kit';

export default function InAField() {
  const [visibility, setVisibility] = useState('private');
  return (
    <div className="page-content-read">
      <Field label="Visibility" htmlFor="visibility" help="Who can find this repository.">
        <Select id="visibility" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
          <option value="private">Private</option>
          <option value="internal">Internal</option>
          <option value="public">Public</option>
        </Select>
      </Field>
    </div>
  );
}
