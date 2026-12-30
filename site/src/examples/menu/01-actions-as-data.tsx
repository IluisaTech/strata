import { MoreHorizontal } from 'lucide-react';
import { Menu } from '@iluisa/strata/kit';

export default function ActionsAsData() {
  return (
    <div className="flex items-center gap-3">
      <Menu
        label="Deploy"
        items={[
          { label: 'Deploy to staging', onSelect: () => {} },
          {
            label: 'Deploy to prod',
            onSelect: () => {},
            disabled: true,
            reason: 'Needs an approval',
          },
        ]}
      />
      <Menu
        size="icon"
        variant="ghost"
        aria-label="More actions"
        icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}
        align="end"
        items={[
          { label: 'Rename', onSelect: () => {} },
          { label: 'Duplicate', onSelect: () => {}, shortcut: 'D' },
          'separator',
          { label: 'Delete', onSelect: () => {}, tone: 'danger' },
        ]}
      />
    </div>
  );
}
