import { Button, type ButtonTone, type ButtonVariant } from '@iluisa/strata/kit';
import { opt, UNSET, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'button',
  tag: 'Button',
  imports: "import { Button } from '@iluisa/strata/kit';",
  controls: [
    { name: 'children', label: 'label', kind: 'text', default: 'Save changes', children: true },
    { name: 'variant', kind: 'enum', options: ['primary', 'secondary', 'ghost', 'danger', 'link'], default: 'primary' },
    { name: 'size', kind: 'enum', options: ['sm', 'md'], default: 'md' },
    { name: 'tone', kind: 'enum', options: [UNSET, 'danger', 'warning', 'success', 'info', 'neutral', 'accent'], default: UNSET },
    { name: 'busy', kind: 'boolean', default: false },
    // T-36: a disabled button says why. The reason field appears with the switch, and the code always writes both.
    { name: 'disabled', kind: 'boolean', default: false, reason: { prop: 'disabledReason', text: 'Name the environment first' } },
    { name: 'disabledReason', kind: 'text', default: '', shownWhen: 'disabled' },
  ],
  render: (v) => (
    <Button
      variant={v.variant as ButtonVariant}
      size={v.size as 'sm' | 'md'}
      tone={opt<ButtonTone>(v.tone)}
      busy={v.busy === true}
      disabled={v.disabled === true}
      disabledReason={opt(v.disabledReason)}
    >
      {String(v.children)}
    </Button>
  ),
};
