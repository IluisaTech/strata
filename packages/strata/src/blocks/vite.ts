/**
 * The Vite plugin that writes `/.iluisa/blocks.json` into the build
 * (CONTRACTS §3).
 *
 *   import { iluisaBlocks } from '@iluisa/strata/blocks/vite';
 *   export default defineConfig({ plugins: [iluisaBlocks({ registry: 'src/blocks/registry.tsx' }), react()] });
 *
 * The registry module exports `registry` (or a default) made by
 * `createRegistry`. The plugin loads it through Vite once the client build
 * is done, adds where each block, page and part is defined (read from the
 * sources: the `type`, `route` and `key` must be string literals) and the
 * pictures in `public/` as `assets` (listed through the same Vite load), and
 * emits the file. It changes no module. Thumbnails are not made yet.
 */
import { blankComments } from '../slots/manifest';
import { BLOCKS_MANIFEST_PATH, type AssetRef, type BlocksManifest, type SourceRef } from './contract';
import { buildBlocksManifest, type BlocksRegistry } from './define';

export interface IluisaBlocksOptions {
  /** The registry module, relative to the Vite root. */
  registry: string;
  /** Where the manifest is written in the build output. Default `.iluisa/blocks.json`. */
  fileName?: string;
  /** Modules to scan for definitions. Default: `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs` outside `node_modules`. */
  include?: RegExp;
  /**
   * Load the registry another way (tests). Default: a Vite SSR load of
   * `registry`, which also lists the pictures in `public/`. A registry loaded
   * another way brings its own `assets` (`createRegistry({ assets })`).
   */
  load?: (absolutePath: string, root: string) => Promise<BlocksRegistry | LoadedRegistry>;
  onManifest?: (manifest: BlocksManifest) => void;
}

export interface BlocksPlugin {
  name: string;
  enforce: 'pre';
  configResolved(config: { root: string; publicDir?: string | false; build?: { ssr?: unknown } }): void;
  buildStart(): void;
  transform(code: string, id: string): null;
  generateBundle(this: { emitFile(file: { type: 'asset'; fileName: string; source: string }): string; error(message: string): never }): Promise<void>;
}

const DEFAULT_INCLUDE = /\.(?:[cm]?[jt]sx?)$/;
const IMAGE = /\.(png|jpe?g|webp|avif|gif|svg)$/i;

export interface DefinitionScan {
  blocks: Record<string, SourceRef>;
  pages: Record<string, SourceRef>;
  parts: Record<string, SourceRef>;
  problems: string[];
}

