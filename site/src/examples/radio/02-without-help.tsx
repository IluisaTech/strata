import { useState } from 'react';
import { FormSection, Radio } from '@iluisa/strata/kit';

export default function WithoutHelp() {
  const [when, setWhen] = useState('now');
  return (
    <FormSection title="Restart">
      <div className="flex gap-6">
        <Radio
          checked={when === 'now'}
          onChange={() => setWhen('now')}
          label="Now"
        />
        <Radio
          checked={when === 'window'}
          onChange={() => setWhen('window')}
          label="In the next maintenance window"
        />
      </div>
    </FormSection>
  );
}
