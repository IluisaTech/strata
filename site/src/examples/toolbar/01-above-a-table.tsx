import { Plus } from 'lucide-react';
import { Toolbar } from '@iluisa/strata/kit';

export default function AboveATable() {
  return (
    <Toolbar
      label="Bucket actions"
      align="end"
      actions={[
        { label: 'Import', onSelect: () => {} },
        { label: 'Export', onSelect: () => {} },
        { label: 'Lifecycle rules', onSelect: () => {} },
        {
          label: 'Delete selected',
          onSelect: () => {},
          tone: 'danger',
          disabled: true,
          disabledReason: 'Select a bucket first',
        },
        {
          label: 'New bucket',
          onSelect: () => {},
          primary: true,
          icon: <Plus aria-hidden className="h-4 w-4" />,
        },
      ]}
    />
  );
}
