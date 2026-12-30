import { useState } from 'react';
import { Button, Field, InlineError, Input } from '@iluisa/strata/kit';
import { useAction } from '@iluisa/strata/kit/state';

// Your API call: a name already in use is refused.
const rename = (name: string) => new Promise<void>((done, fail) => window.setTimeout(() => (
  name.trim() === 'payments' ? fail(new Error('A service named payments already exists.')) : done()
), 500));

// One click sends one request: the button is busy until it answers and a
// second click is ignored. The failure stays beside the field
// (`failure: 'inline'`), and the success toast names what changed.
export default function ASaveThatCanFail() {
  const [name, setName] = useState('payments');
  const save = useAction(rename, { success: (_, n) => `Renamed to ${n}`, failure: 'inline' });
  return (
    <form className="page-content-read space-y-3" onSubmit={(e) => { e.preventDefault(); void save.run(name); }}>
      <Field label="Service name">
        <Input value={name} onChange={(e) => { setName(e.target.value); save.reset(); }} />
      </Field>
      {save.error !== undefined && <InlineError error={save.error} />}
      <Button type="submit" variant="primary" {...save.buttonProps}>Save</Button>
    </form>
  );
}
