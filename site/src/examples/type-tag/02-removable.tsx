import { useState } from 'react';
import { TypeTag } from '@iluisa/strata/kit';

export default function Removable() {
  const [scopes, setScopes] = useState(['repos:read', 'repos:write', 'deploys:run']);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {scopes.map((s) => (
        <TypeTag
          key={s}
          onRemove={() => setScopes(scopes.filter((x) => x !== s))}
          removeLabel={`Remove scope ${s}`}
        >
          {s}
        </TypeTag>
      ))}
      {scopes.length === 0 && <span className="text-small text-ink-muted">No scopes.</span>}
    </div>
  );
}