/** Where `defineBlock({ type })`, `definePage({ route })` and `definePart({ key })` are written in one file. */
export function scanDefinitions(code: string, file: string): DefinitionScan {
  const src = blankComments(code);
  const out: DefinitionScan = { blocks: {}, pages: {}, parts: {}, problems: [] };
  const lineAt = (i: number) => src.slice(0, i).split('\n').length;
  const calls: Array<[RegExp, 'blocks' | 'pages' | 'parts', string]> = [
    [/\bdefineBlock\s*\(\s*\{/g, 'blocks', 'type'],
    [/\bdefinePage\s*\(\s*\{/g, 'pages', 'route'],
    [/\bdefinePart\s*\(\s*\{/g, 'parts', 'key'],
  ];
  for (const [re, kind, field] of calls) {
    for (let m = re.exec(src); m; m = re.exec(src)) {
      const start = m.index + m[0].length;
      // The field in the call's own object (depth 1).
      let depth = 1;
      let found: string | null = null;
      let literal = true;
      for (let i = start; i < src.length && depth > 0; i++) {
        const c = src[i];
        if (c === '"' || c === "'" || c === '`') {
          const end = src.indexOf(c, i + 1);
          i = end < 0 ? src.length : end;
          continue;
        }
        if (c === '{' || c === '(' || c === '[') { depth++; continue; }
        if (c === '}' || c === ')' || c === ']') { depth--; continue; }
        if (depth === 1 && src.startsWith(field, i) && !/[\w$]/.test(src[i - 1] ?? '') ) {
          const rest = /^\s*:\s*(['"])([^'"\n]*)\1/.exec(src.slice(i + field.length));
          if (rest) { found = rest[2]; break; }
          if (/^\s*:/.test(src.slice(i + field.length))) { literal = false; break; }
        }
      }
      const line = lineAt(m.index);
      if (found === null) {
        out.problems.push(`${file}:${line}: ${m[0].replace(/\s*\(\s*\{$/, '')} needs \`${field}\` as a string literal${literal ? '' : ' (found an expression)'}`);
        continue;
      }
      if (out[kind][found]) out.problems.push(`${file}:${line}: ${field} "${found}" is defined twice`);
      out[kind][found] = { file, line };
    }
  }
  return out;
}

/** What the default load returns: the registry and the pictures it may point at. */
export interface LoadedRegistry {
  registry: BlocksRegistry;
  assets: AssetRef[];
}

const ASSETS_MODULE = '\0iluisa-blocks-assets';

/** `/public/img/a.png` (a root-relative glob key) as the served `/img/a.png`, or null for a non-picture. */
export function assetFromGlobKey(key: string, publicPrefix: string): AssetRef | null {
  if (!key.startsWith(`${publicPrefix}/`) || !IMAGE.test(key)) return null;
  const path = key.slice(publicPrefix.length);
  return path.split('/').some((part) => part.startsWith('.')) ? null : { path };
}

const joinPath = (root: string, p: string) => (p.startsWith('/') || /^[A-Za-z]:[\\/]/.test(p) ? p : `${root.replace(/[\\/]+$/, '')}/${p}`);
const relPath = (root: string, abs: string) => {
  const a = abs.split('\\').join('/');
  const r = `${root.split('\\').join('/').replace(/\/+$/, '')}/`;
  return a.startsWith(r) ? a.slice(r.length) : a;
};

async function viteLoad(absolutePath: string, root: string, publicDir: string | false): Promise<LoadedRegistry> {
  const vite = await import('vite');
  // The pictures come from an `import.meta.glob` over `public/` in the same load, so the plugin reads no files itself.
  const prefix = publicDir ? `/${relPath(root, publicDir)}` : '';
  const listing = {
    name: 'iluisa-blocks-assets',
    resolveId: (id: string) => (id === ASSETS_MODULE ? id : null),
    load: (id: string) => (id === ASSETS_MODULE
      ? (prefix && !prefix.startsWith('//') ? `export default Object.keys(import.meta.glob(${JSON.stringify(`${prefix}/**/*`)}, { query: '?url' }));` : 'export default [];')
      : null),
  };
  const server = await vite.createServer({
    root, configFile: false, logLevel: 'error', publicDir: false, plugins: [listing],
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: 'custom',
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  try {
    const mod = (await server.ssrLoadModule(absolutePath)) as { registry?: BlocksRegistry; default?: BlocksRegistry };
    const reg = mod.registry ?? mod.default;
    if (!reg?.manifest) throw new Error(`${absolutePath} exports no registry (use createRegistry)`);
    const keys = ((await server.ssrLoadModule(ASSETS_MODULE)) as { default: string[] }).default;
    const assets = keys.map((k) => assetFromGlobKey(k, prefix)).filter((a): a is AssetRef => !!a).sort((a, b) => (a.path < b.path ? -1 : 1));
    return { registry: reg, assets };
  } finally {
    await server.close();
  }
}

export function iluisaBlocks(options: IluisaBlocksOptions): BlocksPlugin {
  const include = options.include ?? DEFAULT_INCLUDE;
  const fileName = options.fileName ?? BLOCKS_MANIFEST_PATH.replace(/^\//, '');
  let root = process.cwd();
  let publicDir: string | false = '';
  let ssr = false;
  const scans = new Map<string, DefinitionScan>();

  const rel = (absolute: string) => relPath(root, absolute);

  return {
    name: 'iluisa-blocks',
    enforce: 'pre',
    configResolved(config) {
      root = config.root;
      publicDir = config.publicDir ?? joinPath(root, 'public');
      ssr = !!config.build?.ssr;
    },
    buildStart() { scans.clear(); },
    transform(code, id) {
      const path = id.split('?')[0];
      if (path.includes('/node_modules/') || path.startsWith('\0') || !include.test(path)) return null;
      if (/\bdefine(Block|Page|Part)\s*\(/.test(code)) scans.set(rel(path), scanDefinitions(code, rel(path)));
      else scans.delete(rel(path));
      return null;
    },
    async generateBundle() {
      if (ssr) return;
      const problems = [...scans.values()].flatMap((s) => s.problems);
      const merged = { blocks: {} as Record<string, SourceRef>, pages: {} as Record<string, SourceRef>, parts: {} as Record<string, SourceRef> };
      for (const s of scans.values()) for (const k of ['blocks', 'pages', 'parts'] as const) {
        for (const [name, ref] of Object.entries(s[k])) {
          if (merged[k][name]) problems.push(`${ref.file}:${ref.line}: "${name}" is also defined at ${merged[k][name].file}:${merged[k][name].line}`);
          merged[k][name] = ref;
        }
      }
      if (problems.length) this.error(`Blocks manifest:\n${problems.join('\n')}`);
      let loaded: BlocksRegistry | LoadedRegistry;
      try {
        const at = joinPath(root, options.registry);
        loaded = await (options.load ? options.load(at, root) : viteLoad(at, root, publicDir));
      } catch (e) {
        this.error(`Blocks manifest: couldn't load ${options.registry}: ${(e as Error).message}`);
      }
      const registry = 'registry' in loaded! ? (loaded as LoadedRegistry).registry : (loaded! as BlocksRegistry);
      const assets = 'registry' in loaded! ? (loaded as LoadedRegistry).assets : undefined;
      const manifest = buildBlocksManifest(registry, merged, assets);
      options.onManifest?.(manifest);
      this.emitFile({ type: 'asset', fileName, source: `${JSON.stringify(manifest, null, 2)}\n` });
    },
  };
}
