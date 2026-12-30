import { Kbd } from '@iluisa/strata/kit';

export default function Shortcuts() {
  return (
    <ul className="grid gap-2 text-sm text-ink">
      <li>Open the command palette <Kbd keys="mod+k" /></li>
      <li>Go to apps <Kbd keys="g a" /></li>
      <li>Close a panel <Kbd keys="esc" /></li>
    </ul>
  );
}
