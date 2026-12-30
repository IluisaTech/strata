/**
 * The Vite plugin that writes `/.iluisa/slots.json` into the build.
 *
 *   import { iluisaSlots } from '@iluisa/strata/slots/vite';
 *   export default defineConfig({ plugins: [iluisaSlots(), react()] });
 *
 * It reads each source module before any other transform (so `source.line` is
 * the line in the file as written) and the HTML entry, collects every slot,
 * and fails the build on a duplicate ID or a slot it cannot read. It changes
 * no module: the rendered HTML is the same with or without it.
 */
import { buildManifest, formatProblems, scanSource, type ManifestSlot, type SlotManifest } from './manifest';

export interface IluisaSlotsOptions {
  /** Modules to read. Default: `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs` outside `node_modules`. */
  include?: RegExp;
  /** Where the manifest is written in the build output. Default `.iluisa/slots.json`. */
  fileName?: string;
  /** Called with the manifest once it is built (tests, or a host that also writes it elsewhere). */
  onManifest?: (manifest: SlotManifest) => void;
}

/** The part of Vite's plugin interface this plugin uses, so the kit needs no Vite types. */
export interface SlotsPlugin {
  name: string;
  enforce: 'pre';
  configResolved(config: { root: string; build?: { ssr?: unknown } }): void;
  buildStart(): void;
  transform(code: string, id: string): null;
  transformIndexHtml: { order: 'pre'; handler(html: string, ctx: { filename?: string; path?: string }): string };
  generateBundle(this: { emitFile(file: { type: 'asset'; fileName: string; source: string }): string; error(message: string): never }): void;
}

const DEFAULT_INCLUDE = /\.(?:[cm]?[jt]sx?)$/;

export function iluisaSlots(options: IluisaSlotsOptions = {}): SlotsPlugin {
  const include = options.include ?? DEFAULT_INCLUDE;
  const fileName = options.fileName ?? '.iluisa/slots.json';
  let root = process.cwd();
  let ssr = false;
  const perFile = new Map<string, ManifestSlot[]>();
  const problems = new Map<string, string>();

  const rel = (absolute: string) => {
    const path = absolute.split('\\').join('/');
    const base = `${root.split('\\').join('/').replace(/\/$/, '')}/`;
    return path.startsWith(base) ? path.slice(base.length) : path;
  };
  const read = (code: string, absolute: string) => {
    const file = rel(absolute);
    const { slots, problems: found } = scanSource(code, file);
    if (slots.length) perFile.set(file, slots); else perFile.delete(file);
    if (found.length) problems.set(file, formatProblems(found)); else problems.delete(file);
  };

  return {
    name: 'iluisa-slots',
    enforce: 'pre',
    configResolved(config) {
      root = config.root;
      ssr = !!config.build?.ssr;
    },
    buildStart() {
      perFile.clear();
      problems.clear();
    },
    transform(code, id) {
      const path = id.split('?')[0];
      if (path.includes('/node_modules/') || path.startsWith('\0') || !include.test(path)) return null;
      // Only files that can declare a slot are read.
      if (code.includes('<Slot') || code.includes('data-iluisa-slot=')) read(code, path);
      else { perFile.delete(rel(path)); problems.delete(rel(path)); }
      return null;
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (html.includes('data-iluisa-slot=')) read(html, ctx.filename ?? `${root}${ctx.path ?? '/index.html'}`);
        return html;
      },
    },
    generateBundle() {
      const { manifest, problems: duplicates } = buildManifest(perFile.values());
      const all = [...problems.values(), ...(duplicates.length ? [formatProblems(duplicates)] : [])];
      if (all.length) this.error(`Slot manifest:\n${all.join('\n')}`);
      options.onManifest?.(manifest);
      // The server bundle of a prerendering site carries the same modules; the manifest ships with the client build.
      if (ssr) return;
      this.emitFile({ type: 'asset', fileName, source: `${JSON.stringify(manifest, null, 2)}\n` });
    },
  };
}
