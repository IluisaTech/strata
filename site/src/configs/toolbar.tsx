import { Toolbar, type ToolbarAction } from '@iluisa/strata/kit';
import { component, lit, type ConfiguratorConfig } from './types';

/** The one list the preview renders and the snippet prints. One primary; the destructive action is secondary weight (T-34, T-35). */
const ACTIONS: ToolbarAction[] = [
  { label: 'Import', onSelect: () => {} },
  { label: 'Export', onSelect: () => {} },
  { label: 'Lifecycle rules', onSelect: () => {} },
  { label: 'Delete selected', onSelect: () => {}, tone: 'danger' },
  { label: 'New bucket', onSelect: () => {}, primary: true },
];

export const config: ConfiguratorConfig = {
  slug: 'toolbar',
  tag: 'Toolbar',
  imports: "import { Toolbar, type ToolbarAction } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'Bucket actions' },
    { name: 'overflow', kind: 'enum', options: ['menu', 'wrap'], default: 'menu' },
    { name: 'visible', kind: 'enum', options: ['1', '2', '3', '5'], default: '3', expr: true },
    { name: 'align', kind: 'enum', options: ['start', 'end', 'between'], default: 'end' },
    { name: 'size', kind: 'enum', options: ['sm', 'md'], default: 'sm' },
  ],
  fixed: ['actions={actions}'],
  wrap: (jsx) => component('BucketActions', jsx, { before: [`const actions: ToolbarAction[] = ${lit(ACTIONS)};`] }),
  render: (v) => (
    <div className="w-full">
      <Toolbar
        label={String(v.label)}
        actions={ACTIONS}
        overflow={v.overflow as 'menu' | 'wrap'}
        visible={Number(v.visible)}
        align={v.align as 'start' | 'end' | 'between'}
        size={v.size as 'sm' | 'md'}
      />
    </div>
  ),
};
