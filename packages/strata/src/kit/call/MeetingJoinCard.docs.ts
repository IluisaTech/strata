import type { ComponentDoc } from '../docs/types';

export const doc: ComponentDoc = {
  entry: 'MeetingJoinCard',
  components: ['MeetingJoinCard'],
  summary: 'The pre-join card for a scheduled meeting: `PreJoinCard` with the meeting\'s title, when it is ("Today 10:00–10:30 · starts in 12 min"), who organized it, and Join now.',
  variants: [
    { name: 'meeting', use: 'The title, start, end and organizer.' },
    { name: 'now', use: 'Holds the clock for a still render or a test.' },
    { name: 'joinDisabledReason', use: 'Join now off with the reason beside it ("This meeting isn\'t set up yet.").' },
    { name: 'narrow (a meeting page\'s join column)', use: 'As `PreJoinCard`: the side wraps under the preview and the name plate never meets the toggles.' },
  ],
  states: ['Starts soon', 'Started', 'Ended', 'Tomorrow or later', 'With an organizer', 'Join now disabled with a reason', 'Narrow card', 'Every PreJoinCard state'],
  do: [
    'Let people join early; the meeting opens when the first person joins.',
    'Pass the organizer so guests know whose meeting it is.',
    'Use `meetingWhen` for the same line elsewhere (a calendar row).',
  ],
  dont: [
    'Block joining an ended meeting while people are still in it.',
    'Write the time in UTC; it is the viewer\'s local time.',
    'Repeat the organizer in the title.',
  ],
  a11y: [
    'Everything `PreJoinCard` says, with the time as text, not only a clock face.',
    'The organizer\'s avatar is named, and the line says "Organized by Ada Moss".',
    'Join now is the primary button and the first action in reading order.',
  ],
  guards: ['call/meeting.test.tsx', 'call/call.test.tsx', 'call/call.plainCss.test.ts'],
};
