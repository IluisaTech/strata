import { createElement, type ReactNode } from 'react';
import { Button, StateMessage } from '@iluisa/strata/kit';

/** One control in a configurator. */
export type PropControl = ControlBase & (
  | { name: string; kind: 'enum'; options: readonly string[]; default: string; label?: string; /** Emit as `name={value}` (an expression) rather than a string. */ expr?: boolean }
  | { name: string; kind: 'boolean'; default: boolean; label?: string; /**
     * The prop that says why, written whenever this one is on (T-36: a
     * disabled control carries its reason). When that prop's own control is
     * empty, `text` is used, in the preview and in the code alike.
     */ reason?: { prop: string; text: string } }
  | { name: string; kind: 'text'; default: string; label?: string; /** The JSX children rather than a prop. */ children?: boolean; /** A sentence, edited in a textarea. */ multiline?: boolean });

interface ControlBase {
  /** A required prop: always written, even at its starting value. */
  required?: boolean;
  /** `false`: the control feeds `fixed` (a derived attribute) and is not written itself. */
  inCode?: false;
  /**
   * The component's own default for this prop, when the catalog has none
   * recorded (`api.generated.json` is read first). A value equal to it is
   * left out of the code; any other value is written.
   */
  componentDefault?: string | boolean;
  /** Shown, rendered and written only while the named boolean control is on. */
  shownWhen?: string;
}

export type PropValues = Record<string, string | boolean>;

/**
 * A component's "Try it" block: the key props, one render and the code for
 * the same values. `render` and the generated code read the same
 * `PropValues` (after `effectiveValues`), and every data literal the code
 * prints is the one the preview renders, so the preview is what the code
 * says. `configs.test.tsx` runs each snippet and compares the props it
 * passes with the preview's.
 */
export interface ConfiguratorConfig {
  /** The page slug this config belongs to. */
  slug: string;
  /** The JSX tag the code names (`Button`, `StatusTag`). */
  tag: string;
  /** The import line(s) the snippet needs. */
  imports: string;
  controls: PropControl[];
  /** Attributes always written, before the controlled ones (`onClick={save}`). */
  fixed?: string[] | ((values: PropValues) => string[]);
  /** Draws the preview for the current values. */
  render: (values: PropValues) => ReactNode;
  /**
   * Wraps the element's JSX into a complete snippet (state, a trigger). The
   * argument is the element as generated; the result is shown as is.
   */
  wrap?: (jsx: string, values: PropValues) => string;
}

/** The option that means "not set": the prop is left out. */
export const UNSET = '(none)';

/** A control value as the prop it renders: `undefined` for `UNSET`. */
export function opt<T extends string>(v: string | boolean | undefined): T | undefined {
  return v === UNSET || v === undefined || v === '' ? undefined : (v as T);
}

/** Indent every non-empty line of a block by `n` spaces. */
export const indent = (s: string, n: number) => s.split('\n').map((l) => (l ? `${' '.repeat(n)}${l}` : l)).join('\n');

/** A snippet's component: `export default function Name() { … return (<jsx>); }`, with optional lines before it and hooks inside it. */
export function component(name: string, jsx: string, opts: { before?: string[]; hooks?: string[] } = {}): string {
  return [
    ...(opts.before?.length ? [...opts.before, ''] : []),
    `export default function ${name}() {`,
    ...(opts.hooks ?? []).map((h) => `  ${h}`),
    '  return (',
    indent(jsx, 4),
    '  );',
    '}',
  ].join('\n');
}

/**
 * A data literal as TypeScript source, so a snippet prints the very value the
 * preview renders: `[{ id: '1', title: 'Build' }]`. A function prints as
 * `() => {}` (the snippet's handler stub). Short objects stay on one line;
 * an array of objects puts one per line.
 */
export function lit(x: unknown, depth = 0): string {
  if (typeof x === 'function') return '() => {}';
  if (typeof x === 'string') return `'${x.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  if (typeof x === 'number' || typeof x === 'boolean') return String(x);
  if (x === null || x === undefined) return 'undefined';
  if (Array.isArray(x)) {
    const items = x.map((v) => lit(v, depth + 1));
    const flat = `[${items.join(', ')}]`;
    if (flat.length <= 60 && !items.some((s) => s.startsWith('{'))) return flat;
    const pad = '  '.repeat(depth + 1);
    return `[\n${items.map((s) => `${pad}${s},`).join('\n')}\n${'  '.repeat(depth)}]`;
  }
  const entries = Object.entries(x as Record<string, unknown>).filter(([, v]) => v !== undefined);
  const parts = entries.map(([k, v]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`}: ${lit(v, depth + 1)}`);
  const flat = `{ ${parts.join(', ')} }`;
  // A long object breaks one field per line, so a snippet reads without a sideways scroll.
  if (flat.length <= 90) return flat;
  const pad = '  '.repeat(depth + 1);
  return `{\n${parts.map((s) => `${pad}${s},`).join('\n')}\n${'  '.repeat(depth)}}`;
}

/**
 * What a state needs beside itself to follow the house rules, for the
 * preview and as code alike: a failed read passes the thrown value and a
 * retry (T-18); an empty one says what to do next (T-38). `noun` and `next`
 * word the empty message ("No services yet." / "Create a service").
 */
export const DEMO_ERROR_MESSAGE = 'The cluster API did not answer (503).';
export function stateExtras(v: string | boolean | undefined, noun: string, next: string): {
  props: { error?: unknown; onRetry?: () => void; empty?: ReactNode };
  attrs: string[];
} {
  if (v === 'error') {
    return {
      props: { error: new Error(DEMO_ERROR_MESSAGE), onRetry: () => {} },
      attrs: [`error={new Error('${DEMO_ERROR_MESSAGE}')}`, 'onRetry={() => {}}'],
    };
  }
  if (v === 'empty') {
    return {
      props: { empty: createElement(StateMessage, { kind: 'empty', compact: true, what: `No ${noun} yet.`, action: createElement(Button, { size: 'sm' }, next) }) },
      attrs: [`empty={<StateMessage kind="empty" compact what="No ${noun} yet." action={<Button size="sm">${next}</Button>} />}`],
    };
  }
  return { props: {}, attrs: [] };
}

/** A `state` control as the prop: `ready` is what a component with no state draws, so it is left unset. */
export const stateOf = (v: string | boolean | undefined) =>
  (v === 'ready' || v === undefined || v === UNSET ? undefined : v) as 'loading' | 'refreshing' | 'stale' | 'empty' | 'error' | 'denied' | undefined;
