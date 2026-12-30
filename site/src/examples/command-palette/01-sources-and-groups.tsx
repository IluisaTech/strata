import { useState } from 'react';
import { Button, CommandPalette, Kbd, filterItems, type CommandItem, type CommandSource } from '@iluisa/strata/kit';

const PAGES: CommandItem[] = [
  { id: 'apps', label: 'Apps', shortcut: 'g a' },
  { id: 'code', label: 'Code', shortcut: 'g c' },
  { id: 'billing', label: 'Billing', disabledReason: 'Only owners see billing' },
];
const REPOS: CommandItem[] = [
  { id: 'payments-api', label: 'payments-api', sublabel: 'platform / payments' },
  { id: 'site', label: 'site', sublabel: 'web', keywords: ['docs'] },
];

const SOURCES: CommandSource[] = [
  { id: 'pages', heading: 'Pages', search: (q) => filterItems(PAGES, q) },
  { id: 'repos', heading: 'Repositories', search: (q) => filterItems(REPOS, q) },
];

export default function SourcesAndGroups() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Search <Kbd keys="mod+k" decorative /></Button>
      <CommandPalette open={open} onOpenChange={setOpen} sources={SOURCES} onRun={() => setOpen(false)} />
    </>
  );
}
