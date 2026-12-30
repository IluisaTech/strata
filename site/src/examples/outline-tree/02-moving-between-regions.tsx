import { useState } from 'react';
import { OutlineTree, type OutlineNode } from '@iluisa/strata/kit';

const initial: OutlineNode[] = [
  { kind: 'group', id: 'main', label: 'Main', children: [
    { kind: 'item', id: 'intro', label: 'Introduction' },
    { kind: 'item', id: 'photo', label: 'Portrait' },
  ] },
  { kind: 'group', id: 'aside', label: 'Photo gallery', children: [] },
];

export default function MovingBetweenRegions() {
  const [nodes, setNodes] = useState(initial);
  const [selected, select] = useState<string | null>('intro');
  return <OutlineTree label="Article layers" nodes={nodes} selectedId={selected} onSelect={select}
    canMove={(id, to) => to.parentId === 'aside' && id !== 'photo' ? 'The gallery takes pictures only' : true}
    moveTargets={() => nodes.map((group) => ({ parentId: group.id, index: 0, label: group.label }))}
    onMove={(id, to) => setNodes((groups) => {
      const moved = groups.flatMap((group) => group.children ?? []).find((item) => item.id === id);
      if (!moved) return groups;
      return groups.map((group) => {
        const children = (group.children ?? []).filter((item) => item.id !== id);
        if (group.id === to.parentId) children.splice(to.index, 0, moved);
        return { ...group, children };
      });
    })} />;
}
