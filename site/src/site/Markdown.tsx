import { Fragment, type ReactNode } from 'react';

/**
 * The small markdown a prop's JSDoc uses: `code`, **bold**, *emphasis*,
 * paragraphs and `- ` / `1. ` lists. Nothing else is interpreted; the text
 * is never set as HTML.
 */
const LINK = 'text-accent';

/** A link target the docs may render: same-site paths and https only. */
const safeHref = (href: string) => (/^(https:\/\/|#|[a-z0-9./_-]+$)/i.test(href) && !/^javascript:/i.test(href) ? href : undefined);

/** Plain text with every taste rule id (`T-07`) linked to its rule on the taste page. */
export function ruleLinks(text: string, key = 0): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\bT-\d{2}\b/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(<a key={`r${key}-${m.index}`} className={LINK} href={`#/taste/${m[0]}`} data-rule-link>{m[0]}</a>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(...ruleLinks(text.slice(last, m.index), i++));
    const tok = m[0];
    // The chip's padding is narrow (0.125rem) so "`x`." does not read as "x ."
    // A token stays whole on one line; only a long call (over 40 characters) may wrap.
    if (tok.startsWith('`')) out.push(<code key={i++} className={`rounded-sm bg-sunken px-0.5 font-mono text-xs text-ink ${tok.length > 42 ? 'break-words' : 'whitespace-nowrap'}`}>{tok.slice(1, -1)}</code>);
    // Bold is parsed again inside, so "**`AsyncRegion` retimed.**" draws the code chip, not the backticks.
    else if (tok.startsWith('**')) out.push(<strong key={i++} className="font-medium text-ink">{inline(tok.slice(2, -2))}</strong>);
    else if (tok.startsWith('[')) {
      const [, label, href] = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok) ?? [];
      const to = safeHref(href ?? '');
      out.push(to ? <a key={i++} className={LINK} href={to}>{label}</a> : label);
    } else out.push(<em key={i++}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(...ruleLinks(text.slice(last), i++));
  return out;
}

type Block = { kind: 'p'; text: string } | { kind: 'ul' | 'ol'; items: string[] };

export function blocks(md: string): Block[] {
  const out: Block[] = [];
  for (const raw of md.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const ul = /^[-*]\s+(.*)$/.exec(line);
    const ol = /^\d+\.\s+(.*)$/.exec(line);
    const kind = ul ? 'ul' : ol ? 'ol' : 'p';
    const text = (ul ?? ol)?.[1] ?? line;
    const prev = out[out.length - 1];
    if (kind !== 'p' && prev && prev.kind === kind) prev.items.push(text);
    else if (kind === 'p') out.push({ kind, text });
    else out.push({ kind, items: [text] });
  }
  return out;
}

export function Markdown({ text, className = '' }: { text: string; className?: string }) {
  const bs = blocks(text);
  return (
    <div className={`space-y-1.5 ${className}`} data-md>
      {bs.map((b, i) => (
        <Fragment key={i}>
          {b.kind === 'p' && <p>{inline(b.text)}</p>}
          {b.kind === 'ul' && <ul className="list-disc space-y-0.5 pl-4">{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ul>}
          {b.kind === 'ol' && <ol className="list-decimal space-y-0.5 pl-4">{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</ol>}
        </Fragment>
      ))}
    </div>
  );
}
