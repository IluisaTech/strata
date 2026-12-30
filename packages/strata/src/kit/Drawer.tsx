/**
 * A side panel.
 *
 * The page behind stays readable (a lighter scrim than a `Dialog`'s), so a
 * Drawer is for a form or a record read beside the list it came from. It
 * replaces `SidePanel` (`side="right"`, the default) and the sheet mode of
 * `Flyout`. The focus contract is the dialog
 * one: focus moves in, Tab stays inside, Escape and the scrim close it, and
 * focus goes back to the control that opened it.
 */
import type { ReactNode } from 'react';
import { SidePanel } from './SidePanel';

export interface DrawerProps {
  /** Whether the drawer is shown. The caller holds this and sets it false in `onClose`. */
  open: boolean;
  /** The drawer's heading and accessible name. */
  title: string;
  /** Called on Escape, a press on the scrim or the close button. Focus then returns to the control that opened it. */
  onClose: () => void;
  /** The edge it comes in from. */
  side?: 'left' | 'right';
  /** `md` (28rem) for a form, `lg` (42rem) for a record, `xl` for a form with a side column. */
  size?: 'md' | 'lg' | 'xl';
  /** One line under the title; behind the "?" unless it is a fact or a consequence. */
  description?: ReactNode;
  /**
   * Overrides where `description` goes: `inline` always shows it under the
   * title, `toggle` always puts it behind the "?". By default a short line or
   * a consequence is inline and anything else is behind the "?".
   */
  explain?: 'toggle' | 'inline';
  /** The buttons, pinned to the bottom edge when the body scrolls. */
  footer?: ReactNode;
  /** The footer stays on the bottom edge whatever the body holds. */
  pinFooter?: boolean;
  /**
   * Stops the page behind from scrolling while the drawer is open. Off by
   * default, so the page stays scrollable; set it when the drawer is truly
   * modal over a long document.
   */
  lockScroll?: boolean;
  /** Focus the title on open instead of the first field. */
  focusTitle?: boolean;
  /** The drawer's body: a form or a record. It scrolls when it is taller than the panel. */
  children: ReactNode;
}

export function Drawer({ side = 'right', size = 'md', ...rest }: DrawerProps) {
  return <SidePanel side={side} width={size} {...rest} />;
}
