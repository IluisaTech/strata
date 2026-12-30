import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'CallSettingsDialog',
  components: ['CallSettingsDialog'],
  summary: 'The call\'s settings in one dialog, by tab: devices (with the camera preview, mic level and test sound), effects, audio (noise suppression, echo cancellation), video (quality, mirror) and the keyboard shortcuts.',
  variants: [
    { name: 'tab', use: 'Open on a tab: the Effects button lands on `effects`. With `onTabChange` the caller holds it.' },
    { name: 'effects', use: 'The `EffectsPicker` props; without them there is no Effects tab.' },
    { name: 'shortcuts', use: 'The keys table; defaults to `CALL_SHORTCUTS`, drawn for this platform.' },
  ],
  states: ['Devices', 'Effects', 'Audio', 'Video', 'Shortcuts', 'Without effects (no Effects tab)'],
  do: [
    'Apply each change in the media client as it is reported; there is no save button.',
    'Open on the tab the person came for.',
    'Keep the shortcuts table in step with the keys the call answers.',
  ],
  dont: [
    'Duplicate device menus elsewhere with different choices.',
    'Mirror the camera for others; the setting is only your own view.',
    'Put meeting-wide settings (lock, roles) here; they belong to the host\'s menus.',
  ],
  a11y: [
    'A dialog titled "Call settings" with a tab list; arrow keys move between tabs.',
    'Noise suppression and video quality are segmented controls named by their labels; echo cancellation and mirror are switches.',
    'The shortcuts are a table with a caption and column headers.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
