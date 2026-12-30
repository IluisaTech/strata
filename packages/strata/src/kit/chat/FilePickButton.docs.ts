import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'FilePickButton',
  components: ['FilePickButton'],
  summary: 'A button that opens the file chooser and hands the picked files to `onFiles`, nothing else: the paperclip in a message box, "Upload" in a toolbar. One tab stop over a hidden file input that clears after each pick.',
  variants: [
    { name: 'FilePickButton size="icon-sm"', use: 'The paperclip in a message box; `label` names it ("Attach files").' },
    { name: 'FilePickButton', use: 'A text button ("Upload files") in a toolbar.' },
    { name: 'FilePickButton multiple / accept', use: 'Several files at once; limit the chooser to types.' },
    { name: 'FilePickButton disabledReason', use: 'Why picking is off now ("Join the channel to attach files").' },
  ],
  states: ['Default', 'Disabled with a reason'],
  do: [
    'Show what was picked next to it (chips with a remove control) and upload from there.',
    'Accept a drop on the surrounding area too, with the same handler.',
    'Name an icon-only button with what it does: "Attach files".',
  ],
  dont: [
    'Use it where a labelled field with a preview fits; that is `FileInput`.',
    'Build your own hidden input and click it from a div.',
    'Disable it without saying why.',
  ],
  a11y: [
    'It is one `Button`; the input is hidden and out of the tab order, so the button is the only stop.',
    'An icon size takes `label` as its accessible name; a disabled button reads its reason.',
  ],
  guards: ['chat/chat.test.tsx'],
};
