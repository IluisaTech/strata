import { useState } from 'react';
import { Button, Field, Input, PendingChangesBar } from '@iluisa/strata/kit';
import { useUnsavedChanges } from '@iluisa/strata/kit/state';

const SAVED = { name: 'payments', replicas: '3' };

// Edit a field: the bar counts what is not applied. Then follow the link,
// press Close, or reload the tab: each asks before the changes are lost. The
// link and Close ask through the kit's dialog (focus on Stay); a reload asks
// through the browser's own prompt.
export default function LeaveWithUnsavedChanges() {
  const [saved, setSaved] = useState(SAVED);
  const [draft, setDraft] = useState(SAVED);
  const [closed, setClosed] = useState(false);
  const count = (draft.name !== saved.name ? 1 : 0) + (draft.replicas !== saved.replicas ? 1 : 0);
  const leave = useUnsavedChanges(count > 0, { count });
  if (closed) return <Button onClick={() => { setDraft(saved); setClosed(false); }}>Open the editor again</Button>;
  return (
    <div className="page-content-read space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Name"><Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
        <Field label="Replicas"><Input value={draft.replicas} onChange={(e) => setDraft({ ...draft, replicas: e.target.value })} /></Field>
      </div>
      <div className="flex items-center gap-4">
        <a href="#/list-state">Back to the list</a>
        <Button onClick={async () => { if (await leave.confirmLeave()) setClosed(true); }}>Close</Button>
      </div>
      <PendingChangesBar count={count} primaryLabel="Apply" onPrimary={() => setSaved(draft)} onDiscard={() => setDraft(saved)} />
    </div>
  );
}
