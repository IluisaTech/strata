import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'ShareAccessCard',
  components: ['ShareAccessCard'],
  summary: 'What fills the stage when a shared live file cannot be shown: you have no access (Request access), you asked, the file moved or was deleted, the presenter lost access, or the share ended. The file\'s glyph and name stay so you know what was shared.',
  variants: [
    { name: 'state="no-access"', use: '"You don\'t have access to Q3 plan" with Request access.' },
    { name: 'state="requested"', use: 'You asked; the presenter has been told.' },
    { name: 'state="removed"', use: 'The file was moved or deleted.' },
    { name: 'state="presenter-lost-access"', use: 'The presenter can no longer open it, so sharing stopped.' },
    { name: 'state="ended"', use: 'The presenter stopped sharing; Open file when you can open it yourself.' },
  ],
  states: ['No access', 'Access requested', 'Moved or deleted', 'Presenter lost access', 'Sharing ended', 'Requesting (busy)'],
  do: [
    'Put it in `ShareStage`\'s `content` slot in place of the editor, so the bar and filmstrip stay.',
    'Tell the presenter about a request; `ShareStage` shows them the count with Share with them.',
    'Offer Open file after a share ends only when the viewer can open it.',
  ],
  dont: [
    'Show an empty stage or a raw error code when a file cannot be shown.',
    'Grant access from the viewer\'s side; only someone who can share it can.',
    'Keep a request button after the request is sent.',
  ],
  a11y: [
    'The line is a polite status, so a change (requested, ended) is said once.',
    'Request access and Open file are named buttons; Request access shows busy while it sends.',
    'The file\'s kind is said in words, not only by the glyph.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.plainCss.test.ts'],
};
