import { useState } from 'react';
import { FormSection, Radio } from '@iluisa/strata/kit';

// FormSection is the group: a fieldset whose legend names the choice, and it
// gives its radios one group name, so the radios need none of their own.
export default function Group() {
  const [visibility, setVisibility] = useState('private');
  return (
    <FormSection title="Visibility" className="page-content-read">
      <div className="space-y-3">
        <Radio
          checked={visibility === 'private'}
          onChange={() => setVisibility('private')}
          label="Private"
          help="Only people you add."
        />
        <Radio
          checked={visibility === 'internal'}
          onChange={() => setVisibility('internal')}
          label="Internal"
          help="Everyone in the organization."
        />
        <Radio
          checked={visibility === 'public'}
          onChange={() => setVisibility('public')}
          label="Public"
          disabled
          help="Turned off by your organization."
        />
      </div>
    </FormSection>
  );
}
