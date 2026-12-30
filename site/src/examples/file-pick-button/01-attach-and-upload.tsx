import { FilePickButton } from '@iluisa/strata/kit';
import { Paperclip, Upload } from 'lucide-react';
import { useState } from 'react';

export default function AttachAndUpload() {
  const [picked, setPicked] = useState<string[]>([]);
  const add = (files: File[]) => setPicked((p) => [...p, ...files.map((f) => f.name)]);
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2">
        <FilePickButton size="icon-sm" label="Attach files" multiple icon={<Paperclip aria-hidden className="h-4 w-4" />} onFiles={add} />
        <FilePickButton variant="secondary" label="Upload files" multiple icon={<Upload aria-hidden className="h-4 w-4" />} onFiles={add} />
        <FilePickButton size="icon-sm" label="Attach an image" accept="image/*" icon={<Paperclip aria-hidden className="h-4 w-4" />} disabled disabledReason="Join the channel to attach files" onFiles={add} />
      </div>
      <p className="text-small text-ink-muted">{picked.length ? picked.join(', ') : 'Nothing picked yet.'}</p>
    </div>
  );
}
