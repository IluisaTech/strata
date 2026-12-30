import { useState } from 'react';
import { GitPullRequest, CheckSquare } from 'lucide-react';
import { LinkRow } from '@iluisa/strata/kit';

const LINKS = [
  { id: 't42', icon: <CheckSquare />, title: 'Ship the importer', meta: ['Task', 'Due Fri'], status: { state: 'running' as const, label: 'In progress' } },
  { id: 'pr7', icon: <GitPullRequest />, title: 'Read the new header format', meta: ['PR 7', 'api'], status: { state: 'succeeded' as const, label: 'Merged' } },
  { id: 't9', icon: <CheckSquare />, title: 'Old task you cannot see', meta: ['Task'], muted: true },
];

export default function TaskLinks() {
  const [links, setLinks] = useState(LINKS);
  const [opened, setOpened] = useState<string | null>(null);
  return (
    <div className="grid gap-1">
      {links.map((l) => (
        <LinkRow
          key={l.id}
          href={`#${l.id}`}
          onOpen={l.muted ? undefined : () => setOpened(l.id)}
          icon={l.icon}
          title={l.title}
          meta={l.meta}
          status={l.status}
          muted={l.muted}
          onRemove={() => setLinks((xs) => xs.filter((x) => x.id !== l.id))}
        />
      ))}
      <p className="text-xs text-ink-muted" aria-live="polite">{opened ? `Opened ${opened} in place` : 'A plain click opens in place; a modified click follows the link.'}</p>
    </div>
  );
}
