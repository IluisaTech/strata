/**
 * The Strata kit.
 *
 * One design language: semantic tokens only (`@iluisa/strata/css` and the
 * `canvas`/`panel`/`ink`/`edge`/`accent`/tone colours in the Tailwind
 * preset), one named type scale by role, one `Button`, one form family, one
 * surface, one status idiom, one table, one state message, one loading
 * shape. Import every primitive from this barrel; the rails
 * (`@iluisa/strata/rails`) fail a raw palette class, an arbitrary type size
 * or a hand-spelled button recipe anywhere else.
 */
// The publisher's brand mark.
export { Mark, LIGHT_ON_LIGHT } from './Mark';
// Somebody else's mark, from one place, so the surfaces that draw one
// cannot disagree about it.
export { BrandMark, BRANDS, isBrand, type Brand } from './BrandMark';
export { Button, LinkButton, buttonClasses, type ButtonProps, type ButtonVariant, type ButtonSize, type ButtonTone } from './Button';
export { Field, Input, Select, Textarea, Checkbox, Radio, RadioGroup, Switch, TextField, FileInput, FormSection, fitTextarea, type TextareaProps, type SelectProps } from './Field';
export {
  AddCard, Card, ClickableCard, NavItem, PageHeading, HeadingLevel, useHeadingLevel, SectionTitle, TypeTag, explainsInline,
  EmptyState, Skeleton, KeyValues, KeyValue, DetailGrid, DetailGridFull, DetailSection,
  TONE_TEXT, TONE_DOT, PAGE_BG, type Tone, type HeadingLevelValue,
} from './Surfaces';
// Three interactive shapes that are not a `Button` (tabs, a popover menu, a
// sheet), built once instead of per file.
export { Tabs, TabPanel, type TabItem } from './Tabs';
export { Popover, MenuButton, MenuItem, MenuSeparator, placeRight, type PopoverAlign, type PopoverTriggerProps } from './Popover';
export { Sheet, SheetContext, shouldDismiss, type SheetProps, type SheetCloseHow } from './Sheet';
// A resizable split whose separator has a name and a keyboard.
export { SplitPane, STACK_BELOW, useNarrowerThan } from './SplitPane';
// Named slots: content an editor or an experiment can change without a
// release, read from the page's bootstrap block so hydration matches.
export { Slot, SlotOption, SlotSection, SlotProvider, useSlot, useSlotAssignments, type SlotProps } from './Slot';
// Experiment results: clicks over an element, and an effect with its interval.
export { HeatOverlay, regionName, type HeatOverlayProps } from './HeatOverlay';
export { EffectInterval, intervalVerdict, signedPercent, type EffectIntervalProps } from './EffectInterval';
export { CollapsiblePane, PaneSheet, type CollapsiblePaneProps } from './CollapsiblePane';
export {
  useFold, planFold, foldOrder, useContainerWidth, useContainerBelow, usePersistedOpen,
  PANE_COLLAPSE_BELOW, FOLD_HYSTERESIS, COLLAPSE_RAIL_WIDTHS,
  type FoldSpec, type UseFoldOptions, type FoldItem, type FoldOptions,
} from './collapse';
// A modal, a listbox and a pager.
export { Modal } from './Modal';
export { Listbox, type ListboxOption, type ListboxProps } from './Listbox';
export { Pager } from './Pager';
export { DataTable, NameCell, TableFrame, phoneColumns, type Column, type TableSort } from './DataTable';
export { tableStyleAttrs, type TableStyle, type TableRules, type TableDensity, type TableHeader } from './tableStyle';
export type { TableHeight } from './useTableHeight';
// The foundations: the page frame, the four exclusive states of a read, one
// status map and one date formatter.
export { StatusTag, StatusDot } from './StatusTag';
export { PageShell, PageColumn, StandalonePage } from './Layout';
export { BrowseBand } from './BrowseBand';
export { FormActions, PageActions, type PageAction } from './Actions';
export { Stepper, type StepItem } from './Stepper';
export { IdMeta, IdLink, Disclosure, markdownHeadings } from './Meta';
export { SectionDisclosure, DisclosureToggle, DisclosureChevron, DISCLOSURE_LABEL, DISCLOSURE_LABEL_QUIET } from './SectionDisclosure';
export { AsyncRegion, useResource, type Resource } from './AsyncRegion';
export { STATUS, statusTone, statusLabel, type StatusState } from './status';
export { statusOf, healthOf, worstHealth, type Health } from './statusOf';
export {
  formatDate, formatDateTime, formatDayTime, formatWhen, formatOn, formatTime, formatMonth, formatRelative, formatAgo, toDate, localizeInstants, NO_DATE,
  formatWeekday, formatMonthYear, formatLongDay, formatHour, formatDateRange,
  type DateInput, type DateOptions,
} from './dates';
// A segmented control, a stat tile, a search select and a callout.
export { SegmentedControl, type Segment } from './SegmentedControl';
export { StatTile } from './StatTile';
export { SearchSelect, MultiSearchSelect, type PickerOption } from './SearchSelect';
export { Callout } from './Callout';
// The one "not available" state, and its data half.
export { NotAvailable } from './NotAvailable';
export { parseAvailability, gateFrom404, isRouteMissing, probeOnce } from './availability';
export type { Availability, AvailabilityNeed } from './availability';
// Bytes sent, then "Saving to storage…", for every upload.
export {
  TransferProgress, useTransferProgress, transferSentence, formatTransferBytes,
  type TransferState, type TransferPhase,
} from './TransferProgress';

