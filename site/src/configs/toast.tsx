import { Button, Toast, useNotice, type ToastKind } from '@iluisa/strata/kit';
import { component, opt, type ConfiguratorConfig, type PropValues } from './types';

/** The `useNotice()` call the button makes, the same in the preview and the code. */
const callOf = (v: PropValues) => {
  const detail = opt(v.detail);
  return `notice.${v.kind}(${JSON.stringify(String(v.message))}${detail ? `, { detail: ${JSON.stringify(detail)} }` : ''})`;
};

function Preview({ v }: { v: PropValues }) {
  const notice = useNotice();
  const kind = v.kind === 'info' ? 'info' : 'success';
  const detail = opt(v.detail);
  return (
    <div className="space-y-4">
      <Button onClick={() => notice[kind](String(v.message), detail ? { detail } : undefined)}>{String(v.label)}</Button>
      {/* What the button raises, drawn in place; the real one lands in the page's ToastRegion.
          A picture, so `inert` as well as hidden: its Dismiss is not a tab stop. */}
      <div className="w-80" aria-hidden {...{ inert: '' }}>
        <Toast toast={{ id: 0, kind: kind as ToastKind, message: String(v.message), detail }} ghost />
      </div>
    </div>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'toast',
  tag: 'Button',
  imports: "import { Button, useNotice } from '@iluisa/strata/kit';",
  controls: [
    { name: 'label', label: 'button label', kind: 'text', children: true, default: 'Save' },
    { name: 'kind', kind: 'enum', options: ['success', 'info'], default: 'success', inCode: false },
    { name: 'message', kind: 'text', default: 'Saved', inCode: false },
    { name: 'detail', kind: 'text', default: 'payments · 3 replicas', inCode: false },
  ],
  fixed: (v) => [`onClick={() => ${callOf(v)}}`],
  wrap: (jsx) => component('SaveButton', jsx, { hooks: ['const notice = useNotice();'] }),
  render: (v) => <Preview v={v} />,
};
