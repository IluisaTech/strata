import { useState } from 'react';
import { Checkbox } from '@iluisa/strata/kit';

const FILES = ['README.md', 'go.mod', 'main.go'];

export default function SelectAll() {
  const [picked, setPicked] = useState<string[]>(['go.mod']);
  const all = picked.length === FILES.length;
  return (
    <div className="page-content-read space-y-2">
      <Checkbox
        checked={all}
        indeterminate={!all && picked.length > 0}
        onChange={(next) => setPicked(next ? FILES : [])}
        label={`${picked.length} of ${FILES.length} files`}
      />
      <div className="space-y-2 pl-6">
        {FILES.map((f) => (
          <Checkbox
            key={f}
            checked={picked.includes(f)}
            onChange={(next) => setPicked(next ? [...picked, f] : picked.filter((x) => x !== f))}
            label={<span className="font-mono text-xs">{f}</span>}
          />
        ))}
      </div>
    </div>
  );
}
