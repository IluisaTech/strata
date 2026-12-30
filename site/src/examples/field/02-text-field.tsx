import { useState } from 'react';
import { TextField } from '@iluisa/strata/kit';

export default function TextFieldExample() {
  const [name, setName] = useState('');
  return (
    <div className="page-content-read">
      <TextField
        label="Bucket name"
        value={name}
        onChange={setName}
        required
        placeholder="assets-prod"
        help="Lowercase letters, numbers and dashes."
        error={
          /[^a-z0-9-]/.test(name) ? 'Use lowercase letters, numbers and dashes only.' : undefined
        }
      />
    </div>
  );
}
