/**
 * `@iluisa/strata/kit/datetime`: the date and time family, a lazy entry.
 *
 * Built on React Aria's date hooks and `@internationalized/date`, so it is kept
 * out of the main barrel (`@iluisa/strata/kit`): an app that never imports this
 * entry never loads them. Values are ISO strings at every prop.
 *
 *   import { DateInput, DateRangeInput, TimeInput, TimeZoneSelect, TimeRangePicker, Calendar } from '@iluisa/strata/kit/datetime';
 *
 * The styles are plain CSS in the kit's stylesheet (`s-date*`, `s-cal*`; the schedule family `s-evcal*`, `s-freebusy*`, `s-timeline*`).
 */
export { DateInput, dateValidity, type DateGranularity, type DateInputProps, type DateValidity } from './DateInput';
export { DateRangeInput, type DateRange, type DatePreset, type DateRangeInputProps } from './DateRangeInput';
export { TimeInput, type TimeInputProps } from './TimeInput';
export { TimeZoneSelect, allTimeZones, zoneOffset, type TimeZoneSelectProps } from './TimeZoneSelect';
export { Calendar, type CalendarProps } from './Calendar';
export { TimeRangePicker, timeText, zoneWords, type TimeRangePickerProps, type TimeRangeRefresh, type TimeWindowPickerProps } from './TimeRangePicker';
export {
  OBSERVABILITY_RANGES, formatInstant, isRelative, normalizeTimeInput, rangeProblem, rangeWords, resolveRange, resolveTime, shiftRange,
  windowRange, windowWords, zoneOf, zoomOut,
  type Normalized, type QuickRange, type ResolveOptions, type ResolvedRange, type TimeRange, type TimeUnit, type TimeZoneChoice,
} from './timeRange';
export { FUTURE_PRESETS, PAST_PRESETS, rangeRules, resolvePreset, spanDays, toInterval } from './rangeRules';
export {
  canonicalZoneId, nextOccurrence, parseIsoDate, parseIsoTime, parseIsoZoned, placeWallTime, toIsoDate, toIsoTime, toIsoZoned, viewerZone,
  type Disambiguation, type WeekDay,
} from './iso';
export { EventCalendar, spanTitle, type CalendarEvent, type CalendarEventTone, type EventCalendarProps } from './EventCalendar';
export { FreeBusyStrip, type FreeBusyPerson, type FreeBusyStripProps } from './FreeBusyStrip';
export { TimelineRows, type TimelineRow, type TimelineRowsProps, type TimelineTone } from './TimelineRows';
export {
  addDays, addIsoDays, conflicts, daysBetween, freeSlots, gutterZone, instantMs, itemsOnDay, layoutDay, sameDay, shiftSpan, slotAt, spanRange,
  startOfDay, timelineLayout, trackSpan, weekStartOf,
  type BusyBlock, type CalendarSpan, type DatedItem, type FreeSlotOptions, type PlacedItem, type ScheduleInstant, type TimedItem,
  type TimelineBar, type WeekStart,
} from './schedule';
