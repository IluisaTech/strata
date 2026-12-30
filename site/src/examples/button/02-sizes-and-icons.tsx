import { Download, RefreshCw } from 'lucide-react';
import { Button } from '@iluisa/strata/kit';

export default function SizesAndIcons() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm">Small</Button>
      <Button size="md">Medium</Button>
      <Button icon={<Download className="h-4 w-4" />}>Download</Button>
      <Button size="icon" aria-label="Refresh" icon={<RefreshCw className="h-4 w-4" />} />
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Refresh"
        icon={<RefreshCw className="h-3.5 w-3.5" />}
      />
    </div>
  );
}
