import { useState } from 'react';
import { PinOff } from 'lucide-react';
import { ActionRow } from '@iluisa/strata/kit';

const PINS = [
  { id: 'a', who: 'Lee Wong', text: 'The release is out; notes are in the channel topic.' },
  { id: 'b', who: 'Sam Ortiz', text: 'Standup moves to 10:30 on Fridays.' },
];

export default function Pinned() {
  const [pins, setPins] = useState(PINS);
  const [open, setOpen] = useState('a');
  return (
    <div className="grid gap-0.5">
      {pins.map((p) => (
        <ActionRow
          key={p.id}
          selected={open === p.id}
          onOpen={() => setOpen(p.id)}
          actions={[{ label: 'Unpin', icon: <PinOff size={16} aria-hidden />, onAction: () => setPins((xs) => xs.filter((x) => x.id !== p.id)) }]}
        >
          <span className="block font-medium">{p.who}</span>
          <span className="block truncate text-ink-muted">{p.text}</span>
        </ActionRow>
      ))}
    </div>
  );
}
