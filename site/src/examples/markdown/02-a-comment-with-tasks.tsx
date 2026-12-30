import { useState } from 'react';
import { Markdown } from '@iluisa/strata/kit/markdown';

const PEOPLE: Record<string, string> = { 'u-104': 'Ana Ruiz' };

export default function ACommentWithTasks() {
  const [done, setDone] = useState([true, false]);
  const source = `[@someone](iluisa:person/u-104) the rollout is ready for review:

- [${done[0] ? 'x' : ' '}] Staging is green
- [${done[1] ? 'x' : ' '}] Notes are written`;
  return (
    <Markdown
      density="compact"
      resolveMention={({ kind, id }) => (kind === 'person' && PEOPLE[id] ? { label: PEOPLE[id] } : null)}
      onToggleTask={(i, checked) => setDone((d) => d.map((v, j) => (j === i ? checked : v)))}
    >
      {source}
    </Markdown>
  );
}
