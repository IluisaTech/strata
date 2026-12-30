import { useState } from 'react';
import { Copy, Filter, Trash2 } from 'lucide-react';
import { Button, Surface } from '@iluisa/strata/kit';

export default function ToggleAndReveal() {
  const [errorsOnly, setErrorsOnly] = useState(false);
  return (
    <div className="space-y-4">
      <Button
        pressed={errorsOnly}
        onClick={() => setErrorsOnly(!errorsOnly)}
        icon={<Filter className="h-4 w-4" />}
      >
        Errors only
      </Button>
      <Surface flush className="group page-content-read flex items-center gap-2 px-3 py-2 text-sm">
        <span className="flex-1 text-ink">payments</span>
        <Button
          variant="ghost"
          size="icon-sm"
          reveal
          aria-label="Copy name"
          icon={<Copy className="h-3.5 w-3.5" />}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          tone="danger"
          reveal
          aria-label="Delete payments"
          icon={<Trash2 className="h-3.5 w-3.5" />}
        />
      </Surface>
    </div>
  );
}
