#!/usr/bin/env node
/**
 * The kit's API, extracted rather than written.
 *
 * Reads the barrel (`src/kit/index.ts`) with the TypeScript checker and writes,
 * for every exported component, the props it declares itself — name, type,
 * required, default (from the destructuring in the component's signature) and
 * the JSDoc on the prop. Props inherited from the DOM (`ButtonHTMLAttributes` …)
 * are summarised as one `extends` line rather than listed: they are the
 * platform's API, not ours.
 *
 *   node scripts/kit-api.mjs --write   → src/kit/docs/api.generated.json
 *   node scripts/kit-api.mjs --check   exit 1 when stale
 *
 * The gallery renders the API tables from that file, so a prop added to a
 * component without regenerating fails `kit/docs/docs.test.ts`, and a prop table
 * can never describe a component that no longer exists.
 */
import ts from 'typescript';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanBlock } from './public-comments.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const BARREL = join(ROOT, 'src/kit/index.ts');
export const OUT = join(ROOT, 'src/kit/docs/api.generated.json');
/**
 * Lazy entries (their own `exports` subpath, kept out of the barrel so its graph stays small), read beside the
 * barrel. The map entry is not one: its docs name it in `ENTRY_COMPONENTS` (docs.test.ts).
 */
export const LAZY_ENTRIES = [join(ROOT, 'src/kit/datetime/index.ts'), join(ROOT, 'src/kit/markdown.tsx'), join(ROOT, 'src/kit/map/index.ts'), join(ROOT, 'src/kit/markdown-editor/index.ts'), join(ROOT, 'src/kit/state/index.ts')];

function isComponentName(n) { return /^[A-Z][A-Za-z0-9]*$/.test(n) && !/^[A-Z0-9_]+$/.test(n); }

function declOf(sym, checker) {
  const s = sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym;
  return { sym: s, decl: s.valueDeclaration ?? s.declarations?.[0] };
}

/** The function node behind `function X()`, `const X = forwardRef(function X(…))`, `memo(…)`. */
function fnNode(decl) {
  if (!decl) return undefined;
  if (ts.isFunctionDeclaration(decl)) return decl;
  if (ts.isVariableDeclaration(decl) && decl.initializer) {
    let e = decl.initializer;
    while (e && ts.isCallExpression(e)) e = e.arguments[0];
    if (e && (ts.isArrowFunction(e) || ts.isFunctionExpression(e))) return e;
  }
  return undefined;
}