// The layout primitives and the error surfaces, from one import path.
export { SidePanel } from './SidePanel';
export { UnconfiguredState } from './UnconfiguredState';
// The section band and its drill-in, in the kit so they ship with the bands that use them.
export { SectionBand, SectionBandHost, useSectionBandDrill, type SectionNavItem, type SectionBandDrill, type AdoptedSectionBand, type AdoptedBandItem, type SectionBandHostValue } from './SectionBand';
export { ErrorState } from './ErrorState';
export { InlineError } from './InlineError';
// The kit's one seam to the host app (Link, errorFacts, openTrace, strings).
export {
  KitProvider, useKit, configureKit, KIT_DEFAULTS, KIT_STRINGS, KIT_TIMING, useKitTiming,
  type KitConfig, type KitErrors, type KitLinkProps, type KitStrings, type KitTiming, type ErrorFacts, type ErrorStep,
} from './KitProvider';
// One chart module. Time series, bars (stacked, grouped, ranked)
// and the sparkline, in one frame with a table toggle, a keyboard and a
// generated description. Re-exported file by file rather than through
// `charts/index.ts`: a barrel of barrels is a module the bundler keeps in
// every graph that imports the kit, which would put ~10 KB of charts into the
// first paint of an app whose first screen draws none.
export { TimeSeriesChart, Sparkline } from './charts/TimeSeriesChart';
export { BarChart } from './charts/BarChart';
export { ChartFrame } from './charts/ChartFrame';
export { formatNumber, formatCompact, formatUnit, unitTicks, UNITS, type ValueFormat, type TimeGranularity } from './charts/format';
// Dashboard panel forms — a gauge, a donut of parts and a heatmap — in the
// same frame as the others.
export { GaugeChart, stepTone, toneColor, type GaugeStep } from './charts/GaugeChart';
export { PieChart, type PieSlice } from './charts/PieChart';
export { HeatmapChart, type HeatmapRow } from './charts/HeatmapChart';
export type { ChartSeries, ChartX } from './charts/model';
export { Flyout, placeFlyout, type FlyoutDismiss } from './Flyout';
export { usePhone } from './usePhone';
// A destination card with one anatomy, and a keyboard-reachable tooltip.
export { ResourceCard } from './ResourceCard';
export { Tooltip } from './Tooltip';
// A set counted by state as one bar (the rollout of an environment),
// and how much of a limit is used.
export { StatusBar, type StatusBarSegment } from './StatusBar';
export { SummaryBars, type SummaryBin } from './SummaryBars';
export { Meter } from './Meter';
// A reference page's section in one
// bordered card, a small chart's card with an expand, three segments of recent
// health, and AI providers' marks. None constructs anything at import or is
// in `sideEffects`, so each ships only with the screens that draw it, never
// in the first paint.
export { SectionCard } from './SectionCard';
export { ChartCard, type ChartCardView } from './ChartCard';
export { UptimeBar, type UptimeSegment, type UptimeState } from './UptimeBar';
export { ProviderMark, providerMarkKey } from './ProviderMark';
export { seriesStyles } from './charts/model';
// Sizing by feel with an exact number beside it,
// a choice that needs facts per option, and the running summary of a configurator.
export { Slider, SliderField } from './Slider';
export { OptionCards, type OptionCard } from './OptionCards';
export { ConfigSummary, SummaryPart } from './ConfigSummary';
// Instrument pieces: a panel and its readout well, a run's header, a grid of units by state, a
// check list, an offer list, multi-select chips and a money range. None
// constructs anything at import or is in `sideEffects`.
export { Panel, Well, RunHeader } from './Panel';
// `resolveUnit` keys a caller's `words` by the grid's own legend key.
export { UnitGrid, resolveUnit, type Unit } from './UnitGrid';
export { CheckList, OfferList, type CheckItem, type Offer } from './CheckList';
export { ToggleChips, type ToggleChip } from './ToggleChips';
export { formatMoneyRange, formatUsd } from './money';
// A line chart and a scrubber.
export { LineChart, type LineChartProps } from './charts/LineChart';
export { ChartAxisGroup } from './charts/axisColumn';
export { Scrubber, type ScrubberProps } from './charts/Scrubber';
export type { LineX, LineSeries, ChartMarker, SeriesBand, MarkTone } from './charts/lineModel';
// Stage lanes, the not-yet-applied bar, a table with a readout beside it,
// the attention list, who-did-it lines, a change diff, a one-row unit strip,
// the log reader, a command to copy and the typed confirm. None constructs
// anything at import or is in `sideEffects`.
export { StageLanes, StageCard, worstFirst, type StageLane } from './StageLanes';
export { PendingChangesBar, EDITED_ROW_MARK } from './PendingChangesBar';
export { ReadoutSplit } from './ReadoutSplit';
export { AttentionList, attentionStacks, type AttentionItem } from './AttentionList';
export { DotFacts, markLineStarts, leadsWithStatus, type DotFact } from './DotFacts';
export { ActorLine, formatActor, formatActorCaption, UNNAMED_ACCOUNT, type Actor } from './ActorLine';
export { DiffRows, diffCounts, formatDiffSummary, type DiffRow, type DiffChange } from './DiffRows';
export { UnitStrip } from './UnitStrip';
export { LogView, type LogFacet } from './LogView';
export {
  parseLogText, levelOf, parseLogQuery, filterLogLines, firstErrorLine,
  type LogLine, type LogLevel, type LogQuery, type LevelFilter,
} from './logModel';
export { CommandBlock, CopyCommandButton, copyText, type DnsRecord } from './CommandBlock';
export { TypedConfirm, typedMatches } from './TypedConfirm';
// A release per stage as a pip, the Meter's guaranteed mark,
// borrowed and lent stretches and alert marks (in `Meter`), lanes of bars over
// time with the attempt waterfall preset, rules as sentences, and an ordered
// list a person rearranges. None constructs anything at import.
export { ReleaseCell, ReleaseChips, ReleaseLegend, releaseWord, type ReleaseState, type ReleaseChip } from './ReleaseCell';
export type { MeterMark } from './Meter';
export {
  TimelineLanes, AttemptWaterfall, formatDuration, barLook, attemptOutcome,
  type TimelineLane, type TimelineBar, type TimelineLine, type Attempt,
} from './TimelineLanes';
export { SentenceRows, Term, type SentenceRow } from './SentenceRows';
export { OutlineTree, type OutlineNode, type OutlineTarget, type OutlineRowAction, type OutlineTreeProps } from './OutlineTree';
export { ReorderList, moveItem, type ReorderItem } from './ReorderList';

