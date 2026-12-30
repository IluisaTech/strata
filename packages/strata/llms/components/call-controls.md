# CallControls

> The call's control row: microphone and camera with their device menus, share, reactions, captions, chat, people, more and Leave.

Import: `import { CallControls } from '@iluisa/strata/kit';` · Specialist component: reach for the core set first. · Category: Actions.

## When to use it
- Under the call grid, and in its small size inside the docked bar.
- Pass only the handlers the call supports; each control without one is left out.
- Say why a control is off with its disabled reason.

## Use something else when
- For a page's actions; that is a toolbar. → `Toolbar` ([card](toolbar.md))

## It replaces
- a row of icon buttons for mute and camera: loses the pressed state, the blocked-device help and the two-step Leave.

## Variants
- `size="md"`: Under the stage on the call page.
- `size="sm"`: Inside the docked `CallBar`: icon buttons, Leave as an icon, and expand to open the call page.
- `devices`: Adds a chevron menu beside the microphone and the camera with the device lists.
- `onShareOpen`: Share opens the `SharePicker` (screen or a live file) instead of toggling a screen share.
- `onChatChange / onPeopleChange`: Chat and People toggle their side panels, with unread and lobby counts on the button.
- `isHost + onEndForAll`: Leave becomes a split button with End meeting for everyone, confirmed first; More adds Lock meeting.
- `callNoun`: What End for everyone calls the call ("meeting" by default, "huddle" for a huddle).
- `more`: An overflow menu for the rest (start recording, copy link, settings).

## States
- Microphone on and off
- Camera on and off
- Sharing (pressed)
- Share unavailable (disabled with its reason)
- Device blocked (an amber mark, a menu that says how to allow it)
- No device (disabled with its reason)
- Hand raised (pressed)
- Chat with unread messages
- People with someone in the lobby
- Meeting locked (checked in More)
- Ending for everyone (confirm dialog)

## Do
- Keep Leave last and apart from the rest.
- Say why share is unavailable in `shareDisabledReason`.
- Pass `onRetryAccess` so a blocked device can ask the browser again.

## Don't
- Colour a muted microphone red; the struck glyph and the label say it.
- Mount two sets that both answer the shortcuts; the newest set owns them.
- Ask for the camera before the person turns it on.

## Accessibility
- A group named "Call controls"; every button has a name that says what it will do ("Mute", "Turn on camera", "Leave"), with counts in words ("Chat, 3 unread", "People, 8, 2 waiting in the lobby").
- The shortcuts are in the tooltip and in `aria-keyshortcuts`.
- A blocked device's menu is reached by the same button and explains itself in text.

## Props

