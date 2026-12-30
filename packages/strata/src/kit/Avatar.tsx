/**
 * `Avatar`: a person, or an agent acting for a person, as a picture or initials.
 *
 *   <Avatar person={{ id, name }} />                         initials, a stable tint from the id
 *   <Avatar person={{ id, name, image: '/media/u/42' }} />   a picture; a broken one falls back to initials
 *   <Avatar agent={{ id, name: 'Release agent' }} for={person} />  the agent mark with the person's initials
 *   <Avatar agent={{ id, name: 'Release agent' }} />              the agent mark alone (no person yet)
 *   <Avatar empty label="Unassigned" />                      nobody yet
 *   <AvatarGroup label="Lee Wong, Ada Moss and 2 more" max={3}>…</AvatarGroup>
 *
 * Decorative by default (hidden from assistive technology), because the name
 * is written beside it. An avatar that stands alone passes `labelled`: it is
 * then an image named "Lee Wong", or "Release agent for Lee Wong".
 *
 * Pictures load from this app's origin only (a relative path, the same
 * origin, `data:` or `blob:`). A picture on another origin is refused and
 * the initials are drawn: an identity provider's picture comes through your
 * own media path, never straight from the provider.
 *
 * The styles are plain CSS (`Avatar.css`, classes `strata-avatar*`).
 */
import { Children, cloneElement, createContext, isValidElement, useContext, useState, type ReactElement, type ReactNode } from 'react';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export interface AvatarPerson {
  /** The record's id. The tint is drawn from it, so two people with one name still differ. */
  id: string;
  /** The display name the initials are taken from. */
  name: string;
  /** A picture on this app's origin (a path such as `/media/users/42`). */
  image?: string;
}

export interface AvatarAgent {
  id: string;
  /** The agent's name, such as "Release agent". */
  name: string;
}

interface Common {
  /** `xs` 16 px, `sm` 20 px, `md` 24 px (default), `lg` 32 px, `xl` 40 px. */
  size?: AvatarSize;
  /** Named for assistive technology (`role="img"`). Only when no name is written beside it. Default `false`. */
  labelled?: boolean;
  className?: string;
}

export type AvatarProps = Common & (
  | {
      /** The person shown: their picture, or initials from their name. */
      person: AvatarPerson;
      agent?: never; for?: never; empty?: never; label?: never;
    }
  | {
      /** An AI agent, drawn with its mark and named with the person it acts for. */
      agent: AvatarAgent;
      /** The person the agent acts for; their name is part of the agent's name. Without one (an agent nobody has run yet) the mark stands alone. */
      for?: AvatarPerson;
      person?: never; empty?: never; label?: never;
    }
  | {
      /** An empty slot (an unassigned seat or owner). */
      empty: true;
      /** What the empty slot stands for ("Unassigned"); it is the slot's name. */
      label: string;
      person?: never; agent?: never; for?: never;
    }
);

/** Initials from the first and last words of a name ("Lee Ann Wong" → "LW", "ada@x.io" → "A"). A bracketed or
 *  parenthetical part is not a name ("Ada Moss (Contractor)" → "AM"), and a word counts only when it starts with
 *  a letter, after any leading punctuation ("Ada 2nd —" → "A"). A name that is only brackets uses what they hold. */
export function initialsOf(name: string): string {
  const base = (name.includes('@') && !name.trim().includes(' ') ? name.split('@')[0] : name).trim();
  let letters = initialLetters(base.replace(/[([{][^)\]}]*[)\]}]?/gu, ' '));
  if (!letters.length) letters = initialLetters(base);
  if (!letters.length) return '?';
  const last = letters.length > 1 ? letters[letters.length - 1] : '';
  return (letters[0] + last).toLocaleUpperCase();
}

/** The first letter of each word that starts with one (leading punctuation and symbols skipped). */
function initialLetters(text: string): string[] {
  const out: string[] = [];
  for (const word of text.split(/[\s._-]+/u)) {
    const m = /^[\p{P}\p{S}]*(\p{L})/u.exec(word);
    if (m) out.push(m[1]);
  }
  return out;
}

/** The number of tints an avatar can take. */
export const AVATAR_TINTS = 6;

/** A stable tint index (0–5) from an id: the same id always draws the same tint. */
export function tintOf(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) % AVATAR_TINTS;
}

/** Whether a picture address loads from this app's own origin (or is inline data). */
export function sameOriginImage(src: string | undefined): boolean {
  if (!src) return false;
  const s = src.trim();
  if (/^(data:image\/|blob:)/i.test(s)) return true;
  if (/^\/\//.test(s)) return false; // protocol-relative: another host
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) return true; // a path on this origin
  if (typeof window === 'undefined' || !window.location) return false;
  try { return new URL(s).origin === window.location.origin; } catch { return false; }
}

