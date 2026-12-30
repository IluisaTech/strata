import type { ReactNode } from 'react';

/**
 * A small TSX highlighter: enough to read an example, no dependency. Colours
 * are the kit's ink and tone roles, so both themes follow the tokens; green is
 * left to status.
 */
const RULES: [RegExp, string][] = [
  [/^\/\/[^\n]*|^\/\*[\s\S]*?\*\//, 'text-ink-faint italic'],
  [/^(['"`])(?:\\.|(?!\1)[^\\])*\1/, 'text-violet'],
  [/^<\/?[A-Za-z][\w.]*/, 'text-link'],
  [/^\b(?:import|from|export|default|function|return|const|let|type|interface|if|else|true|false|null|undefined|new|as)\b/, 'text-ink font-medium'],
  [/^[A-Za-z_][\w-]*(?==[{"'])/, 'text-ink-muted'],
  [/^\b\d[\d_.]*\b/, 'text-info'],
];

/** In a shell command a number is part of a version or a flag (`vite@6.1.1`), not a value: left plain. */
const SHELL_RULES = RULES.filter(([, cls]) => cls !== 'text-info');

export function highlight(code: string, lang: 'tsx' | 'shell' = 'tsx'): ReactNode[] {
  const rules = lang === 'shell' ? SHELL_RULES : RULES;
  const out: ReactNode[] = [];
  let plain = '';
  let i = 0;
  let k = 0;
  while (i < code.length) {
    const rest = code.slice(i);
    let hit: [string, string] | undefined;
    // An identifier in the middle of a word is never a token start.
    const prev = i > 0 ? code[i - 1] : '';
    if (!/[\w$]/.test(prev) || rest[0] === '<') {
      for (const [re, cls] of rules) {
        const m = re.exec(rest);
        if (m && m[0]) { hit = [m[0], cls]; break; }
      }
    }
    if (hit) {
      if (plain) { out.push(plain); plain = ''; }
      out.push(<span key={k++} className={hit[1]}>{hit[0]}</span>);
      i += hit[0].length;
    } else {
      plain += code[i];
      i += 1;
    }
  }
  if (plain) out.push(plain);
  return out;
}
