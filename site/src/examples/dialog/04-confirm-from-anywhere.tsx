import { useState } from 'react';
import { Button, confirmDialog } from '@iluisa/strata/kit';

// confirmDialog opens in the app root's one DialogHost (Get started, step 5)
// and resolves true or false.
export default function ConfirmFromAnywhere() {
  const [answer, setAnswer] = useState('');
  const ask = async () => {
    const ok = await confirmDialog({
      title: 'Revoke this token?',
      body: 'Jobs that use it stop at their next call.',
      confirmLabel: 'Revoke',
      tone: 'danger',
    });
    setAnswer(ok ? 'Revoked' : 'Kept');
  };
  return (
    <div className="flex items-center gap-3">
      <Button variant="danger" onClick={ask}>
        Revoke token…
      </Button>
      {answer && <span className="text-sm text-ink-muted">{answer}</span>}
    </div>
  );
}