/** The accessible name an avatar would carry when `labelled`. */
export function avatarName(props: AvatarProps): string {
  if ('empty' in props && props.empty) return props.label;
  if ('agent' in props && props.agent) return props.for ? `${props.agent.name} for ${props.for.name}` : props.agent.name;
  return (props as { person: AvatarPerson }).person.name;
}

/** A group's tint for the face inside (so two neighbours never share one); null outside a group. */
const GroupTint = createContext<number | null>(null);

/**
 * The tints for a row of faces, in order: each its own `tintOf`, moved on by
 * one when it would match the face before it. Six tints cannot keep every
 * pair of people apart, but a group's neighbours always differ.
 */
export function groupTints(ids: string[]): number[] {
  const out: number[] = [];
  for (const id of ids) {
    if (!id) { out.push(-1); continue; } // nobody: no face, no tint
    let t = tintOf(id);
    if (out.length && t === out[out.length - 1]) t = (t + 1) % AVATAR_TINTS;
    out.push(t);
  }
  return out;
}

function Face({ person, size }: { person: AvatarPerson; size: AvatarSize }) {
  const [broken, setBroken] = useState<string | null>(null);
  const grouped = useContext(GroupTint);
  const src = person.image;
  const picture = !!src && sameOriginImage(src) && broken !== src;
  return (
    <span className="strata-avatar__face" data-tint={grouped ?? tintOf(person.id)} data-size={size}>
      {picture
        ? <img className="strata-avatar__img" src={src} alt="" onError={() => setBroken(src!)} />
        : <span className="strata-avatar__initials">{initialsOf(person.name)}</span>}
    </span>
  );
}

export function Avatar(props: AvatarProps) {
  const { size = 'md', labelled = false, className = '' } = props;
  const a11y = labelled ? { role: 'img', 'aria-label': avatarName(props) } : { 'aria-hidden': true as const };
  if ('empty' in props && props.empty) {
    return <span className={`strata-avatar ${className}`.trim()} data-kind="empty" data-size={size} {...a11y} />;
  }
  if ('agent' in props && props.agent) {
    return (
      <span className={`strata-avatar ${className}`.trim()} data-kind="agent" data-size={size} {...a11y}>
        <span className="strata-avatar__agent" data-tint={tintOf(props.agent.id)}>
          <svg viewBox="0 0 16 16" width="100%" height="100%" focusable="false" aria-hidden="true">
            <rect x="3.5" y="5" width="9" height="7.5" rx="2" fill="none" stroke="currentColor" strokeWidth="1.3" />
            <path d="M8 2.5V5M6.25 8.5h.01M9.75 8.5h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </span>
        {props.for && <span className="strata-avatar__badge"><Face person={props.for} size={size} /></span>}
      </span>
    );
  }
  const person = (props as { person: AvatarPerson }).person;
  return (
    <span className={`strata-avatar ${className}`.trim()} data-kind="person" data-size={size} {...a11y}>
      <Face person={person} size={size} />
    </span>
  );
}

export interface AvatarGroupProps {
  /** `Avatar` elements, in order of importance. */
  children: ReactNode;
  /** How many to draw before "+N". Default 3. */
  max?: number;
  /** The group's name, when no names are written beside it ("Lee Wong, Ada Moss and 2 more"). Without it the group is decorative. */
  label?: string;
  /** The size of every avatar in the group. Default `md`. */
  size?: AvatarSize;
  className?: string;
}

/** Overlapping avatars with "+N" for the rest. One name for the whole group, or none. */
export function AvatarGroup({ children, max = 3, label, size = 'md', className = '' }: AvatarGroupProps) {
  const all = Children.toArray(children).filter(isValidElement) as ReactElement<AvatarProps>[];
  const shown = all.slice(0, Math.max(0, max));
  const rest = all.length - shown.length;
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  // The face each member draws: a person's own, an agent's person (its badge); an empty one has none.
  const faceId = (p: AvatarProps) => ('person' in p && p.person ? p.person.id : 'for' in p && p.for ? p.for.id : '');
  const tints = groupTints(shown.map((el) => faceId(el.props)));
  return (
    <span className={`strata-avatar-group ${className}`.trim()} data-size={size} {...a11y}>
      {shown.map((el, i) => (
        <GroupTint.Provider key={el.key ?? i} value={faceId(el.props) ? tints[i] : null}>
          {cloneElement(el, { size, labelled: false } as Partial<AvatarProps>)}
        </GroupTint.Provider>
      ))}
      {rest > 0 && <span className="strata-avatar strata-avatar__more" data-kind="more" data-size={size}>+{rest}</span>}
    </span>
  );
}