function defaultsOf(fn) {
  const out = {};
  const p = fn?.parameters?.[0];
  const collect = (pattern) => {
    for (const el of pattern.elements) {
      if (el.initializer && ts.isIdentifier(el.propertyName ?? el.name)) {
        out[(el.propertyName ?? el.name).text] = el.initializer.getText();
      }
    }
  };
  if (p && ts.isObjectBindingPattern(p.name)) collect(p.name);
  // `const { a = 1 } = props` in the body (Button's shape).
  if (fn?.body && ts.isBlock(fn.body)) {
    for (const st of fn.body.statements) {
      if (!ts.isVariableStatement(st)) continue;
      for (const d of st.declarationList.declarations) {
        if (ts.isObjectBindingPattern(d.name) && d.initializer) {
          const init = d.initializer.getText();
          if (/^props\b/.test(init) || /^\(props/.test(init)) collect(d.name);
        }
      }
    }
  }
  return out;
}

/**
 * A prop's JSDoc as reader-facing markdown: wrapped lines joined into one, but a
 * list item (`- `, `1. `) starts its own line and a blank line stays a paragraph
 * break, so the site can render the list. Tags are not part of the comment text
 * and never reach the docs.
 */
export function docText(raw) {
  const out = [];
  for (const line of raw.split('\n').map((l) => l.trim())) {
    if (!line) { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    const item = /^([-*]|\d+\.)\s/.test(line);
    if (!item && out.length && out[out.length - 1] !== '') out[out.length - 1] += ` ${line}`;
    else out.push(line);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.join('\n').replace(/\n\n(?=([-*]|\d+\.)\s)/g, '\n').replace(/[ \t]+/g, ' ').trim();
}

function isOurs(decl) {
  const f = decl.getSourceFile().fileName;
  return !f.includes('node_modules');
}

/** The members of `propsType` as table rows, and the DOM interfaces they inherit. */
function membersOf(checker, propsType, decl, defaults) {
  const props = [];
  const inherited = new Set();
  for (const prop of checker.getPropertiesOfType(propsType)) {
    const pd = prop.valueDeclaration ?? prop.declarations?.[0];
    if (!pd) continue;
    if (!isOurs(pd)) {
      // Name the DOM interface it came from, once.
      const owner = pd.parent && ts.isInterfaceDeclaration(pd.parent) ? pd.parent.name.text : 'DOM attributes';
      if (!/^(DOMAttributes|AriaAttributes)$/.test(owner)) inherited.add(owner);
      else inherited.add(owner === 'AriaAttributes' ? 'AriaAttributes' : 'DOMAttributes');
      continue;
    }
    const t = checker.getTypeOfSymbolAtLocation(prop, decl);
    let typeText = checker.typeToString(t, undefined, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseSingleQuotesForStringLiteralType);
    typeText = typeText.replace(/import\("[^"]+"\)\./g, '');
    // A named union of a few literals reads as its values: `ToastPlacement` → `'bottom-right' | 'top-right'`.
    const named = typeText.replace(/ \| undefined$/, '');
    if (/^[A-Z]\w*$/.test(named) && t.isUnion()) {
      const lits = t.types.filter((m) => !(m.flags & ts.TypeFlags.Undefined));
      if (lits.length > 1 && lits.length <= 6 && lits.every((m) => m.isLiteral() || (m.flags & ts.TypeFlags.BooleanLiteral))) {
        typeText = lits.map((m) => checker.typeToString(m, undefined, ts.TypeFormatFlags.UseSingleQuotesForStringLiteralType)).join(' | ')
          + (named === typeText ? '' : ' | undefined');
      }
    }
    // A union of literals written in place keeps the author's order (`'md' | 'lg' | 'xl' | 'full'`), not the checker's.
    const node = prop.valueDeclaration && prop.valueDeclaration.type;
    if (node && ts.isUnionTypeNode(node) && node.types.every((m) => ts.isLiteralTypeNode(m))) {
      typeText = node.types.map((m) => m.getText().replace(/^"(.*)"$/, "'$1'")).join(' | ');
    }
    if (typeText.length > 160) typeText = `${typeText.slice(0, 157)}…`;
    const doc = docText(ts.displayPartsToString(prop.getDocumentationComment(checker)));
    // A prop marked `@deprecated` says so in the props table, with its reader text.
    const dep = prop.getJsDocTags(checker).find((t) => t.name === 'deprecated');
    const depText = dep ? cleanBlock(`/** @deprecated ${docText(ts.displayPartsToString(dep.text ?? []))} */`)
      .replace(/^\/\*\*|\*\/$/g, '').split('\n').map((l) => l.replace(/^\s*\*\s?/, '').trim()).join(' ')
      .replace(/^\s*@deprecated\s*/, '').trim() : '';
    const deprecated = dep ? depText || true : undefined;
    // A default the code cannot show (an options object, a fallback inside the body) is written \`@default\`.
    const defTag = prop.getJsDocTags(checker).find((t) => t.name === 'default');
    const tagDefault = defTag ? ts.displayPartsToString(defTag.text ?? []).trim() : '';
    const optional = !!(prop.flags & ts.SymbolFlags.Optional);
    // An optional member's \`| undefined\` is what "optional" already says.
    if (optional) typeText = typeText.replace(/ \| undefined$/, '');
    props.push({
      name: prop.name,
      type: typeText,
      required: !optional,
      ...(defaults[prop.name] !== undefined ? { default: defaults[prop.name] } : tagDefault ? { default: tagDefault } : {}),
      ...(doc ? { doc } : {}),
      ...(deprecated !== undefined ? { deprecated } : {}),
    });
  }
  const rankOf = (p) => (p.required ? 0 : p.deprecated ? 2 : 1);
  props.sort((a, b) => rankOf(a) - rankOf(b));
  return { props, inherited };
}

/**
 * The two functions an app calls rather than renders, documented like a
 * component: `confirmDialog(options)` by its options, `useNotice()` by what it
 * returns.
 */
export const FUNCTIONS = {
  filterItems: 'signature',
  resolveRange: 'signature',
  shiftRange: 'signature',
  zoomOut: 'signature',
  confirmDialog: 'options',
  noticeDialog: 'options',
  pushToast: 'options',
  useNotice: 'returns',
  useKit: 'returns',
  useResource: 'returns',
  useTransferProgress: 'returns',
  formatUsd: 'signature',
  formatTransferBytes: 'signature',
  useUrlState: 'signature',
  useUrlStates: 'signature',
  usePersistedState: 'signature',
  useListState: 'returns',
  useAction: 'returns',
  useUnsavedChanges: 'returns',
  useDictation: 'returns',
  useDictationShortcut: 'options',
  micProblemText: 'signature',
};

/** Types an app writes values of, documented by their fields: a `DataTable`'s `Column<T>`. */
export const TYPES = { Column: 'fields' };

export function extract() {
  const program = ts.createProgram([BARREL, ...LAZY_ENTRIES], {
    jsx: ts.JsxEmit.ReactJSX, strict: true, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler, skipLibCheck: true, noEmit: true, allowImportingTsExtensions: true,
    resolveJsonModule: true, esModuleInterop: true,
  });
  const checker = program.getTypeChecker();
  const exports = [BARREL, ...LAZY_ENTRIES].flatMap((f) => checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(f))));
  const result = {};
  for (const exp of exports) {
    if (!isComponentName(exp.name)) continue;
    const { sym, decl } = declOf(exp, checker);
    if (!decl || !(sym.flags & (ts.SymbolFlags.Function | ts.SymbolFlags.Variable))) continue;
    const type = checker.getTypeOfSymbolAtLocation(sym, decl);
    const sigs = type.getCallSignatures();
    let propsType;
    if (sigs.length) {
      const p0 = sigs[0].getParameters()[0];
      if (p0) propsType = checker.getTypeOfSymbolAtLocation(p0, decl);
    } else {
      const fn = fnNode(decl);
      const p0 = fn?.parameters?.[0];
      if (p0) propsType = checker.getTypeAtLocation(p0);
    }
    if (!propsType) {
      const fn = fnNode(decl);
      if (!fn) continue; // not a component (a hook, a constant)
      result[exp.name] = { file: relative(ROOT, decl.getSourceFile().fileName), props: [], extends: [] };
      continue;
    }
    const ret = sigs[0] ? checker.typeToString(sigs[0].getReturnType()) : 'JSX';
    if (sigs.length && !/Element|ReactNode|null/.test(ret)) continue; // a function that is not a component
    const defaults = defaultsOf(fnNode(decl));
    const { props, inherited } = membersOf(checker, propsType, decl, defaults);
    result[exp.name] = {
      file: relative(ROOT, decl.getSourceFile().fileName),
      props,
      extends: [...inherited].filter((x) => !/^(DOMAttributes|AriaAttributes|Attributes|RefAttributes)$/.test(x)).sort(),
    };
  }
  for (const exp of exports) {
    const shape = FUNCTIONS[exp.name];
    if (!shape) continue;
    const { sym, decl } = declOf(exp, checker);
    const sig = checker.getTypeOfSymbolAtLocation(sym, decl).getCallSignatures()[0];
    const target = shape === 'options' ? checker.getTypeOfSymbolAtLocation(sig.getParameters()[0], decl) : shape === 'returns' ? sig.getReturnType() : null;
    const { props } = target ? membersOf(checker, target, decl, {}) : { props: [] };
    const doc = docText(ts.displayPartsToString(sig.getDocumentationComment(checker)));
    result[exp.name] = {
      file: relative(ROOT, decl.getSourceFile().fileName),
      kind: shape,
      ...(doc ? { doc } : {}),
      signature: `${exp.name}(${sig.getParameters().map((p) => {
        const pd = p.valueDeclaration;
        const optional = !!(pd && ts.isParameter(pd) && (pd.questionToken || pd.initializer));
        // A destructured parameter has no name of its own: it is the options.
        const name = p.name.startsWith('__') ? 'options' : p.name;
        return `${name}${optional ? '?' : ''}: ${checker.typeToString(checker.getTypeOfSymbolAtLocation(p, decl))}`;
      }).join(', ')}): ${checker.typeToString(sig.getReturnType())}`.replace(/\?: ([^;]+?) \| undefined;/g, '?: $1;'),
      props,
      extends: [],
    };
  }
  for (const exp of exports) {
    if (!TYPES[exp.name]) continue;
    const { sym, decl } = declOf(exp, checker);
    const { props } = membersOf(checker, checker.getDeclaredTypeOfSymbol(sym), decl, {});
    const doc = docText(ts.displayPartsToString(sym.getDocumentationComment(checker)));
    const params = decl.typeParameters?.length ? `<${decl.typeParameters.map((t) => t.name.text).join(', ')}>` : '';
    result[exp.name] = {
      file: relative(ROOT, decl.getSourceFile().fileName),
      kind: TYPES[exp.name],
      ...(doc ? { doc } : {}),
      signature: `interface ${exp.name}${params}`,
      props,
      extends: [],
    };
  }
  const sorted = Object.fromEntries(Object.keys(result).sort().map((k) => [k, result[k]]));
  return `${JSON.stringify(sorted, null, 2)}\n`;
}

function main(argv) {
  const next = extract();
  let cur = '';
  try { cur = readFileSync(OUT, 'utf8'); } catch { /* first run */ }
  if (argv.includes('--check')) {
    if (cur !== next) { console.error('kit API is stale — run node scripts/kit-api.mjs --write'); return 1; }
    console.log('kit API current'); return 0;
  }
  if (argv.includes('--write')) {
    writeFileSync(OUT, next);
    console.log(`kit API: ${Object.keys(JSON.parse(next)).length} components → ${relative(ROOT, OUT)}`);
    return 0;
  }
  console.error('usage: node scripts/kit-api.mjs --write | --check');
  return 2;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(main(process.argv.slice(2)));
