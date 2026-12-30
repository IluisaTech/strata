/**
 * Call parts: a video tile, the grid, the controls and their device menus,
 * the docked bar, the header pill, the pre-join card and the consent notice;
 * the meeting parts (presenter stage, live file sharing, effects, settings,
 * reactions, people, chat, lobby, captions, the live transcript, recording).
 * Media-library agnostic: each part takes a `MediaStream`, a
 * `MediaStreamTrack` or an `attach(el)` callback with plain props, so the
 * media client (and the call's audio) stays with the app.
 */
export { VideoTile, type VideoTileProps } from './VideoTile';
export { CallGrid, type CallGridProps } from './CallGrid';
export { CallControls, type CallControlsProps } from './CallControls';
export { DevicePicker, deviceLabel, accessText, accessHowTo, callBrowser, type DevicePickerProps, type CallBrowser } from './DevicePicker';
export { CallBar, type CallBarProps } from './CallBar';
export { CallPill, type CallPillProps } from './CallPill';
export { PreJoinCard, type PreJoinCardProps } from './PreJoinCard';
export { ConsentNotice, consentTitle, consentText, type ConsentNoticeProps } from './ConsentNotice';
export { ShareStage, type ShareStageProps } from './ShareStage';
export { SharePicker, type SharePickerProps, type SharePickerFilesState } from './SharePicker';
export { ShareAccessCard, type ShareAccessCardProps, type ShareAccessState } from './ShareAccessCard';
export { EffectsPicker, CALL_EFFECTS, type EffectsPickerProps, type CallBackgroundImage } from './EffectsPicker';
export {
  CallSettingsDialog, CALL_SHORTCUTS, type CallSettingsDialogProps, type CallSettingsTab,
  type NoiseSuppression as CallNoiseSuppression, type VideoQuality as CallVideoQuality,
} from './CallSettingsDialog';
export { ReactionsMenu, type ReactionsMenuProps } from './ReactionsMenu';
export { ParticipantsPanel, type ParticipantsPanelProps, type ParticipantAction } from './ParticipantsPanel';
export { CallChatPanel, type CallChatPanelProps, type CallChatState } from './CallChatPanel';
export { MeetingJoinCard, meetingWhen, type MeetingJoinCardProps, type ScheduledMeeting } from './MeetingJoinCard';
export { LobbyCard, type LobbyCardProps, type LobbyState } from './LobbyCard';
export { CallTranscriptPanel, transcriptRuns, type CallTranscriptPanelProps, type TranscriptPanelState, type TranscriptLine } from './CallTranscriptPanel';
export { CaptionsOverlay, type CaptionsOverlayProps, type CaptionsState, type CaptionLine } from './CaptionsOverlay';
export { RecordingIndicator, type RecordingIndicatorProps, type RecordingState } from './RecordingIndicator';
export { useCallAnnouncer, useCallClock, useSettledQuality as useSettledCallQuality } from './parts';
export {
  SPEAKING_LEVEL, isSpeaking, callWord, callClock, callLength, namesText as callNames, displayName as callDisplayName, participantText, gridShape, gridFit, tileOrder, hasVideo,
  callOrdinal, MAX_GALLERY, CALL_REACTIONS, raisedHands, fileKindWord,
  type CallQuality, type DeviceAccess, type CallStatus, type CallKind, type CallMedia, type CallAttach, type CallParticipant, type CallDevice, type CallDeviceKind,
  type CallRole, type SharedFile, type SharedFileKind,
} from './model';
