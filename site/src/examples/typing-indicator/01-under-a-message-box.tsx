import { SegmentedControl, TypingIndicator } from '@iluisa/strata/kit';
import { useState } from 'react';

const CASES: Record<string, string[]> = { none: [], one: ['Ada Moss'], two: ['Ada Moss', 'Lee Wong'], many: ['Ada', 'Lee', 'Ines'] };

export default function UnderAMessageBox() {
  const [who, setWho] = useState('one');
  return (
    <div className="grid gap-3">
      <SegmentedControl label="Who is typing" value={who} onChange={setWho}
        segments={[{ value: 'none', label: 'Nobody' }, { value: 'one', label: 'One' }, { value: 'two', label: 'Two' }, { value: 'many', label: 'Three' }]} />
      <TypingIndicator names={CASES[who]} fallback={who === 'none' ? 'Reconnecting…' : undefined} />
    </div>
  );
}
