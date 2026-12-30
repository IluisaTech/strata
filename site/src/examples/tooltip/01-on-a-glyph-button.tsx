import { Copy } from 'lucide-react';
import { Button, Tooltip } from '@iluisa/strata/kit';

export default function OnAGlyphButton() {
  return (
    <Tooltip content="Copies the address">
      <Button size="icon" aria-label="Copy link" icon={<Copy className="h-4 w-4" />} />
    </Tooltip>
  );
}
