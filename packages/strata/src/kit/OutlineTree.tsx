/**
 * `OutlineTree`: a tree a person rearranges, such as a page's layers (regions
 * holding blocks, blocks holding regions), a document's sections or a
 * navigation menu.
 *
 * Groups (`kind: 'group'`) hold items; items move, groups stay put. Selection
 * follows the focus. Alt+↑ / Alt+↓ moves the focused item one place, and at
 * the edge of its group into the next group that takes it; dragging does the
 * same with a line where it lands. Each move goes through `canMove` first:
 * a refusal says why, on screen and to a screen reader. Every move is said in
 * words: "Hero, moved to 2 of 4 in Main".
 *
 * Controlled: the caller holds the nodes and applies `onMove`.
 */
import { ChevronRight, EyeOff, Flag, GripVertical, Lock, MoreHorizontal } from 'lucide-react';
import { Fragment, useEffect, useId, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react';
import { announce } from './announce';
import { EDITED_ROW_MARK } from './PendingChangesBar';
import { MenuButton, MenuItem, MenuSeparator } from './Popover';

export interface OutlineNode {
  id: string;
  /** The row's words: "Hero", "Main". */
  label: string;
  /** One muted word or two after the label: "Secure the frontier.", "3 blocks". */
  detail?: string;
  icon?: ReactNode;
  /** A group holds items and stays put (a region); an item moves (a block). */
  kind: 'group' | 'item';
  children?: OutlineNode[];
  /** Doesn't move, rename or delete. */
  locked?: boolean;
  /** Why it is locked: "Part of the page's template". */
  lockedReason?: string;
  /** Not shown on the page (drawn muted, with a mark). */
  hidden?: boolean;
  /** Changed since it was last published (the edited edge). */
  changed?: boolean;
  /** Needs attention before publishing (a missing alt text). */
  flagged?: boolean | string;
}

export interface OutlineTarget { parentId: string; index: number }
export interface OutlineRowAction { label: string; onSelect: () => void; disabled?: boolean; reason?: string; tone?: 'danger' }

export interface OutlineTreeProps {
  /** The tree's accessible name: "Layers". */
  label: string;
  nodes: OutlineNode[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Enter on a row (open its properties, scroll the canvas to it). */
  onActivate?: (id: string) => void;
  /** Expanded groups and items, by id. Absent: every row starts expanded and the tree keeps its own. */
  expanded?: ReadonlySet<string>;
  onExpandedChange?: (next: Set<string>) => void;
  /** An item moved: `index` counts the target group's items after the item left its old place. */
  onMove: (id: string, to: OutlineTarget) => void;
  /** True, or why not ("Aside takes pictures only"). Default: any unlocked item anywhere. */
  canMove?: (id: string, to: OutlineTarget) => true | string;
  /** F2 renames (an item's label in the outline, not its content). */
  onRename?: (id: string, label: string) => void;
  /** Delete removes. */
  onDelete?: (id: string) => void;
  /** The row menu's "Move to" places. */
  moveTargets?: (id: string) => (OutlineTarget & { label: string })[];
  /** More row menu actions. */
  rowActions?: (node: OutlineNode) => OutlineRowAction[];
  className?: string;
}

interface Row { node: OutlineNode; level: number; parent: OutlineNode | null; index: number; size: number }

function walk(nodes: OutlineNode[], open: (id: string) => boolean, level = 1, parent: OutlineNode | null = null, out: Row[] = []): Row[] {
  nodes.forEach((node, index) => {
    out.push({ node, level, parent, index, size: nodes.length });
    if (node.children?.length && open(node.id)) walk(node.children, open, level + 1, node, out);
  });
  return out;
}

function allIds(nodes: OutlineNode[], out = new Set<string>()): Set<string> {
  for (const n of nodes) { if (n.children?.length) out.add(n.id); if (n.children) allIds(n.children, out); }
  return out;
}

/** Every node with its parent, in reading order, regardless of what is expanded. */
function index(nodes: OutlineNode[]) {
  const all = walk(nodes, () => true);
  const byId = new Map(all.map((r) => [r.node.id, r]));
  return { all, byId };
}

function isInside(byId: Map<string, Row>, id: string, ancestor: string): boolean {
  for (let r = byId.get(id); r?.parent; r = byId.get(r.parent.id)) if (r.parent.id === ancestor) return true;
  return false;
}

const defaultCanMove = (node: OutlineNode | undefined): true | string =>
  !node ? 'Not found' : node.locked ? (node.lockedReason ?? `${node.label} is locked`) : true;

export function OutlineTree({
  label, nodes, selectedId, onSelect, onActivate, expanded, onExpandedChange, onMove, canMove, onRename, onDelete, moveTargets, rowActions, className = '',
}: OutlineTreeProps) {
  const baseId = useId();
  const [ownOpen, setOwnOpen] = useState<Set<string>>(() => allIds(nodes));
  const open = expanded ?? ownOpen;
  const setOpen = (next: Set<string>) => { if (!expanded) setOwnOpen(next); onExpandedChange?.(next); };
  const { all, byId } = useMemo(() => index(nodes), [nodes]);
  const rows = useMemo(() => walk(nodes, (id) => open.has(id)), [nodes, open]);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<{ id: string; reason: string } | null>(null);
  const [drag, setDrag] = useState<{ id: string; target: OutlineTarget | null; reason: string | null; line: { rowId: string; where: 'before' | 'after' | 'into' } | null } | null>(null);
  const rowRefs = useRef(new Map<string, HTMLDivElement>());
  const pendingFocus = useRef<string | null>(null);

  const current = rows.find((r) => r.node.id === focusId)?.node.id ?? rows.find((r) => r.node.id === selectedId)?.node.id ?? rows[0]?.node.id ?? null;

  useEffect(() => {
    // The tree is one Tab stop: a row's menu opens from Shift+F10 or the menu key, or by pointer.
    for (const el of rowRefs.current.values()) el.querySelectorAll<HTMLElement>('[data-outline-menu] button').forEach((b) => { b.tabIndex = -1; });
    if (pendingFocus.current) {
      rowRefs.current.get(pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
  });
  useEffect(() => {
    if (!refusal) return undefined;
    const t = setTimeout(() => setRefusal(null), 4000);
    return () => clearTimeout(t);
  }, [refusal]);

  const check = (id: string, to: OutlineTarget): true | string => {
    const node = byId.get(id)?.node;
    const base = defaultCanMove(node);
    if (base !== true) return base;
    if (to.parentId === id || isInside(byId, to.parentId, id)) return `${node!.label} can't go inside itself`;
    return canMove ? canMove(id, to) : true;
  };

  const focusRow = (id: string, select = true) => {
    setFocusId(id);
    if (select && id !== selectedId) onSelect(id);
    rowRefs.current.get(id)?.focus();
  };

  const doMove = (id: string, to: OutlineTarget) => {
    const row = byId.get(id)!;
    const target = byId.get(to.parentId)?.node;
    const same = row.parent?.id === to.parentId;
    const count = (target?.children?.length ?? 0) + (same ? 0 : 1);
    onMove(id, to);
    announce(`${row.node.label}, moved to ${to.index + 1} of ${count} in ${target?.label ?? 'the outline'}`);
    if (!open.has(to.parentId)) setOpen(new Set([...open, to.parentId]));
    pendingFocus.current = id;
    setFocusId(id);
  };

  const refuse = (id: string, reason: string) => { setRefusal({ id, reason }); announce(reason, 'assertive'); };

  /** Alt+↑/↓: one place within the group, else into the nearest group beyond the edge that takes it. */
  const step = (id: string, by: -1 | 1) => {
    const row = byId.get(id);
    if (!row?.parent || row.node.kind !== 'item') return;
    const base = defaultCanMove(row.node);
    if (base !== true) { refuse(id, base); return; }
    const sibs = row.parent.children ?? [];
    const i = sibs.findIndex((n) => n.id === id);
    if ((by < 0 && i > 0) || (by > 0 && i < sibs.length - 1)) {
      const to = { parentId: row.parent.id, index: i + by };
      const ok = check(id, to);
      if (ok === true) doMove(id, to); else refuse(id, ok);
      return;
    }
    // Across the edge: groups in reading order beyond this one, nearest first.
    const groups = all.filter((r) => r.node.kind === 'group' && r.node.id !== row.parent!.id && !isInside(byId, r.node.id, id));
    const here = all.findIndex((r) => r.node.id === row.parent!.id);
    const ordered = by > 0
      ? groups.filter((g) => all.indexOf(g) > here)
      : groups.filter((g) => all.indexOf(g) < here).reverse();
    let first: string | null = null;
    for (const g of ordered) {
      const kids = (g.node.children ?? []).filter((n) => n.id !== id);
      const to = { parentId: g.node.id, index: by > 0 ? 0 : kids.length };
      const ok = check(id, to);
      if (ok === true) { doMove(id, to); return; }
      first ??= ok;
    }
    refuse(id, first ?? `${row.node.label} can't move further ${by > 0 ? 'down' : 'up'}`);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>, r: Row) => {
    if (renaming) return;
    const id = r.node.id;
    const at = rows.findIndex((x) => x.node.id === id);
    const hasKids = !!r.node.children?.length;
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); step(id, e.key === 'ArrowUp' ? -1 : 1); return; }
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); if (rows[at + 1]) focusRow(rows[at + 1].node.id); break;
      case 'ArrowUp': e.preventDefault(); if (at > 0) focusRow(rows[at - 1].node.id); break;
      case 'Home': e.preventDefault(); if (rows[0]) focusRow(rows[0].node.id); break;
      case 'End': e.preventDefault(); if (rows.length) focusRow(rows[rows.length - 1].node.id); break;
      case 'ArrowRight':
        e.preventDefault();
        if (hasKids && !open.has(id)) setOpen(new Set([...open, id]));
        else if (hasKids) focusRow(r.node.children![0].id);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (hasKids && open.has(id)) { const n = new Set(open); n.delete(id); setOpen(n); }
        else if (r.parent) focusRow(r.parent.id);
        break;
      case 'Enter': e.preventDefault(); onActivate?.(id); break;
      case 'F2':
        if (onRename && r.node.kind === 'item') {
          e.preventDefault();
          if (r.node.locked) refuse(id, r.node.lockedReason ?? `${r.node.label} is locked`); else setRenaming(id);
        }
        break;
      case 'Delete': case 'Backspace':
        if (onDelete && r.node.kind === 'item') {
          e.preventDefault();
          if (r.node.locked) { refuse(id, r.node.lockedReason ?? `${r.node.label} is locked`); break; }
          const next = rows[at + 1]?.parent?.id === r.parent?.id ? rows[at + 1] : rows[at - 1];
          onDelete(id);
          announce(`${r.node.label} deleted`);
          if (next) { pendingFocus.current = next.node.id; setFocusId(next.node.id); }
        }
        break;
      default:
        if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
          const menu = rowRefs.current.get(id)?.querySelector<HTMLButtonElement>('[data-outline-menu] button');
          if (menu) { e.preventDefault(); menu.click(); }
        }
    }
  };

  // ------------------------------------------------------------------ drag --

  const targetFor = (e: DragEvent<HTMLDivElement>, r: Row, dragId: string): { target: OutlineTarget; line: { rowId: string; where: 'before' | 'after' | 'into' } } | null => {
    if (r.node.id === dragId) return null;
    if (r.node.kind === 'group') {
      const kids = (r.node.children ?? []).filter((n) => n.id !== dragId);
      return { target: { parentId: r.node.id, index: kids.length }, line: { rowId: r.node.id, where: 'into' } };
    }
    if (!r.parent) return null;
    const box = e.currentTarget.getBoundingClientRect();
    const after = e.clientY > box.top + box.height / 2;
    const sibs = (r.parent.children ?? []).filter((n) => n.id !== dragId);
    const i = sibs.findIndex((n) => n.id === r.node.id);
    return { target: { parentId: r.parent.id, index: i + (after ? 1 : 0) }, line: { rowId: r.node.id, where: after ? 'after' : 'before' } };
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>, r: Row) => {
    if (!drag) return;
    const t = targetFor(e, r, drag.id);
    if (!t) { setDrag({ ...drag, target: null, reason: null, line: null }); return; }
    const ok = check(drag.id, t.target);
    e.preventDefault();
    e.dataTransfer.dropEffect = ok === true ? 'move' : 'none';
    const same = drag.line?.rowId === t.line.rowId && drag.line.where === t.line.where;
    if (!same || drag.reason !== (ok === true ? null : ok)) setDrag({ ...drag, target: ok === true ? t.target : null, reason: ok === true ? null : ok, line: t.line });
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (drag?.target) doMove(drag.id, drag.target);
    else if (drag?.reason) refuse(drag.id, drag.reason);
    setDrag(null);
  };

  // ---------------------------------------------------------------- render --

  const draggingNode = drag ? byId.get(drag.id)?.node : null;

  return (
    <div className={`relative min-w-0 ${className}`}>
      <div role="tree" aria-label={label} className="flex flex-col py-1" onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null) && drag) setDrag({ ...drag, target: null, reason: null, line: null }); }}>
        {rows.map((r) => {
          const n = r.node;
          const id = n.id;
          const selected = id === selectedId;
          const hasKids = !!n.children?.length;
          const isOpen = hasKids && open.has(id);
          const isGroup = n.kind === 'group';
          const line = drag?.line?.rowId === id ? drag.line.where : null;
          const refused = drag?.line?.rowId === id && !!drag.reason;
          const flagText = typeof n.flagged === 'string' ? n.flagged : n.flagged ? 'Needs attention' : null;
          const menu = (moveTargets || rowActions) && n.kind === 'item';
          const detailId = `${baseId}-${id}-d`;
          return (
            <Fragment key={id}>
              <div
                ref={(el) => { if (el) rowRefs.current.set(id, el); else rowRefs.current.delete(id); }}
                role="treeitem"
                aria-level={r.level}
                aria-posinset={r.index + 1}
                aria-setsize={r.size}
                aria-expanded={hasKids ? isOpen : undefined}
                aria-selected={selected}
                aria-describedby={n.detail || n.hidden || n.locked || flagText || n.changed ? detailId : undefined}
                aria-keyshortcuts={n.kind === 'item' && !n.locked ? 'Alt+ArrowUp Alt+ArrowDown' : undefined}
                tabIndex={id === current ? 0 : -1}
                draggable={n.kind === 'item' && !n.locked && renaming !== id}
                data-outline-row={n.kind}
                data-selected={selected || undefined}
                data-hidden={n.hidden || undefined}
                data-drop={line ?? undefined}
                data-refused={refused || undefined}
                onKeyDown={(e) => onKey(e, r)}
                onFocus={(e) => { if (e.target === e.currentTarget) setFocusId(id); }}
                onClick={() => { setFocusId(id); if (!selected) onSelect(id); }}
                onDoubleClick={() => onActivate?.(id)}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', n.label); setDrag({ id, target: null, reason: null, line: null }); }}
                onDragEnd={() => setDrag(null)}
                onDragOver={(e) => onDragOver(e, r)}
                onDrop={onDrop}
                style={{ paddingLeft: `${(r.level - 1) * 16 + 4}px` }}
                className={`group/row relative flex h-8 cursor-default select-none items-center gap-1.5 rounded-md pr-1 text-small outline-none
                  focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent
                  ${selected ? 'bg-sunken text-ink' : 'text-ink hover:bg-sunken/60'}
                  ${n.changed ? EDITED_ROW_MARK : ''}
                  ${drag?.id === id ? 'opacity-50' : ''}
                  ${line === 'into' ? (refused ? 'outline outline-1 -outline-offset-1 outline-danger' : 'outline outline-2 -outline-offset-2 outline-accent') : ''}`}
              >
                {line === 'before' || line === 'after' ? (
                  <span aria-hidden className={`pointer-events-none absolute left-2 right-2 h-0.5 rounded ${refused ? 'bg-danger' : 'bg-accent'} ${line === 'before' ? '-top-px' : '-bottom-px'}`} />
                ) : null}
                {hasKids ? (
                  <span
                    aria-hidden
                    onClick={(e) => { e.stopPropagation(); const s = new Set(open); if (isOpen) s.delete(id); else s.add(id); setOpen(s); }}
                    className="flex size-4 shrink-0 items-center justify-center text-ink-muted"
                  >
                    <ChevronRight className={`size-3.5 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                  </span>
                ) : <span aria-hidden className="size-4 shrink-0" />}
                {n.kind === 'item' && !n.locked ? (
                  <GripVertical aria-hidden className="size-3.5 shrink-0 text-ink-faint opacity-0 group-hover/row:opacity-100 group-focus-visible/row:opacity-100" />
                ) : null}
                {n.icon != null && <span aria-hidden className="flex size-4 shrink-0 items-center justify-center text-ink-muted">{n.icon}</span>}
                {renaming === id ? (
                  <RenameField
                    initial={n.label}
                    onDone={(next) => {
                      setRenaming(null);
                      pendingFocus.current = id;
                      if (next != null && next.trim() && next.trim() !== n.label) { onRename?.(id, next.trim()); announce(`Renamed to ${next.trim()}`); }
                    }}
                  />
                ) : (
                  <span data-outline-label="" className={`min-w-0 truncate ${isGroup ? 'text-xs font-medium text-ink-muted' : ''} ${n.hidden ? 'text-ink-faint line-through decoration-ink-faint/60' : ''}`}>{n.label}</span>
                )}
                {n.detail && renaming !== id && <span aria-hidden className="min-w-0 flex-1 truncate text-xs text-ink-faint">{n.detail}</span>}
                {!n.detail && <span className="flex-1" />}
                <span id={detailId} className="sr-only">
                  {[n.detail, n.hidden && 'hidden', n.locked && (n.lockedReason ?? 'locked'), flagText, n.changed && 'changed'].filter(Boolean).join(', ')}
                </span>
                {n.hidden && <EyeOff aria-hidden className="size-3.5 shrink-0 text-ink-faint" />}
                {n.locked && n.kind === 'item' && <Lock aria-hidden className="size-3.5 shrink-0 text-ink-faint" />}
                {flagText && <span aria-hidden title={flagText} className="flex min-w-0 items-center gap-1 text-xs text-[var(--tone-warning-fg)]">
                  <Flag className="size-3.5 shrink-0" />
                  <span className="truncate">{flagText}</span>
                </span>}
                {menu && (
                  <span data-outline-menu="" className={`shrink-0 ${selected ? '' : 'opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100'}`} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                    <MenuButton label={<MoreHorizontal size={16} aria-hidden="true" />} chevron={false} size="icon-sm" variant="ghost" align="end" aria-label={`More for ${n.label}`}>
                      {(close: () => void) => (
                        <>
                          {(moveTargets?.(id) ?? []).map((t) => {
                            const ok = check(id, t);
                            return (
                              <MenuItem key={`${t.parentId}:${t.index}`} disabled={ok !== true} reason={ok === true ? undefined : ok} onSelect={() => { close(); doMove(id, t); }}>
                                Move to {t.label}
                              </MenuItem>
                            );
                          })}
                          {moveTargets && rowActions && <MenuSeparator />}
                          {(rowActions?.(n) ?? []).map((a) => (
                            <MenuItem key={a.label} disabled={a.disabled} reason={a.reason} tone={a.tone} onSelect={() => { close(); a.onSelect(); }}>{a.label}</MenuItem>
                          ))}
                        </>
                      )}
                    </MenuButton>
                  </span>
                )}
              </div>
              {refusal?.id === id && (
                <p aria-hidden className="m-0 py-1 text-xs text-ink-muted" style={{ paddingLeft: `${(r.level - 1) * 16 + 28}px` }}>{refusal.reason}</p>
              )}
            </Fragment>
          );
        })}
      </div>
      {drag && draggingNode && drag.reason && (
        <p aria-hidden className="m-0 px-2 py-1 text-xs text-danger">{drag.reason}</p>
      )}
    </div>
  );
}

function RenameField({ initial, onDone }: { initial: string; onDone: (label: string | null) => void }) {
  const [v, setV] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  const finish = (value: string | null) => { if (done.current) return; done.current = true; onDone(value); };
  return (
    <input
      ref={ref}
      aria-label="Name"
      value={v}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') { e.preventDefault(); finish(v); }
        if (e.key === 'Escape') { e.preventDefault(); finish(null); }
      }}
      onBlur={() => finish(v)}
      onClick={(e) => e.stopPropagation()}
      className="h-6 min-w-0 flex-1 rounded border border-edge bg-surface px-1.5 text-small text-ink focus:outline focus:outline-2 focus:outline-accent"
    />
  );
}
