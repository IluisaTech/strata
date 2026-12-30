/**
 * Who is typing, under a message box: "Ines is typing…", "Ines and Tomas are
 * typing…", "Several people are typing…", with three dots that pulse (still
 * when motion is reduced). The line keeps its height when nobody is typing,
 * so the box above it never jumps, and it can say something else then
 * (`fallback`: "Reconnecting…").
 */
import type { ReactNode } from 'react';

/** The sentence for who is typing; empty when nobody is. */
export function typingText(names: string[]): string {
  const n = names.filter(Boolean);
  if (n.length === 0) return '';
  if (n.length === 1) return `${n[0]} is typing…`;
  if (n.length === 2) return `${n[0]} and ${n[1]} are typing…`;
  return 'Several people are typing…';
}

export interface TypingIndicatorProps {
  /** The names of the people (or agents) typing now, without you. */
  names: string[];
  /** What the line says while nobody is typing ("Reconnecting…"). */
  fallback?: ReactNode;
  className?: string;
}

/** Who is typing. See the module comment. */
export function TypingIndicator({ names, fallback, className = '' }: TypingIndicatorProps) {
  const text = typingText(names);
  return (
    <div className={`strata-typing ${className}`} role="status" aria-live="polite">
      {text ? (
        <>
          <span className="strata-typing__dots" aria-hidden><span /><span /><span /></span>
          <span className="strata-typing__text">{text}</span>
        </>
      ) : fallback != null && fallback !== false ? (
        <span className="strata-typing__text">{fallback}</span>
      ) : null}
    </div>
  );
}
