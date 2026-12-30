import { useState } from 'react';
import { ShortcutList, TextField } from '@iluisa/strata/kit';

const GROUPS = [
  { title: 'Anywhere', shortcuts: [{ keys: 'mod+k', label: 'Open the command palette' }, { keys: 'shift+?', label: 'Show keyboard shortcuts' }] },
  { title: 'Board', shortcuts: [{ keys: 'c', label: 'New card' }, { keys: 'f', label: 'Filter cards' }, { keys: 'g a', label: 'Go to assigned to me' }] },
  { title: 'Task', shortcuts: [{ keys: 'e', label: 'Edit the title' }, { keys: 'l', label: 'Add a label' }, { keys: 'esc', label: 'Close the card' }] },
];

export default function Sheet() {
  const [query, setQuery] = useState('');
  return (
    <div className="grid gap-3">
      <TextField label="Search shortcuts" value={query} onChange={setQuery} />
      <ShortcutList groups={GROUPS} query={query} />
    </div>
  );
}
