/**
 * `CommandBlock` — a command or a DNS record to copy.
 *
 * The text is the server's: the kit draws it, never builds it. A command sits
 * on the terminal surface (dark in both themes) in JetBrains Mono, with Copy
 * and an optional Download (a join file, a manifest). A DNS record is its
 * type, name and value, each name and value with its own Copy, in a light
 * well (the page's sunken surface): a record is data to read beside a
 * readout, not a terminal. Copy uses the async clipboard and falls back to a
 * hidden text area and `execCommand('copy')` where the clipboard is not
 * available (an insecure origin, an older webview); when both fail it says so.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { Button, LinkButton } from './Button';
import { useScrollEdges } from './useScrollEdges';

/**
 * Put text on the clipboard. Resolves `true` when it got there.
 * `navigator.clipboard` first; a selected, off-screen text area and
 * `document.execCommand('copy')` when that is missing or refused.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Refused (permissions, an insecure origin): try the fallback.
  }
  if (typeof document === 'undefined') return false;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '-1000px';
  area.style.opacity = '0';
  document.body.appendChild(area);
  const active = document.activeElement as HTMLElement | null;
  area.select();
  let ok = false;
  try {
    ok = typeof document.execCommand === 'function' && document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(area);
  active?.focus?.();
  return ok;
}

export type CopyState = 'idle' | 'copied' | 'failed';

export function useCopy(onCopied?: () => void): [CopyState, (text: string) => void] {
  const [state, setState] = useState<CopyState>('idle');
  useEffect(() => {
    if (state === 'idle') return undefined;
    const t = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(t);
  }, [state]);
  return [state, (text: string) => { void copyText(text).then((ok) => { setState(ok ? 'copied' : 'failed'); if (ok) onCopied?.(); }); }];
}

/**
 * The block's Copy button on its own, for a page that puts Copy on its control
 * row (for example a two-way switch and Copy on one line)
 * and passes `copy={false}` to the block.
 *
 * @deprecated Since 0.2.0: use `CopyButton variant="text"`. See `DEPRECATIONS` (from `@iluisa/strata/kit`) and the README's "Folded names".
 */
export function CopyCommandButton({ text, label = 'Copy', what = 'the command', onCopied }: {
  /** The text to put on the clipboard. */
  text: string;
  /** The button's visible label. Default `'Copy'`. */
  label?: string;
  /** What is copied, for assistive technology: the button is read as "<label>: <what>". Default `'the command'`. */
  what?: string;
  /** Called once the text is on the clipboard (a show-once link the page tracks). */
  onCopied?: () => void;
}) {
  return <CopyButton text={text} label={label} what={what} onCopied={onCopied} />;
}

