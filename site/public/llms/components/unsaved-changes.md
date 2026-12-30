# useUnsavedChanges

> Changes not applied are never lost without a question: closing the tab, a link and your own Close all ask first.

Import: `import { useUnsavedChanges, PendingChangesBar } from '@iluisa/strata/kit/state';` · Specialist component: reach for the core set first. · Category: Forms.

## When to use it
- A form or an editor whose changes wait for Apply or Save.
- Show PendingChangesBar while there are changes, so the question is never the first sign of them.
- Pass KitProvider a router adapter with useBlocker so every in-app navigation, Back included, is held.

## Use something else when
- For edits that save as they are made: there is nothing to lose.

## It replaces
- window.confirm in a beforeunload handler: browsers ignore its words, and it does not hold in-app navigation.

## Variants
- `count / noun`: Name what is lost, as `PendingChangesBar` counts it.
- `confirmLeave()`: Ask before a Close or Cancel the page draws itself.
- `release()`: Let the next navigation through without asking, after a save that navigates.

## States
- clean (no hold)
- dirty (held)
- asking
- released

## Do
- Pass the `KitProvider` `router` adapter with a `useBlocker` (React Router has one), so every in-app navigation is held, Back included. The default History router holds link clicks only: Back within the page leaves without asking.
- Show `PendingChangesBar` while dirty, so the question is never the first sign of unsaved work.

## Don't
- Hold a page whose edits save as they are made: there is nothing to lose.
- Write your own leave question: the kit's names the count and puts focus on Stay.

## Accessibility
- The question is a modal dialog with focus on Stay; Escape stays.
- The browser's own prompt covers closing the tab; its words are the browser's.

## Functions
- `useUnsavedChanges(dirty: boolean, options?: UnsavedChangesOptions): { confirmLeave: () => Promise<boolean>; release: () => void; }`: Holds leaving (closing the tab, an in-app navigation) while `dirty`, with the kit's leave question.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| useUnsavedChanges() | `confirmLeave` | `() => Promise<boolean>` |  | Asks whether to leave; resolves `true` at once when nothing is unsaved. |
| useUnsavedChanges() | `release` | `() => void` |  | Lets the next navigation through without asking (after a save that navigates). |
| PendingChangesBar | `count` (required) | `number` |  | How many edits are staged. 0 draws nothing. |
| PendingChangesBar | `primaryLabel` (required) | `string` |  | "Apply", "Review and open change request", "Publish", "Save order". |
| PendingChangesBar | `onPrimary` (required) | `() => void` |  |  |
| PendingChangesBar | `onDiscard` (required) | `() => void` |  |  |
| PendingChangesBar | `noun` | `[string, string]` | `['change', 'changes']` | The singular and plural: `['change', 'changes']`, `['rule', 'rules']`. |
| PendingChangesBar | `busy` | `boolean` | `false` | The primary is running; both buttons wait. |
| PendingChangesBar | `disabled` | `boolean` | `false` | The primary cannot run yet (a field is invalid); Discard still works. |
| PendingChangesBar | `error` | `ReactNode` |  | The last attempt failed: one sentence, from the error contract. |
| PendingChangesBar | `className` | `string` | `''` |  |

## Example

The code the site runs on its useUnsavedChanges page (`#/unsaved-changes`).

```tsx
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
```
