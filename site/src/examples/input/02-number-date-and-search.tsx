import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { Button, Field, Input } from '@iluisa/strata/kit';

export default function NumberDateAndSearch() {
  const [query, setQuery] = useState('payments');
  return (
    <div className="page-content-read grid grid-cols-3 gap-4">
      <Field label="Replicas" help="1 to 20.">
        <Input type="number" min={1} max={20} defaultValue={3} />
      </Field>
      <Field label="Starts on">
        <Input type="date" defaultValue="2026-11-02" />
      </Field>
      <Field label="Search">
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          prefix={<Search aria-hidden className="h-4 w-4" />}
          suffix={
            query ? (
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Clear the search"
                onClick={() => setQuery('')}
              >
                <X aria-hidden className="h-3.5 w-3.5" />
              </Button>
            ) : undefined
          }
        />
      </Field>
    </div>
  );
}
