import { Button, FormActions } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig, type PropValues } from './types';

/** The buttons, the same in the preview and the code: one primary, the destructive action `variant="danger"` (T-34, T-35). */
const DESTRUCTIVE = 'destructive={<Button variant="danger">Delete connection…</Button>}';
const BUTTONS = ['cancel={<Button>Cancel</Button>}', 'primary={<Button variant="primary">Save changes</Button>}'];

export const config: ConfiguratorConfig = {
  slug: 'form-actions',
  tag: 'FormActions',
  imports: "import { Button, FormActions } from '@iluisa/strata/kit';",
  controls: [
    { name: 'note', kind: 'text', default: 'Changes apply on the next deploy.' },
    { name: 'destructive', label: 'a destructive action', kind: 'boolean', default: false, inCode: false },
    { name: 'sticky', kind: 'boolean', default: false },
  ],
  fixed: (v: PropValues) => (v.destructive === true ? [DESTRUCTIVE, ...BUTTONS] : BUTTONS),
  render: (v) => (
    <div className="w-full max-w-xl">
      <FormActions
        destructive={v.destructive === true ? <Button variant="danger">Delete connection…</Button> : undefined}
        cancel={<Button>Cancel</Button>}
        primary={<Button variant="primary">Save changes</Button>}
        note={opt(v.note)}
        sticky={v.sticky === true}
      />
    </div>
  ),
};