function CopyButton({ text, label, what, onCopied }: { text: string; label: string; what: string; onCopied?: () => void }) {
  const [state, copy] = useCopy(onCopied);
  return (
    <>
      <Button
        size="sm"
        onClick={() => copy(text)}
        icon={state === 'copied' ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
        aria-label={state === 'idle' ? `${label}: ${what}` : undefined}
      >
        {state === 'copied' ? 'Copied' : label}
      </Button>
      <span role="status" className="sr-only">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Could not copy. Select the text and copy it.' : ''}</span>
      {state === 'failed' && <span className="text-xs text-danger">Could not copy. Select the text and copy it.</span>}
    </>
  );
}

/** Saves `text` as a file through a temporary object URL: the download is the text itself, with its own type. */
function saveText(text: string, filename: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export interface DnsRecord {
  /** "CNAME", "TXT", "A". */
  type: string;
  /** The host at the person's DNS provider: "shop", "_acme-challenge.shop". */
  name: string;
  value: string;
}

export function CommandBlock({
  command, record, label, copyLabel, copyWhat, copy = 'corner', download, note, className = '', wrap = true, allowId = false,
}: {
  /**
   * Long lines wrap by default, anywhere. `'words'` wraps only at spaces, so a
   * long token (a URL, a flag value) stays whole and scrolls sideways. `false`
   * keeps each line whole (a clone URL must not soft-wrap mid-token, or a
   * triple-click copies a broken line); the block scrolls sideways instead.
   */
  wrap?: boolean | 'words';
  /**
   * The command carries an ID that is the point of it (a git remote), so the
   * kit's rails checks do not flag it as a raw ID shown as text. Default `false`.
   */
  allowId?: boolean;
  /**
   * `'corner'` (default): one glyph button inside the block's top-right corner,
   * in the dark pane's own tones. `true`: a Copy button on the row below. `false`: no Copy button here (the page draws
   * a `CopyButton` elsewhere).
   */
  copy?: boolean | 'corner';
  /** What is copied, for assistive technology: the corner button is named "<copyLabel> <copyWhat>". Default `'the command'`; left out when `copyLabel` already says what ("Copy script"). */
  copyWhat?: string;
  /** The command, as the server rendered it. Multi-line is fine. */
  command?: string;
  /** A DNS record instead of a command. */
  record?: DnsRecord;
  /** What to do with it: "Run this where kubectl reaches the cluster". */
  label?: ReactNode;
  /** The Copy button's visible label. Default `'Copy command'`; in the corner, its name, default `'Copy the command'`. */
  copyLabel?: string;
  /**
   * A file to download beside Copy: a join file, a manifest. `text` saves that
   * text as `filename`, typed `type` (default `text/plain`); `href` is a link
   * to the file; `onClick` fetches it.
   */
  download?: { label: string; href?: string; filename?: string; onClick?: () => void; text?: string; type?: string };
  /** One muted line after the buttons: "The join file works once, for 1 hour." */
  note?: ReactNode;
  className?: string;
}) {
  const [scrollRef, edges] = useScrollEdges<HTMLPreElement>();
  const corner = copy === 'corner';
  const cornerName = copyWhat == null && copyLabel && copyLabel !== 'Copy' ? copyLabel : `${copyLabel ?? 'Copy'} ${copyWhat ?? 'the command'}`;
  const [cornerState, copyCorner] = useCopy();
  const preLabel = typeof label === 'string' ? label : 'Command';
  // `'words'` breaks at spaces only; a token longer than the line scrolls.
  const wrapClass = wrap === 'words' ? 'whitespace-pre-wrap' : 'whitespace-pre-wrap [overflow-wrap:anywhere]';
  return (
    <div data-command-block className={`relative grid min-w-0 gap-2 ${className}`}>
      {label != null && <p className="text-sm font-medium text-ink">{label}</p>}
      {command != null && (
        <>
          {corner
            // Copy sits in the pane's top-right corner; the pane's right padding
            // keeps the text from running under it, wrapped or not.
            ? <div className="relative min-w-0 rounded-md bg-console py-2.5 pl-3 pr-10" data-command-console>
              <pre
                ref={wrap ? undefined : scrollRef}
                tabIndex={0}
                aria-label={preLabel}
                data-rails-allow-id={allowId || undefined}
                data-wrap={wrap === 'words' ? 'words' : undefined}
                data-overflow={(!wrap && edges) || undefined}
                className={`${wrap ? wrapClass : 'command-scroll whitespace-pre'} m-0 min-w-0 overflow-x-auto font-mono text-xs leading-relaxed text-console-fg focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
              >
                {command}
              </pre>
              <CornerCopy state={cornerState} name={cornerName} onCopy={() => copyCorner(command)} />
            </div>
            : wrap ? <pre
            tabIndex={0}
            aria-label={preLabel}
            data-rails-allow-id={allowId || undefined}
            data-wrap={wrap === 'words' ? 'words' : undefined}
            data-command-console
            className={`m-0 min-w-0 overflow-x-auto ${wrapClass} rounded-md bg-console px-3 py-2.5 font-mono text-xs leading-relaxed text-console-fg focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent`}
          >
            {command}
          </pre>
            // An unwrapped line scrolls inside the block's padding, so it
            // never runs into the box's edge, and its cut end fades (`.command-scroll`).
            : <div className="min-w-0 rounded-md bg-console px-3 py-2.5" data-command-console>
              <pre
                ref={scrollRef}
                tabIndex={0}
                aria-label={preLabel}
                data-rails-allow-id={allowId || undefined}
                data-overflow={edges || undefined}
                className="command-scroll m-0 min-w-0 overflow-x-auto whitespace-pre font-mono text-xs leading-relaxed text-console-fg focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
              >
                {command}
              </pre>
            </div>}
          {corner && cornerState === 'failed' && <p className="text-xs text-danger">Could not copy. Select the text and copy it.</p>}
          {((copy && !corner) || download || note != null) && <div className="flex min-w-0 flex-wrap items-center gap-2">
            {copy && !corner && <CopyButton text={command} label={copyLabel ?? 'Copy command'} what={copyWhat ?? 'the command'} />}
            {download && (download.text != null ? (
              <Button size="sm" onClick={() => saveText(download.text!, download.filename ?? 'download.txt', download.type ?? 'text/plain')} icon={<Download className="h-3.5 w-3.5" aria-hidden />}>{download.label}</Button>
            ) : download.href ? (
              <LinkButton size="sm" href={download.href} download={download.filename ?? true} icon={<Download className="h-3.5 w-3.5" aria-hidden />}>{download.label}</LinkButton>
            ) : (
              <Button size="sm" onClick={download.onClick} icon={<Download className="h-3.5 w-3.5" aria-hidden />}>{download.label}</Button>
            ))}
            {note != null && <span className="text-xs text-ink-muted">{note}</span>}
          </div>}
        </>
      )}
      {record && (
        <>
          <dl
            aria-label={`${record.type} record`}
            data-record-well
            className="m-0 grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 rounded-md bg-sunken px-3 py-2.5 font-mono text-xs text-ink"
          >
            <dt className="font-semibold text-ink">{record.type}</dt>
            {/* A host name read whole: one line that scrolls in its own cell, never "exampl / e". */}
            <dd className={RECORD_CELL} tabIndex={0}>{record.name}</dd>
            <dd className="m-0"><CopyInline text={record.name} what="the name" /></dd>
            <dt className="text-ink-muted">Value</dt>
            <dd className={RECORD_CELL} tabIndex={0}>{record.value}</dd>
            <dd className="m-0"><CopyInline text={record.value} what="the value" /></dd>
          </dl>
          {note != null && <p className="text-xs text-ink-muted">{note}</p>}
        </>
      )}
    </div>
  );
}

/**
 * Copy in the dark pane's corner: a glyph in `--fg-console-dim` (7.5:1 on
 * `--bg-console`), `--fg-console` on hover over a 10% wash of it, and a focus
 * ring in `--fg-console`, so every state reads on the dark pane.
 */
function CornerCopy({ state, name, onCopy }: { state: CopyState; name: string; onCopy: () => void }) {
  return (
    <>
      <button
        type="button"
        onClick={onCopy}
        aria-label={state === 'copied' ? 'Copied' : name}
        data-command-copy="corner"
        className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-md text-console-dim hover:bg-console-fg/10 hover:text-console-fg focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-console-fg"
      >
        {state === 'copied' ? <Check className="h-3.5 w-3.5 text-console-fg" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      </button>
      <span role="status" className="sr-only">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Could not copy. Select the text and copy it.' : ''}</span>
    </>
  );
}

/** A record's name or value: one line, scrolling inside its cell (a DNS name broken mid-label is misread). */
const RECORD_CELL = 'm-0 min-w-0 overflow-x-auto whitespace-nowrap focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';

/** Copy inside the record's well: a quiet button in the page's muted ink. */
function CopyInline({ text, what }: { text: string; what: string }) {
  const [state, copy] = useCopy();
  return (
    <>
      <button
        type="button"
        onClick={() => copy(text)}
        // Named while it says "Copy"; after that the name is the words it shows.
        aria-label={state === 'idle' ? `Copy ${what}` : undefined}
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-sans text-xs text-ink-muted hover:text-ink focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        {state === 'copied' ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
        {state === 'copied' ? 'Copied' : state === 'failed' ? 'Select it' : 'Copy'}
      </button>
      <span role="status" className="sr-only">{state === 'copied' ? 'Copied' : state === 'failed' ? 'Could not copy' : ''}</span>
    </>
  );
}
