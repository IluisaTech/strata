import { useState } from 'react';
import { FileInput } from '@iluisa/strata/kit';

const TYPES = ['image/svg+xml', 'image/png'];

export default function FileInputExample() {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string>();
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <FileInput
        label="Logo"
        help="PNG or SVG, 64 KB or smaller."
        error={error}
        accept={TYPES.join(',')}
        fileName={file?.name}
        onSelect={(f) => {
          // `accept` only filters the picker; a drop or "All files" still needs the check.
          if (!TYPES.includes(f.type)) { setFile(null); setError('A logo must be a PNG or an SVG.'); return; }
          if (f.size > 64 * 1024) { setFile(null); setError('A logo must be 64 KB or smaller.'); return; }
          setError(undefined);
          setFile(f);
        }}
        onClear={() => setFile(null)}
      />
      <FileInput label="Favicon" error="A favicon must be a PNG or an SVG." onSelect={() => {}} />
    </div>
  );
}
