/**
 * `DevicePicker`: the microphone, speaker and camera a call uses, each a
 * select, with the microphone's live level under it and a test sound for the
 * speaker. A device the browser blocks or cannot find says so in place of
 * its select ("Microphone blocked by the browser", "No microphone found").
 *
 * It lists what it is given (`navigator.mediaDevices.enumerateDevices()`, or
 * the media library's list) and reports a choice; it opens no device itself.
 */
import { Volume2 } from 'lucide-react';
import { Button } from '../Button';
import { Field, Select } from '../Field';
import { LevelMeter } from './parts';
import type { CallDevice, CallDeviceKind, DeviceAccess } from './model';

export interface DevicePickerProps {
  /** The microphones to choose from. */
  microphones?: CallDevice[];
  /** The speakers (audio outputs). A browser that cannot pick an output lists none; the row is then left out. */
  speakers?: CallDevice[];
  /** The cameras. */
  cameras?: CallDevice[];
  microphoneId?: string;
  speakerId?: string;
  cameraId?: string;
  /** Called with the kind and the chosen device's id. */
  onSelect: (kind: CallDeviceKind, deviceId: string) => void;
  /** Which rows to draw, in order. Defaults to every kind with a list. */
  show?: CallDeviceKind[];
  /** The microphone's level now, 0 to 1, drawn under its select. */
  level?: number;
  /** Plays a short sound on the chosen speaker. */
  onTestSpeaker?: () => void;
  /** Whether the browser lets the call use the microphone. `denied` and `missing` replace the select with why. */
  micAccess?: DeviceAccess;
  /** The same for the camera. */
  cameraAccess?: DeviceAccess;
  /** Asks the browser again after a block. */
  onRetryAccess?: (kind: 'microphone' | 'camera') => void;
  className?: string;
}

const LABEL: Record<CallDeviceKind, string> = { microphone: 'Microphone', speaker: 'Speaker', camera: 'Camera' };

/** A device's name: its own label, or "Microphone 2" while the browser hides labels. */
export function deviceLabel(d: CallDevice, i: number, kind: CallDeviceKind): string {
  return d.label?.trim() || `${LABEL[kind]} ${i + 1}`;
}

/** The sentence for a device the call cannot use, or empty. */
export function accessText(kind: 'microphone' | 'camera', access: DeviceAccess | undefined): string {
  if (access === 'denied') return `${LABEL[kind]} blocked by the browser`;
  if (access === 'missing') return `No ${kind} found`;
  return '';
}

export type CallBrowser = 'chrome' | 'edge' | 'safari' | 'firefox' | 'other';

/** Which browser's settings to describe, from a user agent (Edge before Chrome: Edge's names Chrome too). */
export function callBrowser(ua: string = typeof navigator === 'undefined' ? '' : navigator.userAgent): CallBrowser {
  if (/Edg\//.test(ua)) return 'edge';
  if (/Firefox\//.test(ua)) return 'firefox';
  if (/Chrome\/|CriOS\//.test(ua)) return 'chrome';
  if (/Safari\//.test(ua)) return 'safari';
  return 'other';
}

/**
 * How to undo a block in this browser, in one sentence: where the control is
 * and what to set. The call never opens the browser's settings itself; it
 * says where they are, then Try again asks once more.
 */
export function accessHowTo(kind: 'microphone' | 'camera', browser: CallBrowser = callBrowser()): string {
  const Word = LABEL[kind];
  switch (browser) {
    case 'chrome':
    case 'edge':
      return `Click the site controls at the left of the address bar, set ${Word} to Allow, then try again.`;
    case 'safari':
      return `Open Safari › Settings for this website, set ${Word} to Allow, then try again.`;
    case 'firefox':
      return `Click the crossed-out ${kind} in the address bar, clear the block, then try again.`;
    default:
      return `Allow the ${kind} in this site's settings (beside the address), then try again.`;
  }
}

/** The device rows. See the module comment. */
export function DevicePicker({
  microphones, speakers, cameras, microphoneId, speakerId, cameraId, onSelect, show, level, onTestSpeaker,
  micAccess = 'granted', cameraAccess = 'granted', onRetryAccess, className = '',
}: DevicePickerProps) {
  const lists: Record<CallDeviceKind, CallDevice[] | undefined> = { microphone: microphones, speaker: speakers, camera: cameras };
  const ids: Record<CallDeviceKind, string | undefined> = { microphone: microphoneId, speaker: speakerId, camera: cameraId };
  const kinds = show ?? (['microphone', 'speaker', 'camera'] as const).filter((k) => lists[k] !== undefined);
  return (
    <div className={`strata-call-devices ${className}`.trim()}>
      {kinds.map((kind) => {
        const access = kind === 'microphone' ? micAccess : kind === 'camera' ? cameraAccess : 'granted';
        const blocked = kind !== 'speaker' ? accessText(kind, access) : '';
        const list = lists[kind] ?? [];
        if (kind === 'speaker' && !list.length) return null;
        return (
          <div key={kind} className="strata-call-devices__row" data-kind={kind}>
            {blocked ? (
              <div className="strata-call-devices__blocked" role="status">
                <p className="strata-call-devices__label">{LABEL[kind]}</p>
                <p className="strata-call-devices__why">{blocked}</p>
                {access === 'denied' && (
                  <p className="strata-call-devices__help">{accessHowTo(kind === 'camera' ? 'camera' : 'microphone')}</p>
                )}
                {access === 'denied' && onRetryAccess && kind !== 'speaker' && (
                  <Button variant="secondary" size="sm" onClick={() => onRetryAccess(kind)}>Try again</Button>
                )}
              </div>
            ) : (
              <>
                <Field label={LABEL[kind]}>
                  <Select value={ids[kind] ?? list[0]?.deviceId ?? ''} onChange={(e) => onSelect(kind, e.target.value)} compact>
                    {list.map((d, i) => <option key={d.deviceId || i} value={d.deviceId}>{deviceLabel(d, i, kind)}</option>)}
                  </Select>
                </Field>
                {kind === 'microphone' && level !== undefined && <LevelMeter level={level} bars={10} label="Microphone level" className="strata-call-devices__level" />}
                {kind === 'speaker' && onTestSpeaker && (
                  <Button variant="ghost" size="sm" onClick={onTestSpeaker} icon={<Volume2 aria-hidden className="h-4 w-4" />}>Test speaker</Button>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
