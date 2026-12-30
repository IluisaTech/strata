import type { ComponentEntry } from './types';

/**
 * The chat parts (suite Chat): their own file so the conversation pieces sit
 * together in the source; each lands in its category on the index.
 */
export const entries: ComponentEntry[] = [
  {
    slug: 'message-row',
    name: 'MessageRow',
    category: 'Data display',
    summary: 'One message in a conversation: avatar, author, time and body, with a hover toolbar; follow-on messages fold into compact rows.',
    usage: {
      when: [
        'A message in a channel, a direct message, a thread or a comment stream.',
        'Fold a follow-on message from the same author with compact; the author stays in the accessible text.',
        'Hang reactions, replies or files under the body with footer.',
        'Keep a message you sent in place while it goes, and after it fails, with state and status ("Not sent" with Retry and Delete).',
      ],
      whenNot: [
        { text: 'For a log line from a machine; that is a log view.', to: 'log-view' },
        { text: 'For an activity entry ("Ada merged #12"); a list row carries it.', to: 'list' },
      ],
      useInsteadOf: [
        { name: '<div className="msg">{avatar}{name}{text}</div>', note: 'a hand-made row loses the author on compact rows and has no keyboard path to its tools; MessageRow keeps both.' },
      ],
    },
    props: ['MessageRow'],
  },
  {
    slug: 'message-list',
    name: 'MessageList',
    category: 'Data display',
    summary: 'A conversation\'s scrolling timeline: a live log of message rows with day dividers and a "New" pill above the first unread one.',
    usage: {
      when: [
        'The timeline of a channel, a direct message or a thread.',
        'Pass newFrom with the first unread message\'s key to draw the "New" pill.',
        'Use prev from the render context to fold compact rows.',
      ],
      whenNot: [
        { text: 'While the first page loads; draw MessageSkeleton.', to: 'message-skeleton' },
      ],
      useInsteadOf: [
        { name: 'messages.map(…) with hand-made date headers', note: 'misses the live log, the separator names and the joined New divider.' },
      ],
    },
    props: ['MessageList'],
  },
  {
    slug: 'reaction-bar',
    name: 'ReactionBar',
    category: 'Actions',
    summary: 'The emoji counts under a message, each a toggle for your own, with an add-reaction menu.',
    usage: {
      when: [
        'Under a message or a comment that takes reactions.',
        'Put a ReactionPicker in the message toolbar so a first reaction is one click.',
        'Apply toggleReaction on click before the server answers.',
      ],
      whenNot: [
        { text: 'For a choice that changes state ("Approve"); that is a button.', to: 'button' },
      ],
      useInsteadOf: [],
    },
    props: ['ReactionBar', 'ReactionPicker'],
  },
  {
    slug: 'presence-dot',
    name: 'PresenceDot',
    category: 'Status',
    summary: 'Whether a person is here: filled for active, hollow for away, nothing for offline or unknown; PresenceBadge pins it to an avatar.',
    usage: {
      when: [
        'Beside a person\'s name in a member list or a direct-message header.',
        'On an avatar\'s corner with PresenceBadge.',
        'Map the server\'s word with presenceOf; unknown draws nothing.',
      ],
      whenNot: [
        { text: 'For the state of a service, a build or an agent run; that is a status dot.', to: 'status-tag' },
      ],
      useInsteadOf: [],
    },
    props: ['PresenceDot', 'PresenceBadge'],
  },
  {
    slug: 'typing-indicator',
    name: 'TypingIndicator',
    category: 'Feedback and states',
    summary: 'The quiet line under a message box that says who is typing; it holds its height, and can say a connection state when nobody types.',
    usage: {
      when: [
        'Under a message box, in its column.',
        'Use fallback for "Reconnecting…" while the socket is down.',
      ],
      whenNot: [
        { text: 'For a page-level connection problem; that is a callout.', to: 'callout' },
      ],
      useInsteadOf: [],
    },
    props: ['TypingIndicator'],
  },
  {
    slug: 'message-skeleton',
    name: 'MessageSkeleton',
    category: 'Feedback and states',
    summary: 'Placeholder messages the shape of real ones, for the first load of a conversation.',
    usage: {
      when: [
        'The first load of a channel or a thread, in place of the message list.',
        'Fewer rows in a narrow panel.',
      ],
      whenNot: [
        { text: 'For a table or a list; that is a skeleton.', to: 'skeleton' },
      ],
      useInsteadOf: [],
    },
    props: ['MessageSkeleton'],
  },
  {
    slug: 'file-pick-button',
    name: 'FilePickButton',
    category: 'Actions',
    summary: 'A button that opens the file chooser and hands over the picked files, nothing else: a paperclip in a message box, "Upload" in a toolbar.',
    usage: {
      when: [
        'An attach or upload action whose files show elsewhere (chips under a message box, a list).',
        'Name an icon-only button with label: "Attach files".',
      ],
      whenNot: [
        { text: 'For a labelled form field with a preview of the file; that is a file input.', to: 'file-input' },
      ],
      useInsteadOf: [
        { name: 'a hidden <input type="file"> clicked from a div', note: 'two tab stops or none, and picking the same file twice fires once; FilePickButton is one named button that clears.' },
      ],
    },
    props: ['FilePickButton'],
  },
  {
    slug: 'emoji-picker',
    name: 'EmojiPicker',
    category: 'Forms',
    summary: 'The emoji panel behind Add reaction and a message box\'s emoji button: search by shortcode, frequently used, then every group.',
    usage: {
      when: [
        'Inside your own popover for a message box\'s emoji button.',
        'Call rememberEmoji on a pick so the frequent row follows the person.',
      ],
      whenNot: [
        { text: 'For a reaction under a message; the reaction bar\'s picker already wraps this.', to: 'reaction-bar' },
      ],
      useInsteadOf: [
        { name: 'a second emoji table in the app', note: 'its search and the message box\'s colon autocomplete then find different emoji.' },
      ],
    },
    props: ['EmojiPicker'],
  },
];
