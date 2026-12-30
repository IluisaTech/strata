import { CommandBlock, CopyButton } from '@iluisa/strata/kit';

const command = 'git remote add origin https://git.acme.dev/acme/payments.git';

export default function CopyOnItsOwnRow() {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-small font-medium text-ink">Push an existing repository</span>
        <CopyButton value={command} what="command" variant="text" />
      </div>
      <CommandBlock command={command} copy={false} />
    </div>
  );
}
