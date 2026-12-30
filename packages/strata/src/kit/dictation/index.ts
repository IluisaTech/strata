/**
 * Dictation: the mic (`DictationButton`), the take (`useDictation`), the key
 * (`useDictationShortcut`, Mod+Shift+Space) and the chip by the words put in
 * (`InsertedSpanChip`). The words land through the editor's handle
 * (`anchor()`, `insertAt()`, `decorate()`), held through others' edits.
 */
export { DictationButton, dictationClock, type DictationButtonProps, type DictationButtonState, type DictationMode, type DictationAction } from './DictationButton';
export { InsertedSpanChip, type InsertedSpanChipProps } from './InsertedSpanChip';
export {
  useDictation, browserDictationEnv, pickDictationMime, dictationActive, DICTATION_MIME, DICTATION_BITRATE, DICTATION_MAX_SECONDS,
  type Dictation, type DictationEnv, type DictationPhase, type DictationTake, type DictationSegment, type UseDictationOptions,
} from './useDictation';
export { segmentStep, textSince, joinWords, DEFAULT_SEGMENT_POLICY, SEGMENT_START, type SegmentPolicy, type SegmentState, type SegmentAction } from './segmenter';
export {
  deviceSpeechStatus, installDeviceSpeech, deviceRecognizer, deviceSpeechCtor,
  type DeviceSpeechStatus, type LiveRecognizer, type RecognizedText,
} from './deviceSpeech';
export { useDictationShortcut, dictationKeyStep, DICTATION_KEY_IDLE, DICTATION_KEYS, DICTATION_HOLD_MS, type DictationShortcutOptions, type DictationKeyAction, type DictationKeyEvent, type DictationKeyState } from './shortcut';
export { accessFromError, micProblemText, type MicProblem } from './access';
