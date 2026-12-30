import { Menu, type MenuEntry } from '@iluisa/strata/kit';
import { component, lit, type ConfiguratorConfig } from './types';

/** The one menu the preview renders and the snippet prints. A disabled item says why; the destructive one sits last. */
const ITEMS: MenuEntry[] = [
  { label: 'Deploy to staging', onSelect: () => {} },
  { label: 'Deploy to production', onSelect: () => {}, disabled: true, reason: 'Needs an approval' },
  'separator',
  { label: 'Roll back', onSelect: () => {}, tone: 'danger' },
];

export const config: ConfiguratorConfig = {
  slug: 'menu',
  tag: 'Menu',
  imports: "import { Menu, type MenuEntry } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'Deploy' },
    { name: 'variant', kind: 'enum', options: ['secondary', 'ghost'], default: 'secondary' },
    { name: 'size', kind: 'enum', options: ['sm', 'md'], default: 'md' },
    { name: 'align', kind: 'enum', options: ['start', 'end'], default: 'start' },
  ],
  fixed: ['items={items}'],
  wrap: (jsx) => component('DeployMenu', jsx, { before: [`const items: MenuEntry[] = ${lit(ITEMS)};`] }),
  render: (v) => (
    <Menu
      label={String(v.label)}
      items={ITEMS}
      variant={v.variant as 'secondary' | 'ghost'}
      size={v.size as 'sm' | 'md'}
      align={v.align as 'start' | 'end'}
    />
  ),
};