// The adopted component set: one state vocabulary for every region that
// holds data, one box and one section heading, one list with presets, and
// the overlays and actions (the confirm queue and the toast stack). The names
// these fold are still exported, unchanged and `@deprecated` (DEPRECATIONS).
export { RegionState, useRegionState, useReducedMotion, type KitState, type LoadPhase, type RegionStateValue } from './state';
export { StateMessage, type StateMessageKind, type StateMessageProps } from './StateMessage';
export { Progress, type ProgressProps } from './Progress';
export { Section, type SectionProps, type SectionWeight } from './Section';
export { Surface, type SurfaceProps, type SurfaceFrame } from './Surface';
export { List, type ListItem, type ListProps, type ListPreset, type ListCheck, type ListChange } from './List';
export { Dialog, DialogHost, confirmDialog, noticeDialog, type DialogProps, type ConfirmOptions, type NoticeOptions } from './Dialog';
export { Drawer, type DrawerProps } from './Drawer';
export { Menu, ContextMenu, type MenuProps, type MenuAction, type MenuEntry, type ContextMenuProps } from './Menu';
export { Toolbar, type ToolbarProps, type ToolbarAction } from './Toolbar';
export { CopyButton, type CopyButtonProps } from './CopyButton';
export {
  Toast, ToastList, ToastRegion, pushToast, dismissToast, clearToasts, getToasts, subscribeToasts, hasToastHost, useToasts, useNotice,
  MAX_TOASTS, TOAST_TIMEOUT_MS, updateToast, promiseToast,
  settleStickyToasts, claimAnnouncement, rememberFailureToast, resolveFailureToast, registerToastHost, pushToastAfterLoad, TOAST_AFTER_LOAD_KEY,
  type ToastData, type ToastKind, type ToastPlacement, type NoticeApi, type ToastPromiseMessages,
} from './Toast';
// The motion system's script half (the sheet half is `motion.css`): the
// tokens' durations and curves for code that animates, and the app's own
// reduce-motion setting beside the system's.
export { DURATION, EASE, MOTION_ATTR, motionReduced, setKitMotion, useKitMotion, useMotionReduced } from './motion';
// `inert` from a ref, the same on React 18 and 19 (a JSX `inert` prop is not).
export { inertRef, useInert } from './inert';
export { DEPRECATIONS, FOLDED_NAMES, type Deprecation } from './deprecations';
// Plain-CSS components (their sheets ship in the kit stylesheet).
export { Kbd, parseKeys, kbdWords, ariaKeyshortcuts, detectPlatform, usePlatform, matchesKeys, type KbdProps, type KbdPlatform } from './Kbd';
export { Avatar, AvatarGroup, initialsOf, tintOf, groupTints, avatarName, sameOriginImage, AVATAR_TINTS, type AvatarProps, type AvatarSize, type AvatarPerson, type AvatarAgent, type AvatarGroupProps } from './Avatar';
export { Timestamp, timestampText, exactText, elapsedText, machineTime, viewerZone, cadenceOf, type TimestampProps, type TimestampFormat } from './Timestamp';
// `formatDuration` is TimelineLanes' (milliseconds); NumberInput's takes seconds.
export { NumberInput, formatDuration as formatDurationSeconds, parseDuration, parseBytes, snapValue, type NumberInputProps, type NumberUnit } from './NumberInput';
export { Breadcrumbs, crumbLayout, type BreadcrumbsProps, type BreadcrumbItem } from './Breadcrumbs';
export { CommandPalette, QuickPick, filterItems, useCommandPaletteShortcut, type CommandPaletteProps, type QuickPickProps, type CommandItem, type CommandSource } from './CommandPalette';
export { LinkRow, type LinkRowProps, type LinkRowStatus } from './LinkRow';
export { PersonFilter, type PersonFilterProps, type PersonFilterPerson } from './PersonFilter';
export { Image, imageRatio, imageSourceAllowed, type ImageProps, type ImageRatio } from './Image';
export { LabelChip, LabelChips, labelColor, LABEL_COLORS, type LabelChipProps, type LabelChipsProps, type LabelColor } from './LabelChip';
export { ShortcutList, filterShortcuts, type ShortcutListProps, type Shortcut, type ShortcutGroup } from './ShortcutList';
export { ActionRow, type ActionRowProps, type RowAction } from './ActionRow';
// A sheet of cells (staged edits, filters, saved views) and the Add data picker's tile.
export { DataGrid, type DataGridProps } from './DataGrid';
export {
  filterRows, sortRows, filterLabel, opsFor, opLabel, opTakesValue, parseCell, cellText, sameValue, stageCell, editCount, sameView,
  parseClipboard, toClipboard, EMPTY_VIEW,
  type GridColumn, type GridKind, type GridFilter, type GridFilterOp, type GridSort, type GridView, type GridViewState, type GridEdits, type GridSaveResult,
} from './gridModel';
export { SourceTile, SourceTileGrid, type SourceTileProps, type SourceTileState } from './SourceTile';
export { SettingRow, SettingRows, type SettingRowProps, type SettingRowsProps, type SettingRowVariant, type SettingControlA11y } from './SettingRow';
export { AppFrame, frameSandbox, frameAllow, frameableSrc, appFrameRefusal, appFrameSources, APP_FRAME_SANDBOX, APP_FRAME_CROSS_SITE, type AppFrameProps, type AppFramePermission, type AppFrameContent, type AppFrameRefusal, type KitFrameConfig } from './AppFrame';
// Chat parts (suite Chat): rows, the timeline with day dividers and the "New" pill,
// reactions, typing, presence, a message-shaped skeleton and a bare file-pick button.
export * from './chat';
export * from './call';
export * from './dictation';
