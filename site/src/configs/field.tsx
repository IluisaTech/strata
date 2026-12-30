import { Field, Input } from '@iluisa/strata/kit';
import { opt, type ConfiguratorConfig } from './types';

export const config: ConfiguratorConfig = {
  slug: 'field',
  tag: 'Field',
  imports: "import { Field, Input } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', required: true, kind: 'text', default: 'Name' },
    { name: 'help', kind: 'text', default: 'How it appears in the list.' },
    { name: 'error', kind: 'text', default: '' },
    { name: 'required', kind: 'boolean', default: false },
    { name: 'placeholder', label: 'Input placeholder', kind: 'text', default: 'payments', inCode: false },
  ],
  // The Input is the Field's child: written from the two Input controls.
  wrap: (jsx, v) => {
    const attrs = v.placeholder ? `placeholder="${v.placeholder}"` : '';
    return jsx.replace(/\s*\/>$/, `>\n  <Input${attrs ? ` ${attrs}` : ''} />\n</Field>`);
  },
  render: (v) => (
    <div className="w-72">
      <Field label={String(v.label)} help={opt(v.help)} error={opt(v.error)} required={v.required === true}>
        <Input placeholder={opt(v.placeholder)} />
      </Field>
    </div>
  ),
};
