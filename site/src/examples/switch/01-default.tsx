import { useState } from 'react';
import { Switch } from '@iluisa/strata/kit';

export default function Default() {
  const [on, setOn] = useState(false);
  return (
    <div className="page-content-read">
      <Switch
        checked={on}
        onChange={setOn}
        label="Sleep when idle"
        help="Takes effect immediately."
      />
    </div>
  );
}
