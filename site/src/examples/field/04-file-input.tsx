import { useState } from 'react';
import { FileInput } from '@iluisa/strata/kit';

export default function FileInputExample() {
  const [file, setFile] = useState<File | null>(null);
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <FileInput
        label="Logo"
        help="PNG or SVG, 64 KB or smaller."
        accept="image/svg+xml,image/png"
        fileName={file?.name}
        onSelect={setFile}
        onClear={() => setFile(null)}
      />
      <FileInput label="Logo" error="A logo must be a PNG or an SVG." onSelect={() => {}} />
    </div>
  );
}