| Component | Prop | Type | Default | Notes |
|---|---|---|---|---|
| CallControls | `micOn` (required) | `boolean` |  | Whether your microphone is on. |
| CallControls | `onMicChange` (required) | `(on: boolean) => void` |  | Called with the new state (the button, or ⌘D / Ctrl+D). |
| CallControls | `cameraOn` (required) | `boolean` |  | Whether your camera is on. |
| CallControls | `onCameraChange` (required) | `(on: boolean) => void` |  | Called with the new state (the button, or ⌘E / Ctrl+E). |
| CallControls | `onLeave` (required) | `() => void` |  | Leaves the call. |
| CallControls | `sharing` | `boolean` | `false` | Whether you are sharing your screen. |
| CallControls | `onShareChange` | `((on: boolean) => void)` |  | Starts or stops sharing. Without it there is no share button. |
| CallControls | `shareDisabledReason` | `string` |  | Why sharing is off here ("Sharing is off in this call"); the button stays, disabled with the reason. |
| CallControls | `onShareOpen` | `(() => void)` |  | Opens the share picker (a screen, or an Iluisa file) instead of starting a screen share at once. While sharing, the button stops it. |
| CallControls | `onEffects` | `(() => void)` |  | Opens your background effects (the settings' Effects tab). |
| CallControls | `effectsOn` | `boolean` | `false` | An effect is on: the Effects button is pressed. |
| CallControls | `onReact` | `((emoji: string) => void)` |  | Sends a reaction. With it, the Reactions menu. |
| CallControls | `reactionsDisabledReason` | `string` |  | Why reactions are off ("Reactions are off in this meeting"). |
| CallControls | `handRaised` | `boolean` | `false` | Whether your hand is up. |
| CallControls | `onHandChange` | `((raised: boolean) => void)` |  | Raises or lowers your hand (the button, or ⌘⇧K / Ctrl+Shift+K). |
| CallControls | `captionsOn` | `boolean` | `false` | Whether captions show over the stage. |
| CallControls | `onCaptionsChange` | `((on: boolean) => void)` |  | Shows or hides captions. With it, the Captions button. |
| CallControls | `captionsDisabledReason` | `string` |  | Why captions can't show now ("Captions show while the meeting is transcribed"); the button stays, disabled with the reason. |
| CallControls | `chatOpen` | `boolean` | `false` | Whether the chat panel is open. |
| CallControls | `onChatChange` | `((open: boolean) => void)` |  | Opens or closes the chat panel. |
| CallControls | `chatUnread` | `number` | `0` | Unread messages, drawn on the Chat button. |
| CallControls | `peopleOpen` | `boolean` | `false` | Whether the people panel is open. |
| CallControls | `onPeopleChange` | `((open: boolean) => void)` |  | Opens or closes the people panel. |
| CallControls | `peopleCount` | `number` |  | How many are in the call, drawn on the People button. |
| CallControls | `lobbyCount` | `number` | `0` | How many wait in the lobby: a dot on People, and said in its name. |
| CallControls | `onSettings` | `(() => void)` |  | Opens the call settings (More › Settings). |
| CallControls | `layout` | `string` |  | The current layout (the Layout menu). |
| CallControls | `onLayoutChange` | `((layout: string) => void)` |  | Picks a layout. With it, a Layout button whose menu lists the layouts, one level deep. |
| CallControls | `layouts` | `{ value: string; label: string; }[]` | `LAYOUTS` | The layouts offered. Default grid, gallery, speaker. |
| CallControls | `layoutItems` | `MenuEntry[]` |  | More entries in the Layout menu, after the layouts (Unpin Ada). |
| CallControls | `isHost` | `boolean` | `false` | You run the meeting: Lock meeting in More, and End for everyone with `onEndForAll`. |
| CallControls | `locked` | `boolean` | `false` | The meeting is locked: nobody new can join. |
| CallControls | `onLockChange` | `((locked: boolean) => void)` |  | Locks or unlocks the meeting (host). |
| CallControls | `onEndForAll` | `(() => void)` |  | Ends the call for everyone. With `isHost`, Leave opens a panel with Leave and End for everyone. |
| CallControls | `ending` | `boolean` | `false` | End for everyone is on its way: its button is busy. |
| CallControls | `leaveSide` | `'top' \| 'right'` | `'top'` | Which way the leave panel opens. Default `top`; the docked bar in a rail wants `right`, past the rail, so it covers nobody. |
| CallControls | `micAccess` | `'denied' \| 'granted' \| 'prompt' \| 'missing'` | `'granted'` | Whether the browser lets the call use the microphone. Default `granted`. |
| CallControls | `cameraAccess` | `'denied' \| 'granted' \| 'prompt' \| 'missing'` | `'granted'` | The same for the camera. Default `granted`. |
| CallControls | `onRetryAccess` | `((kind: 'camera' \| 'microphone') => void)` |  | Asks the browser again after a block. |
| CallControls | `devices` | `Omit<DevicePickerProps, 'className' \| 'show' \| 'micAccess' \| 'cameraAccess' \| 'onRetryAccess'>` |  | The device lists and choice. With them, the microphone and the camera each get a device menu. |
| CallControls | `onExpand` | `(() => void)` |  | Opens the full call page (the docked bar's expand). |
| CallControls | `more` | `MenuEntry[]` |  | The ⋯ menu: record, notes, copy link, layout. |
| CallControls | `size` | `'md' \| 'sm'` | `'md'` | `md` (default): the stage's row, Leave with its word. `sm`: the docked bar's glyph row. |
| CallControls | `shortcuts` | `boolean` | `true` | Answers ⌘D / Ctrl+D and ⌘E / Ctrl+E. Default on. |
| CallControls | `leaveLabel` | `string` | `'Leave'` | The leave button's word. Default "Leave". |
| CallControls | `callNoun` | `string` | `'meeting'` | What the call is called in End for everyone ("meeting", "huddle"). Default "meeting". |
| CallControls | `children` | `ReactNode` |  | More controls, after the share button. |
| CallControls | `className` | `string` | `''` |  |

## Example

The code the site runs on its CallControls page (`#/call-controls`).

```tsx
import { CallControls } from '@iluisa/strata/kit';
import { useState } from 'react';

export default function InACall() {
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [left, setLeft] = useState(false);
  if (left) return <p className="text-sm text-ink-muted">You left the call.</p>;
  return (
    <CallControls
      micOn={micOn} onMicChange={setMicOn}
      cameraOn={cameraOn} onCameraChange={setCameraOn}
      sharing={sharing} onShareChange={setSharing}
      onLeave={() => setLeft(true)}
      more={[{ label: 'Start recording', onSelect: () => {} }, { label: 'Copy link', onSelect: () => {} }]}
    />
  );
}
```
