import { useState } from 'react';
import { OutlineTree, type OutlineNode } from '@iluisa/strata/kit';

const initial: OutlineNode[] = [
  { id: 'hero', label: 'Hero', kind: 'item', locked: true, lockedReason: 'Part of the template' },
  { id: 'story', label: 'Customer story', kind: 'item', hidden: true },
  { id: 'plans', label: 'Plans', kind: 'item', changed: true },
  { id: 'photo', label: 'Team photo', kind: 'item', flagged: 'Add a description' },
];

export default function PageLayers() {
  const [items, setItems] = useState(initial);
  const [selected, select] = useState<string | null>('plans');
  return <OutlineTree label="Page layers" selectedId={selected} onSelect={select}
    nodes={[{ id: 'main', kind: 'group', label: 'Main', children: items }]}
    onMove={(id, target) => setItems((current) => {
      const moved = current.find((item) => item.id === id);
      if (!moved) return current;
      const next = current.filter((item) => item !== moved);
      next.splice(target.index, 0, moved);
      return next;
    })}
    onRename={(id, label) => setItems((current) => current.map((item) => item.id === id ? { ...item, label } : item))}
    rowActions={(node) => [{ label: node.hidden ? 'Show on page' : 'Hide from page',
      onSelect: () => setItems((current) => current.map((item) => item.id === node.id ? { ...item, hidden: !item.hidden } : item)),
    }]} />;
}
