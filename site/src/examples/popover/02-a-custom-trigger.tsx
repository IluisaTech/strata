import { ChevronDown, Info } from 'lucide-react';
import { Button, Popover } from '@iluisa/strata/kit';

export default function ACustomTrigger() {
  return (
    <Popover
      haspopup="dialog"
      panelClassName="w-64 p-3"
      trigger={({ open, ...props }) => (
        // The words stay the same while it is open: they name the panel too.
        <Button {...props} variant="link" icon={<Info className="h-3.5 w-3.5" />}>
          How billing works
          <ChevronDown aria-hidden className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} />
        </Button>
      )}
    >
      {() => (
        <p className="text-sm text-ink">Compute is billed per second while an instance runs.</p>
      )}
    </Popover>
  );
}
