import { useState } from 'react';
import { Info } from 'lucide-react';
import { Button, Callout } from '@iluisa/strata/kit';

export default function TitleAndDismiss() {
  const [open, setOpen] = useState(true);
  if (!open) return <Button size="sm" onClick={() => setOpen(true)}>Show the note again</Button>;
  return (
    <div className="page-content-read">
      <Callout
        tone="info"
        title="Spend limits moved"
        icon={<Info className="h-4 w-4" />}
        onDismiss={() => setOpen(false)}
      >
        Limits are now set per person in Settings › Billing.
      </Callout>
    </div>
  );
}
