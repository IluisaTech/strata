import api from '@iluisa/strata/kit/docs/api.generated.json';
import { UNSET, type ConfiguratorConfig, type PropControl, type PropValues } from './types';

interface ApiProp { name: string; default?: string }
const API = api as unknown as Record<string, { props: ApiProp[] }>;

/** The values a config starts with. */
export function defaultsOf(config: ConfiguratorConfig): PropValues {
  return Object.fromEntries(config.controls.map((c) => [c.name, c.default]));
}

/** Is the control on screen for these values (`shownWhen`)? */
export function isShown(control: PropControl, values: PropValues): boolean {
  return !control.shownWhen || values[control.shownWhen] === true;
}

/**
 * The values the preview renders and the code prints: a control hidden by
 * `shownWhen` is cleared, and a boolean with a `reason` that is on fills its
 * reason prop when that is empty (T-36). Both sides read this, never the raw
 * control values.
 */
export function effectiveValues(config: ConfiguratorConfig, values: PropValues): PropValues {
  const out: PropValues = { ...defaultsOf(config), ...values };
  for (const c of config.controls) {
    if (!isShown(c, out)) out[c.name] = c.kind === 'boolean' ? false : c.kind === 'enum' ? UNSET : '';
  }
  for (const c of config.controls) {
    if (c.kind === 'boolean' && c.reason && out[c.name] === true) {
      const cur = out[c.reason.prop];
      if (cur === undefined || cur === '' || cur === UNSET) out[c.reason.prop] = c.reason.text;
    }
  }
  return out;
}

/**
 * The component's own default for a control, as a control value: from the
 * control (`componentDefault`), else the catalog (`api.generated.json`).
 * `undefined` when the component has none, so any set value is written.
 */
export function componentDefaultOf(config: ConfiguratorConfig, c: PropControl): string | boolean | undefined {
  if (c.componentDefault !== undefined) return c.componentDefault;
  const raw = API[config.tag]?.props.find((p) => p.name === c.name)?.default;
  if (raw === undefined) return c.kind === 'boolean' ? false : undefined;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return raw.replace(/^(['"`])(.*)\1$/, '$2');
}

const quote = (s: string) => (/["{}\n]/.test(s) ? `{${JSON.stringify(s)}}` : `"${s}"`);

/** The element alone: every controlled prop whose value differs from the component's own default. */
export function elementCode(config: ConfiguratorConfig, raw: PropValues): string {
  const values = effectiveValues(config, raw);
  const fixed = typeof config.fixed === 'function' ? config.fixed(values) : config.fixed ?? [];
  const attrs: string[] = [...fixed];
  let children = '';
  for (const c of config.controls) {
    const v = values[c.name];
    if (c.inCode === false || !isShown(c, values)) continue;
    if (c.kind === 'text' && c.children) { children = String(v); continue; }
    if (v === UNSET) continue;
    const def = componentDefaultOf(config, c);
    if (c.kind === 'text') {
      if (v === '' || (v === def && !c.required)) continue;
    } else if (v === def && !c.required) continue;
    if (c.kind === 'boolean') attrs.push(v ? c.name : `${c.name}={false}`);
    else if (c.kind === 'enum' && c.expr) attrs.push(`${c.name}={${v}}`);
    else attrs.push(`${c.name}=${quote(String(v))}`);
    // The reason is written beside the switch that needs it, unless its own control writes it.
    const reason = c.kind === 'boolean' && v === true ? c.reason : undefined;
    if (reason && !config.controls.some((x) => x.name === reason.prop && x.inCode !== false && isShown(x, values))) {
      attrs.push(`${reason.prop}=${quote(String(values[reason.prop]))}`);
    }
  }
  const open = attrs.length === 0
    ? `<${config.tag}`
    : attrs.join(' ').length + config.tag.length > 60
      ? `<${config.tag}\n${attrs.map((a) => `  ${a}`).join('\n')}\n`
      : `<${config.tag} ${attrs.join(' ')}`;
  if (!children) return `${open}${open.endsWith('\n') ? '' : ' '}/>`;
  return `${open}>${children}</${config.tag}>`;
}

/** The whole snippet: imports, then the element (or its wrapper). */
export function snippetCode(config: ConfiguratorConfig, raw: PropValues): string {
  const values = effectiveValues(config, raw);
  const el = elementCode(config, values);
  const body = config.wrap ? config.wrap(el, values) : el;
  return `${pruneImports(config.imports, body)}\n\n${body}\n`;
}

/** Drop named imports the body never uses (a config lists every component
 *  any setting can reach; a given setting may use fewer). */
function pruneImports(imports: string, body: string): string {
  return imports
    .split('\n')
    .map((line) => {
      const m = /^import \{([^}]*)\} from (.+)$/.exec(line.trim());
      if (!m) return line;
      const used = m[1]
        .split(',')
        .map((n) => n.trim())
        .filter((n) => n && new RegExp(`\\b${n.replace(/^type\s+/, '')}\\b`).test(body));
      if (!used.length) return null;
      const flat = `import { ${used.join(', ')} } from ${m[2]}`;
      // A long import breaks one name per line, as Prettier writes it.
      return flat.length <= 100 ? flat : `import {\n${used.map((n) => `  ${n},`).join('\n')}\n} from ${m[2]}`;
    })
    .filter((l): l is string => l !== null)
    .join('\n');
}
