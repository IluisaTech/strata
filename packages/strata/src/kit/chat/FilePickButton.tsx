/**
 * A button that opens the file chooser, and nothing else: the paperclip in a
 * message box, "Upload" in a toolbar. It is one `Button` (one tab stop, named
 * by its label) over a hidden file input; the files go to `onFiles` and the
 * input is cleared, so picking the same file again fires again.
 *
 * For a file field with a label, a preview and a remove control, use
 * `FileInput`.
 */
import { useRef, type ReactNode } from 'react';
import { Button, type ButtonSize, type ButtonVariant } from '../Button';

export interface FilePickButtonProps {
  /** Called with the files picked (one or more). Never called with none. */
  onFiles: (files: File[]) => void;
  /** The button's text. With an icon size, its accessible name instead (required then). */
  label: string;
  /** The button's glyph (a paperclip). Decorative. */
  icon?: ReactNode;
  /** Lets the chooser take several files. Defaults to `false`. */
  multiple?: boolean;
  /** MIME types and extensions, as the `accept` attribute takes them. */
  accept?: string;
  /** Defaults to `ghost`. */
  variant?: ButtonVariant;
  /** Defaults to `sm`. An icon size draws the glyph alone and names the button with `label`. */
  size?: ButtonSize;
  disabled?: boolean;
  /** Why it is disabled, read with the button and shown as its tip. */
  disabledReason?: string;
  className?: string;
}

/** The bare file-pick button. See the module comment. */
export function FilePickButton({
  onFiles, label, icon, multiple = false, accept, variant = 'ghost', size = 'sm', disabled = false, disabledReason, className = '',
}: FilePickButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  const iconOnly = size === 'icon' || size === 'icon-sm';
  const open = () => input.current?.click();
  // The reason is the button's tip (`reasonShown` keeps it out of the row): a paperclip in a message box
  // has no room for a sentence beside it, and the row around it is the caller's.
  return (
    <>
      {iconOnly ? (
        <Button
          type="button"
          variant={variant}
          size={size as 'icon' | 'icon-sm'}
          icon={icon}
          className={className}
          disabled={disabled}
          disabledReason={disabled ? disabledReason : undefined}
          reasonShown
          aria-label={label}
          onClick={open}
        />
      ) : (
        <Button
          type="button"
          variant={variant}
          size={size as Exclude<ButtonSize, 'icon' | 'icon-sm'>}
          icon={icon}
          className={className}
          disabled={disabled}
          disabledReason={disabled ? disabledReason : undefined}
          reasonShown
          onClick={open}
        >
          {label}
        </Button>
      )}
      <input
        ref={input}
        type="file"
        hidden
        tabIndex={-1}
        aria-hidden
        multiple={multiple}
        accept={accept}
        data-file-pick
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}
