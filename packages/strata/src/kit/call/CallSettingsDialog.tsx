/**
 * `CallSettingsDialog`: the call's settings in one dialog, by tab.
 *
 *  - **Devices**: the camera preview (the caller's), the microphone with its
 *    live level, the speaker with a test sound, and the camera.
 *  - **Effects**: your background (`EffectsPicker`). Left out without `effects`.
 *  - **Audio**: noise suppression (off, standard, high) and echo cancellation.
 *  - **Video**: sending quality (automatic, HD, data saver) and whether you
 *    see your own camera mirrored (others never do).
 *  - **Shortcuts**: the keys the call answers, drawn for this platform.
 *
 * Every setting is controlled: it reports a change and the media client
 * applies it. Opening on a tab (`tab`) lets the Effects button land there.
 */
import { useState, type ReactNode } from 'react';
import { Dialog } from '../Dialog';
import { Switch } from '../Field';
import { Kbd } from '../Kbd';
import { SegmentedControl } from '../SegmentedControl';
import { TabPanel, Tabs } from '../Tabs';
import { DevicePicker, type DevicePickerProps } from './DevicePicker';
import { EffectsPicker, type EffectsPickerProps } from './EffectsPicker';

export type CallSettingsTab = 'devices' | 'effects' | 'audio' | 'video' | 'shortcuts';
export type NoiseSuppression = 'off' | 'standard' | 'high';
export type VideoQuality = 'auto' | 'hd' | 'saver';

/** The keys a call answers, in `Kbd`'s form, with what each does. */
export const CALL_SHORTCUTS: { keys: string; action: string }[] = [
  { keys: 'mod+d', action: 'Turn your microphone on or off' },
  { keys: 'mod+e', action: 'Turn your camera on or off' },
  { keys: 'mod+shift+k', action: 'Raise or lower your hand' },
];

export interface CallSettingsDialogProps {
  open: boolean;
  onClose: () => void;
  /** The tab shown. With `onTabChange` the caller holds it; without, it is where the dialog opens. Default `devices`. */
  tab?: CallSettingsTab;
  onTabChange?: (tab: CallSettingsTab) => void;
  /** The device lists, choice, live level and test sound. */
  devices: Omit<DevicePickerProps, 'className'>;
  /** Your camera, live, above the device rows. */
  devicePreview?: ReactNode;
  /** The background effects. Without it there is no Effects tab. */
  effects?: Omit<EffectsPickerProps, 'className'>;
  /** Noise suppression. Default `standard`. */
  noiseSuppression?: NoiseSuppression;
  onNoiseSuppressionChange?: (v: NoiseSuppression) => void;
  /** Echo cancellation. Default on. */
  echoCancellation?: boolean;
  onEchoCancellationChange?: (on: boolean) => void;
  /** The quality your camera is sent at. Default `auto`. */
  videoQuality?: VideoQuality;
  onVideoQualityChange?: (v: VideoQuality) => void;
  /** Whether you see your own camera mirrored. Default on. */
  mirror?: boolean;
  onMirrorChange?: (on: boolean) => void;
  /** The shortcuts table. Defaults to `CALL_SHORTCUTS`. */
  shortcuts?: { keys: string; action: string }[];
}

const ID = 'strata-call-settings';

/** The call settings. See the module comment. */
export function CallSettingsDialog({
  open, onClose, tab, onTabChange, devices, devicePreview, effects,
  noiseSuppression = 'standard', onNoiseSuppressionChange, echoCancellation = true, onEchoCancellationChange,
  videoQuality = 'auto', onVideoQualityChange, mirror = true, onMirrorChange, shortcuts = CALL_SHORTCUTS,
}: CallSettingsDialogProps) {
  const [own, setOwn] = useState<CallSettingsTab>(tab ?? 'devices');
  const held = onTabChange && tab ? tab : own;
  const current: CallSettingsTab = !effects && held === 'effects' ? 'devices' : held;
  const setTab = (t: CallSettingsTab) => { setOwn(t); onTabChange?.(t); };
  const tabs: { value: CallSettingsTab; label: string }[] = [
    { value: 'devices', label: 'Devices' },
    ...(effects ? [{ value: 'effects' as const, label: 'Effects' }] : []),
    { value: 'audio', label: 'Audio' },
    { value: 'video', label: 'Video' },
    { value: 'shortcuts', label: 'Shortcuts' },
  ];
  return (
    <Dialog open={open} onClose={onClose} title="Call settings" size="lg">
      <div className="strata-call-settings">
        <Tabs value={current} onChange={setTab} tabs={tabs} label="Call settings" idPrefix={ID} />
        <TabPanel value="devices" active={current} idPrefix={ID} className="strata-call-settings__panel">
          {devicePreview && <div className="strata-call-settings__preview">{devicePreview}</div>}
          <DevicePicker {...devices} className="strata-call-settings__devices" />
        </TabPanel>
        {effects && (
          <TabPanel value="effects" active={current} idPrefix={ID} className="strata-call-settings__panel">
            <EffectsPicker {...effects} />
          </TabPanel>
        )}
        <TabPanel value="audio" active={current} idPrefix={ID} className="strata-call-settings__panel">
          <div className="strata-call-settings__row">
            <p className="strata-call-settings__label" id={`${ID}-noise`}>Noise suppression</p>
            <SegmentedControl<NoiseSuppression>
              labelledBy={`${ID}-noise`} value={noiseSuppression} onChange={(v) => onNoiseSuppressionChange?.(v)}
              segments={[{ value: 'off', label: 'Off' }, { value: 'standard', label: 'Standard' }, { value: 'high', label: 'High' }]}
            />
            <p className="strata-call-settings__help">High removes more background noise, and some music with it.</p>
          </div>
          <Switch checked={echoCancellation} onChange={(on) => onEchoCancellationChange?.(on)} label="Echo cancellation" />
        </TabPanel>
        <TabPanel value="video" active={current} idPrefix={ID} className="strata-call-settings__panel">
          <div className="strata-call-settings__row">
            <p className="strata-call-settings__label" id={`${ID}-quality`}>Video quality</p>
            <SegmentedControl<VideoQuality>
              labelledBy={`${ID}-quality`} value={videoQuality} onChange={(v) => onVideoQualityChange?.(v)}
              segments={[{ value: 'auto', label: 'Automatic' }, { value: 'hd', label: 'HD' }, { value: 'saver', label: 'Data saver' }]}
            />
            <p className="strata-call-settings__help">Data saver sends and receives less video on a slow connection.</p>
          </div>
          <Switch checked={mirror} onChange={(on) => onMirrorChange?.(on)} label="Mirror my video" help="Only you see it mirrored." />
        </TabPanel>
        <TabPanel value="shortcuts" active={current} idPrefix={ID} className="strata-call-settings__panel">
          <table className="strata-call-keys">
            <caption className="sr-only">Keyboard shortcuts in a call</caption>
            <thead>
              <tr><th scope="col">Keys</th><th scope="col">Does</th></tr>
            </thead>
            <tbody>
              {shortcuts.map((s) => (
                <tr key={s.keys}><td><Kbd keys={s.keys} /></td><td>{s.action}</td></tr>
              ))}
            </tbody>
          </table>
        </TabPanel>
      </div>
    </Dialog>
  );
}
