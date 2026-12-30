/**
 * Find and replace (Mod+Shift+H, as in Google Docs; Mod+F too in a
 * document, elsewhere the browser's): in a document a small panel floating at
 * the page's top end (Google Docs, Word), in a field a bar over the text; Find,
 * the count, Match case ("Aa"), Previous and Next, and (where the text can change) Replace and Replace all. Enter
 * finds the next, Shift+Enter the previous; Escape closes it back onto the
 * text, with the match it was on selected.
 */
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '../Button';
import { Input } from '../Field';
import type { RichEngine } from './rich/engine';

export function FindBar({ engine, editable, onClose, onSay }: { engine: RichEngine; editable: boolean; onClose: () => void; onSay: (s: string) => void }) {
  const [query, setQuery] = useState(() => engine.selection().text.split('\n')[0] ?? '');
  const [replace, setReplace] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [at, setAt] = useState({ index: -1, count: 0 });
  const findRef = useRef<HTMLInputElement>(null);
  useEffect(() => { findRef.current?.focus(); findRef.current?.select(); }, []);
  useEffect(() => { setAt(engine.find(query, matchCase)); }, [engine, query, matchCase]);
  // The last match replaced turns Replace off: a focus that fell with it comes back to Find, not the page.
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const a = document.activeElement as HTMLButtonElement | null;
    if (!at.count && (!a || a === document.body || (barRef.current?.contains(a) && a.disabled))) findRef.current?.focus();
  }, [at.count]);
  // Closing the bar takes its highlights away.
  useEffect(() => () => { engine.find('', false); }, [engine]);

  const counted = (r: { index: number; count: number }) => {
    setAt(r);
    onSay(r.count ? `${r.index + 1} of ${r.count}` : 'No matches');
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    if (e.key === 'Enter' && (e.target as HTMLElement).dataset.find !== undefined) {
      e.preventDefault();
      counted(engine.findStep(e.shiftKey ? -1 : 1));
    }
    if (e.key === 'Enter' && (e.target as HTMLElement).dataset.replace !== undefined && editable) {
      e.preventDefault();
      counted(engine.replaceCurrent(replace));
    }
  };
  const label = !query ? '' : at.count ? `${at.index + 1} of ${at.count}` : 'No matches';
  return (
    <div ref={barRef} role="search" aria-label="Find and replace" className="strata-md-find" onKeyDown={onKey}>
      <div className="strata-md-find__row">
        <Input ref={findRef} aria-label="Find" data-find="" value={query} placeholder="Find" autoComplete="off" spellCheck={false}
          onChange={(e) => setQuery(e.target.value)} />
        <span className="strata-md-find__count" aria-live="polite">{label}</span>
        <Button size="icon-sm" variant="ghost" pressed={matchCase} aria-label="Match case" tipSide="bottom" onClick={() => setMatchCase(!matchCase)}><span aria-hidden className="strata-md-find__case">Aa</span></Button>
        <Button size="icon-sm" variant="ghost" aria-label="Previous match" icon={<ChevronUp aria-hidden className="h-4 w-4" />}
          disabled={!at.count} onClick={() => counted(engine.findStep(-1))} />
        <Button size="icon-sm" variant="ghost" aria-label="Next match" icon={<ChevronDown aria-hidden className="h-4 w-4" />}
          disabled={!at.count} onClick={() => counted(engine.findStep(1))} />
        <Button size="icon-sm" variant="ghost" aria-label="Close find and replace" icon={<X aria-hidden className="h-4 w-4" />} onClick={onClose} />
      </div>
      {editable && (
        <div className="strata-md-find__row">
          <Input aria-label="Replace with" data-replace="" value={replace} placeholder="Replace with" autoComplete="off"
            onChange={(e) => setReplace(e.target.value)} />
          <Button size="sm" variant="secondary" disabled={!at.count} onClick={() => counted(engine.replaceCurrent(replace))}>Replace</Button>
          <Button size="sm" variant="secondary" disabled={!at.count} onClick={() => {
            const n = engine.replaceAll(replace);
            setAt(engine.find(query, matchCase));
            onSay(n === 1 ? 'Replaced 1 match' : `Replaced ${n} matches`);
          }}>Replace all</Button>
        </div>
      )}
    </div>
  );
}
