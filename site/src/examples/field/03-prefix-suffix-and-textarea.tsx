import { Search } from 'lucide-react';
import { Field, Input, Textarea } from '@iluisa/strata/kit';

export default function PrefixSuffixAndTextarea() {
  return (
    <div className="page-content-read grid grid-cols-2 gap-4">
      <Field label="Search">
        <Input prefix={<Search className="h-4 w-4" />} placeholder="Filter…" />
      </Field>
      <Field label="Memory">
        <Input defaultValue="16" suffix="GiB" inputMode="numeric" />
      </Field>
      <Field label="Description" className="col-span-2">
        <Textarea rows={2} placeholder="One line about what it holds." />
      </Field>
    </div>
  );
}
