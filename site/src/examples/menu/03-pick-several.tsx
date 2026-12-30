import { useState } from 'react';
import { Menu, type MenuEntry } from '@iluisa/strata/kit';

const LABELS = ['Bug', 'Design', 'Infra', 'Docs'];

// keepOpen: each pick toggles its row and the menu stays open, so several
// labels are set in one visit. Escape or a click outside closes it.
export default function PickSeveral() {
  const [on, setOn] = useState<string[]>(['Bug']);
  const items: MenuEntry[] = LABELS.map((label) => ({
    label,
    checked: on.includes(label),
    box: true,
    keepOpen: true,
    onSelect: () => setOn((v) => (v.includes(label) ? v.filter((x) => x !== label) : [...v, label])),
  }));
  return (
    <div className="flex items-center gap-3">
      <Menu label="Labels" items={items} />
      <span className="text-small text-ink-muted">{on.length ? on.join(', ') : 'No labels'}</span>
    </div>
  );
}
