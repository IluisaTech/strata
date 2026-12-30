import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Menu, MenuItem, MenuSeparator } from '@iluisa/strata/kit';

export default function RowActions() {
  return (
    <Menu
      aria-label="Actions for payments"
      variant="ghost"
      size="icon-sm"
      icon={<MoreHorizontal aria-hidden className="h-4 w-4" />}
      align="end"
    >
      <MenuItem icon={<Pencil className="h-3.5 w-3.5" />} onSelect={() => {}}>
        Rename
      </MenuItem>
      <MenuItem onSelect={() => {}} disabled reason="Only an owner can transfer it">
        Transfer…
      </MenuItem>
      <MenuSeparator />
      <MenuItem tone="danger" icon={<Trash2 className="h-3.5 w-3.5" />} onSelect={() => {}}>
        Delete…
      </MenuItem>
    </Menu>
  );
}
