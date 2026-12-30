import { useState } from 'react';
import { Button, Dialog } from '@iluisa/strata/kit';
import { UNSET, component, opt, type ConfiguratorConfig, type PropValues } from './types';

/**
 * The trigger, the same in the preview and the code: its label is a control,
 * and a destructive action is `variant="danger"` at secondary weight (T-35).
 */
const trigger = (v: PropValues) => ({
  variant: v.tone === 'danger' ? ('danger' as const) : ('secondary' as const),
  label: String(v.trigger || 'Open'),
});

function Preview({ v }: { v: PropValues }) {
  const [open, setOpen] = useState(false);
  const t = trigger(v);
  return (
    <>
      <Button variant={t.variant} onClick={() => setOpen(true)}>{t.label}</Button>
      <Dialog
        open={open}
        kind="confirm"
        title={String(v.title)}
        body={opt(v.body)}
        tone={v.tone === 'danger' ? 'danger' : undefined}
        confirmLabel={opt(v.confirmLabel)}
        requireText={opt(v.requireText)}
        focusCancel={v.focusCancel === 'true' ? true : v.focusCancel === 'false' ? false : undefined}
        onConfirm={() => setOpen(false)}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

export const config: ConfiguratorConfig = {
  slug: 'dialog',
  tag: 'Dialog',
  imports: "import { useState } from 'react';\nimport { Button, Dialog } from '@iluisa/strata/kit';",
  controls: [
    { name: 'trigger', label: '<Button>', kind: 'text', default: 'Delete cluster…', inCode: false },
    { name: 'title', required: true, kind: 'text', default: 'Delete rack-07?' },
    { name: 'body', kind: 'text', multiline: true, default: 'Its 4 nodes are drained and released. This cannot be undone.' },
    { name: 'tone', kind: 'enum', options: ['default', 'danger'], default: 'danger', componentDefault: 'default' },
    { name: 'confirmLabel', kind: 'text', default: 'Delete cluster' },
    // An irreversible delete of a named thing asks for the name (T-35).
    { name: 'requireText', kind: 'text', default: 'rack-07' },
    // Unset, a danger confirm starts on Cancel and any other on the action; set, it says which.
    { name: 'focusCancel', kind: 'enum', options: [UNSET, 'true', 'false'], default: UNSET, expr: true },
  ],
  fixed: ['open={open}', 'kind="confirm"', 'onConfirm={() => setOpen(false)}', 'onClose={() => setOpen(false)}'],
  render: (v) => <Preview v={v} />,
  wrap: (jsx, v) => {
    const t = trigger(v);
    // Named for what it does ("Delete cluster" → DeleteCluster), never a generic "Confirm": the name says the action.
    const name = t.label.replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'ConfirmAction';
    return component(/^[A-Z]/.test(name) ? name : `Action${name}`, `<>\n  <Button${t.variant === 'secondary' ? '' : ` variant="${t.variant}"`} onClick={() => setOpen(true)}>${/[{}<>]/.test(t.label) ? `{${JSON.stringify(t.label)}}` : t.label}</Button>\n${jsx.split('\n').map((l) => `  ${l}`).join('\n')}\n</>`, {
      hooks: ['const [open, setOpen] = useState(false);'],
    });
  },
};
