import { Bold } from 'lucide-react';
import { Button, Tooltip } from '@iluisa/strata/kit';

export default function WithAShortcut() {
  return (
    <Tooltip content="Bold" shortcut="mod+b" describe={false}>
      <Button size="icon" variant="ghost" aria-label="Bold" icon={<Bold className="h-4 w-4" />} />
    </Tooltip>
  );
}
