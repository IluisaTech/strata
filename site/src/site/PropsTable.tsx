import api from '@iluisa/strata/kit/docs/api.generated.json';
import { DataTable, type Column } from '@iluisa/strata/kit';
import { Markdown } from './Markdown';

interface PropDoc { name: string; type: string; required: boolean; default?: string; doc?: string; deprecated?: string | true }
interface ComponentApi { file: string; kind?: 'options' | 'returns' | 'signature' | 'fields'; signature?: string; doc?: string; props: PropDoc[]; extends: string[] }
export const API = api as unknown as Record<string, ComponentApi>;


/** True when the outer parentheses of `t` enclose all of it: `((row: T) => void)`, not `(a) => (b)`. */
function wrapped(t: string): boolean {
  if (!t.startsWith('(') || !t.endsWith(')')) return false;
  let depth = 0;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === '(') depth++;
    else if (t[i] === ')' && --depth === 0 && i < t.length - 1) return false;
  }
  return true;
}

/** A prop's type as a reader writes it: no `| undefined` (the Prop column says optional), and no parentheses left around a lone function type. */
export const typeText = (t: string) => {
  const s = t.replace(/ \| undefined$/, '').replace(/\s+/g, ' ');
  return wrapped(s) ? s.slice(1, -1) : s;
};

/** The table's columns. A return value has no "required" and no default: those belong to inputs. */
const columns = (first: string, input = true): Column<PropDoc>[] => [
  {
    key: 'name', header: first, width: '11rem', render: (p) => (
      <>
        <span className={`font-mono text-xs ${p.deprecated ? 'text-ink-muted line-through' : 'text-ink'}`}>{p.name}{input && p.required ? <span className="text-ink-muted"> (required)</span> : null}</span>
        {p.deprecated && <span className="block text-meta text-ink-muted" data-prop-deprecated>Deprecated</span>}
      </>
    ),
  },
  { key: 'type', header: 'Type', width: '16rem', render: (p) => <code className="break-words font-mono text-xs text-ink-muted">{typeText(p.type)}</code> },
  ...(input ? [{ key: 'default', header: 'Default', width: '7rem', render: (p: PropDoc) => p.default ? <code className="whitespace-nowrap font-mono text-xs text-ink-muted">{p.default}</code> : <span className="text-ink-faint">—</span> }] : []),
  {
    key: 'doc', header: 'Description', flex: true, render: (p) => {
      // A deprecated prop leads with what to use instead.
      const text = p.deprecated ? `**Deprecated.** ${typeof p.deprecated === 'string' ? p.deprecated : ''}` : p.doc;
      return text ? <Markdown text={text} className="text-small text-ink-muted" /> : <span className="text-ink-faint">—</span>;
    },
  },
];
const COLUMNS = columns('Prop');
/** A function's table: its options object, or the members of what it returns; a type's: its fields. */
const FN_COLUMNS = { options: columns('Option'), returns: columns('Returns', false), fields: columns('Field') };

/** One export's props, generated from the TypeScript (`api.generated.json`). */
export function PropsTable({ name }: { name: string }) {
  const c = API[name];
  if (!c) return <p className="text-small text-ink-muted">No props recorded for {name}.</p>;
  const rows = c.props.filter((p) => p.name !== 'className' || c.props.length === 1);
  const head = (
    <>
      {c.signature && <p className="text-small text-ink-muted" data-signature><code className="break-words font-mono text-xs text-ink">{c.signature}</code></p>}
      {c.doc && <Markdown text={c.doc} className="text-small text-ink-muted" />}
    </>
  );
  // A function that takes plain arguments, or a component with no props, needs no table.
  if (c.kind === 'signature' || rows.length === 0) {
    return (
      <div className="space-y-2" data-props={name}>
        {head}
        {!c.kind && <p className="text-small text-ink-muted" data-no-props><code className="font-mono text-xs text-ink">{name}</code> takes no props.</p>}
      </div>
    );
  }
  return (
    <div className="space-y-2" data-props={name}>
      {head}
      <DataTable
        caption={c.kind ? `${name} ${c.kind === 'options' ? 'options' : c.kind === 'fields' ? 'fields' : 'return value'}` : `${name} props`}
        columns={c.kind ? FN_COLUMNS[c.kind] : COLUMNS}
        rows={rows}
        rowKey={(p) => p.name}
        dense
        height="auto"
        valign="top"
      />
      {c.extends.length > 0 && (
        <p className="text-xs text-ink-muted">Also takes the native {c.extends.filter((e) => e !== 'HTMLAttributes').join(', ') || 'HTML'} attributes.</p>
      )}
    </div>
  );
}
