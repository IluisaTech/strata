import type { ComponentEntry } from './types';

/**
 * The call parts and dictation: their own file so the meeting pieces sit
 * together in the source; each lands in its category on the index. The whole
 * huddle, every state, is the call demo (`#/demo/call`).
 */
export const entries: ComponentEntry[] = [
  {
    slug: 'video-tile',
    name: 'VideoTile',
    category: 'Data display',
    summary: 'One person in a call: their camera, their screen or their avatar, with a name plate that carries the level meter or the muted glyph.',
    usage: {
      when: [
        'A cell of a call grid, the stage, the filmstrip under a share or the docked bar\'s spotlight.',
        'Pass the stream, a track or an attach callback; play the audio elsewhere.',
        'Put tile actions in overlay or menu; they show on hover or focus.',
      ],
      whenNot: [
        { text: 'For a person outside a call; that is an avatar.', to: 'avatar' },
        { text: 'For a whole call\'s layout; that is the call grid.', to: 'call-grid' },
      ],
      useInsteadOf: [
        { name: '<video> with a name label over it', note: 'misses the camera-off avatar, the meter, the raised hand and the words a screen reader needs.' },
      ],
    },
    props: ['VideoTile'],
  },
  {
    slug: 'call-grid',
    name: 'CallGrid',
    category: 'Layout and containers',
    summary: 'Everyone in a call laid out to fit: a grid, a gallery of up to 49, or a share on the stage with the people in a strip.',
    usage: {
      when: [
        'The main stage of a huddle or a meeting.',
        'Pass screen to put a share on the stage; pinnedId and spotlightIds lead the order.',
        'Use waiting for the line shown while you are alone.',
      ],
      whenNot: [
        { text: 'For a shared file\'s live content; that is the share stage.', to: 'share-stage' },
      ],
      useInsteadOf: [
        { name: 'a CSS grid of video elements', note: 'leaves empty cells, crops shares and has no page past the gallery size.' },
      ],
    },
    props: ['CallGrid'],
  },
  {
    slug: 'call-controls',
    name: 'CallControls',
    category: 'Actions',
    summary: 'The call\'s control row: microphone and camera with their device menus, share, reactions, captions, chat, people, more and Leave.',
    usage: {
      when: [
        'Under the call grid, and in its small size inside the docked bar.',
        'Pass only the handlers the call supports; each control without one is left out.',
        'Say why a control is off with its disabled reason.',
      ],
      whenNot: [
        { text: 'For a page\'s actions; that is a toolbar.', to: 'toolbar' },
      ],
      useInsteadOf: [
        { name: 'a row of icon buttons for mute and camera', note: 'loses the pressed state, the blocked-device help and the two-step Leave.' },
      ],
    },
    props: ['CallControls'],
  },
  {
    slug: 'share-stage',
    name: 'ShareStage',
    category: 'Layout and containers',
    summary: 'A presenter\'s screen or a live file on the stage, named for who shares it, with follow, let-others-edit and the people in a strip.',
    usage: {
      when: [
        'Someone shares a screen or a document, diagram or board in a call.',
        'Draw the file\'s live content in content; the stage frames it.',
        'Offer onShareWithThem when some people cannot open the file.',
      ],
      whenNot: [
        { text: 'For a call with no share; that is the call grid.', to: 'call-grid' },
      ],
      useInsteadOf: [],
    },
    props: ['ShareStage'],
  },
  {
    slug: 'participants-panel',
    name: 'ParticipantsPanel',
    category: 'Data display',
    summary: 'The people in a call: the lobby to admit, raised hands in order, then everyone by role, with a host\'s menu per person.',
    usage: {
      when: [
        'The People panel beside a meeting\'s stage.',
        'Pass isHost and onAction for the host\'s mute, spotlight and remove.',
        'Pass lobby with onAdmit and onDeny for a meeting with a waiting room.',
      ],
      whenNot: [
        { text: 'For an organisation\'s member list; that is a list.', to: 'list' },
      ],
      useInsteadOf: [],
    },
    props: ['ParticipantsPanel'],
  },
  {
    slug: 'captions-overlay',
    name: 'CaptionsOverlay',
    category: 'Feedback and states',
    summary: 'Live captions along the foot of the stage: the last few lines, each with its speaker, the line still being said drawn lighter.',
    usage: {
      when: [
        'Over the call stage while captions are on.',
        'Say starting, unavailable or error with state, and offer onRetry.',
      ],
      whenNot: [
        { text: 'For the whole conversation to read back; that is the transcript panel.', to: 'call-transcript-panel' },
      ],
      useInsteadOf: [],
    },
    props: ['CaptionsOverlay'],
  },
  {
    slug: 'call-transcript-panel',
    name: 'CallTranscriptPanel',
    category: 'Data display',
    summary: 'The live transcript beside a call: lines grouped by speaker run, following the newest unless you scroll back.',
    usage: {
      when: [
        'A Transcript panel beside the stage while notes or captions run.',
        'Say off, paused, starting or unavailable with state and reason.',
      ],
      whenNot: [
        { text: 'For two or three lines over the video; that is the captions overlay.', to: 'captions-overlay' },
        { text: 'For a machine\'s output; that is a log view.', to: 'log-view' },
      ],
      useInsteadOf: [],
    },
    props: ['CallTranscriptPanel'],
  },
  {
    slug: 'dictation-button',
    name: 'DictationButton',
    category: 'Actions',
    summary: 'The microphone beside a text box: start, the take running with its level and time, then stop or cancel while the words are written.',
    usage: {
      when: [
        'In an editor\'s or a message box\'s toolbar, driven by useDictation.',
        'Say why the microphone cannot be used with disabledReason, and offer the fix with reasonAction.',
      ],
      whenNot: [
        { text: 'For a call\'s microphone; that is the call controls.', to: 'call-controls' },
      ],
      useInsteadOf: [
        { name: 'a toggle button over MediaRecorder', note: 'misses the permission ask, the take limit, the processing state and the cancel.' },
      ],
    },
    props: ['DictationButton', 'InsertedSpanChip', 'useDictation', 'useDictationShortcut', 'micProblemText'],
  },
];
