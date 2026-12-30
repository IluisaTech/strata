/**
 * Chat parts: the rows, the timeline, reactions, who is
 * typing, presence, a message-shaped placeholder and a bare file-pick button.
 * Re-exported from the barrel; the message body stays the caller's
 * (`kit/markdown`), so none of this loads a Markdown engine.
 */
export { MessageRow, type MessageRowProps, type MessageRowAuthor } from './MessageRow';
export { MessageList, dayLabel, dayKey, type MessageListProps, type MessageListContext } from './MessageList';
export { ReactionBar, ReactionPicker, toggleReaction, QUICK_REACTIONS, type ReactionBarProps, type ReactionPickerProps, type ReactionCount } from './ReactionBar';
export { EmojiPicker, frequentEmoji, type EmojiPickerProps } from './EmojiPicker';
export { searchEmoji, emojiByName, emojiEntry, emojiGroups, recentEmoji, rememberEmoji, type EmojiEntry, type EmojiGroup } from './emoji';
export { TypingIndicator, typingText, type TypingIndicatorProps } from './TypingIndicator';
export { PresenceDot, PresenceBadge, presenceText, presenceOf, type PresenceState, type PresenceDotProps, type PresenceBadgeProps } from './Presence';
export { MessageSkeleton, type MessageSkeletonProps } from './MessageSkeleton';
export { FilePickButton, type FilePickButtonProps } from './FilePickButton';
