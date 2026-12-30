/**
 * `ActionRow`: a row in a list that opens something, with its own small
 * actions beside it (a pinned message's Open and Unpin, a saved item's
 * Remove).
 *
 *   <ActionRow onOpen={() => jump(m.id)} actions={[{ label: 'Unpin', icon: <PinOff />, onAction: () => unpin(m.id) }]}>
 *     <strong>Lee Wong</strong> The release is out.
 *   </ActionRow>
 *   <ActionRow href={`/docs/${d.id}`} actions={[{ label: 'Remove from saved', onAction: () => unsave(d.id) }]}>…</ActionRow>
 *
 * The row's content is one target: a link (`href`, through the kit's router
 * link) or a button (`onOpen`), filling the row. The actions are siblings of
 * the target, never inside it, so each is its own Tab stop with its own name
 * and a click on one never opens the row. An action with an `icon` is an
 * icon button named by its `label` (shown as a tooltip); without one it is a
 * small text button. Actions are always drawn, not only on hover, so a touch
 * screen and the keyboard reach them too.
 *
 * The styles are plain CSS (`ActionRow.css`, classes `strata-action-row*`).
 */
import type { ReactNode } from 'react';
import { Button } from './Button';
import { useKit } from './KitProvider';
import { Tooltip } from './Tooltip';

export interface RowAction {
  /** The action's name, a verb: "Unpin". The icon button's accessible name and tooltip. */
  label: string;
  /** A glyph (lucide, 16 px). With one, the action is an icon button; without, a text button. */
  icon?: ReactNode;
  onAction: () => void;
  /** `danger` for an action that removes or cannot be undone. */
  tone?: 'danger';
  disabled?: boolean;
}

export interface ActionRowProps {
  /** What the row shows: its title and facts. All of it is the target. */
  children: ReactNode;
  /** Opens a path in the app (the kit's router link). Give this or `onOpen`. */
  href?: string;
  /** Opens it in place (a panel, a jump in the list). Give this or `href`. */
  onOpen?: () => void;
  /** The target's accessible name, when the content reads poorly on its own. It must contain the words the row shows (label in name), so start it with them. */
  openLabel?: string;
  /** The row's own actions, drawn after the target. */
  actions?: readonly RowAction[];
  /** The row is the current one (`aria-current`) and takes the selection tint. */
  selected?: boolean;
  className?: string;
}

export function ActionRow({ children, href, onOpen, openLabel, actions = [], selected = false, className = '' }: ActionRowProps) {
  const { Link } = useKit();
  const current = selected ? 'true' : undefined;
  const target = href != null
    ? <Link to={href} className="strata-action-row__target" aria-label={openLabel} aria-current={current}>{children}</Link>
    : (
      <button type="button" className="strata-action-row__target" onClick={onOpen} aria-label={openLabel} aria-current={current}>
        {children}
      </button>
    );
  return (
    <div className={`strata-action-row ${className}`.trim()} data-selected={selected ? '' : undefined}>
      {target}
      {actions.length > 0 && (
        <span className="strata-action-row__actions">
          {actions.map((a) => (a.icon
            ? (
              <Tooltip key={a.label} content={a.label} describe={false}>
                <Button variant="ghost" size="icon-sm" aria-label={a.label} tone={a.tone} disabled={a.disabled} onClick={a.onAction}>{a.icon}</Button>
              </Tooltip>
            )
            : <Button key={a.label} variant="ghost" size="sm" tone={a.tone} disabled={a.disabled} onClick={a.onAction}>{a.label}</Button>))}
        </span>
      )}
    </div>
  );
}
