import { MoreHorizontal } from 'lucide-react';
import { cloneElement, createContext, useContext, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import { MenuItem, MenuButton } from './Popover';

const ActionMenuContext = createContext<{ target: HTMLDivElement | null; close: () => void } | null>(null);

/** Keep action controllers mounted outside the menu so closing it cannot discard their dialogs. */
export function ActionMenu({ label, children, items }: { label: string; children: ReactNode; items?: (close: () => void) => ReactNode }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const closeRef = useRef<() => void>(() => {});
  return <>
    <MenuButton label={<MoreHorizontal size={16} aria-hidden="true" />} chevron={false} size="icon-sm" align="end" aria-label={label}>{close => {
      closeRef.current = close;
      return <><div ref={setTarget} className="flex w-full flex-col" data-await-items />{items?.(close)}</>;
    }}</MenuButton>
    <ActionMenuContext.Provider value={{ target, close: () => closeRef.current() }}>{children}</ActionMenuContext.Provider>
  </>;
}

/** Only the trigger moves into the menu; its controller and dialog remain in their original tree. */
export function ActionMenuTrigger({ children }: { children: ReactElement<{ onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void }> }) {
  const menu = useContext(ActionMenuContext);
  if (!menu) return children;
  if (!menu.target) return null;
  return createPortal(cloneElement(children, { onClick: event => { menu.close(); children.props.onClick?.(event); } }), menu.target);
}

/** Opt-in menu row, retaining ordinary buttons and mounted controllers outside menus. */
export function ActionMenuButton({ children, onClick, disabled, reason }: {children: ReactNode; onClick: () => void; disabled?: boolean; reason?: string}) {
  const menu = useContext(ActionMenuContext);
  if (!menu) return <Button size="sm" disabled={disabled} title={reason} onClick={onClick}>{children}</Button>;
  if (!menu.target) return null;
  return createPortal(<MenuItem disabled={disabled} reason={reason} onSelect={()=>{menu.close();onClick();}}>{children}</MenuItem>,menu.target);
}
