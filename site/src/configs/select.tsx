import { Select } from '@iluisa/strata/kit';
import type { ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'select',
  tag: 'Select',
  imports: "import { Select } from '@iluisa/strata/kit';",
  controls: [
    { name: 'compact', kind: 'boolean', default: false },
  ],
  fixed: ['aria-label="Visibility"'],
  wrap: (jsx) => jsx.replace(/\s*\/>$/, '>\n  <option value="private">Private</option>\n  <option value="internal">Internal</option>\n</Select>'),
  render: (v) => (
    <div className="w-56">
      <Select aria-label="Visibility" compact={v.compact === true}>
        <option value="private">Private</option>
        <option value="internal">Internal</option>
      </Select>
    </div>
  ),
};
