/**
 * `EffectsPicker`: your background in a call. None, a light or a strong
 * background softening, or a picture behind you, each a thumbnail you press,
 * with an "Add image" slot at the end of the pictures and your camera's live
 * preview above them (the caller's `<video>`, with the effect already on).
 *
 * It applies nothing itself: it reports the choice, and the media client
 * runs the effect. While the effect loads the chosen thumbnail is busy; a
 * browser that cannot run effects keeps only None, and says why; a failure
 * says so with Try again.
 */
import type { ReactNode } from 'react';
import { Ban, ImagePlus, Loader2 } from 'lucide-react';
import { Button } from '../Button';
import { FilePickButton } from '../chat/FilePickButton';

/** The built-in effects: no effect, and a light and a strong background softening. */
export const CALL_EFFECTS = [
  { id: 'none', label: 'None' },
  { id: 'blur-light', label: 'Blur (light)' },
  { id: 'blur-strong', label: 'Blur (strong)' },
] as const;

/** A picture to put behind you. */
export interface CallBackgroundImage {
  id: string;
  /** A thumbnail on this app's origin. */
  src: string;
  /** What it shows ("Bookshelf"), its name to assistive technology. */
  label: string;
}

export interface EffectsPickerProps {
  /** The chosen effect: `none`, `blur-light`, `blur-strong`, or a picture's id. */
  value: string;
  /** Called with the chosen id. */
  onChange: (id: string) => void;
  /** The pictures to choose from. */
  images?: CallBackgroundImage[];
  /** Adds a picture from a file (the "Add image" slot). Without it there is no slot. */
  onAddImage?: (file: File) => void;
  /** Your camera with the effect on: the caller's `<video>` (or a `VideoTile`). */
  preview?: ReactNode;
  /**
   * `ready` (default); `loading` (the effect for `value` is being applied:
   * its thumbnail is busy); `unsupported` (this browser cannot run effects:
   * only None); `error` (the effect failed: `error` and Try again).
   */
  state?: 'ready' | 'loading' | 'unsupported' | 'error';
  /** `error`: what went wrong, in a sentence. */
  error?: string;
  /** `error`: tries the effect again. */
  onRetry?: () => void;
  className?: string;
}

/** The background effects. See the module comment. */
export function EffectsPicker({
  value, onChange, images = [], onAddImage, preview, state = 'ready', error, onRetry, className = '',
}: EffectsPickerProps) {
  const off = state === 'unsupported';
  const option = (id: string, label: string, face: ReactNode, caption?: string) => {
    const chosen = value === id;
    const busy = chosen && state === 'loading';
    const disabled = off && id !== 'none';
    return (
      <Button
        key={id}
        variant="secondary"
        pressed={chosen}
        aria-label={label}
        aria-busy={busy || undefined}
        disabled={disabled}
        disabledReason={disabled ? 'Not available in this browser' : undefined}
        title={label}
        className="strata-call-effect"
        data-effect={id}
        onClick={() => onChange(id)}
      >
        {face}
        {caption && <span className="strata-call-effect__caption" aria-hidden>{caption}</span>}
        {busy && <span className="strata-call-effect__busy"><Loader2 aria-hidden className="h-4 w-4" /></span>}
      </Button>
    );
  };
  return (
    <div className={`strata-call-effects ${className}`.trim()} data-state={state}>
      {preview && <div className="strata-call-effects__preview">{preview}</div>}
      <div className="strata-call-effects__line" role="status">
        {state === 'loading' && 'Applying your background…'}
        {state === 'unsupported' && "Background effects aren't available in this browser."}
        {state === 'error' && (
          <>
            <span className="strata-call-effects__error">{error || "Couldn't apply your background."}</span>
            {onRetry && <Button variant="link" size="sm" onClick={onRetry}>Try again</Button>}
          </>
        )}
      </div>
      <div className="strata-call-effects__grid" role="group" aria-label="Background">
        {CALL_EFFECTS.map((e) => option(e.id, e.label, (
          <span className="strata-call-effect__swatch" data-effect={e.id} aria-hidden>{e.id === 'none' && <Ban aria-hidden className="h-5 w-5" />}</span>
        ), e.id === 'none' ? 'None' : e.id === 'blur-light' ? 'Blur' : 'Strong'))}
      </div>
      {(images.length > 0 || onAddImage) && (
        <div className="strata-call-effects__grid" role="group" aria-label="Pictures">
          {images.map((img) => option(img.id, img.label, <img className="strata-call-effect__img" src={img.src} alt="" />))}
          {onAddImage && (
            <FilePickButton
              label="Add image" accept="image/*" variant="secondary" className="strata-call-effect strata-call-effect__add"
              disabled={off} disabledReason={off ? 'Not available in this browser' : undefined}
              icon={<ImagePlus aria-hidden className="h-5 w-5" />}
              onFiles={(files) => { if (files[0]) onAddImage(files[0]); }}
            />
          )}
        </div>
      )}
    </div>
  );
}
