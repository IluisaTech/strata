import { useState } from 'react';
import { Button, QuickPick, type CommandItem } from '@iluisa/strata/kit';

// People's names keep their capitals.
/* eslint-disable strata/sentence-case */
const PEOPLE: CommandItem[] = [
  { id: 'lee', label: 'Lee Wong', sublabel: 'Platform' },
  { id: 'ana', label: 'Ana Ruiz', sublabel: 'Design' },
  { id: 'sam', label: 'Sam Patel', sublabel: 'Support', disabledReason: 'Not on this board' },
];
/* eslint-enable strata/sentence-case */

export default function Assignee() {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState('ana');
  const name = PEOPLE.find((p) => p.id === who)?.label;
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>Assignee: {name}</Button>
      <QuickPick open={open} onOpenChange={setOpen} label="Assignee" items={PEOPLE} value={who} onPick={(p) => setWho(p.id)} />
    </>
  );
}
