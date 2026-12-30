/**
 * One segment of a date or time field (month, day, year, hour, minute, AM/PM):
 * a `spinbutton` from React Aria's `useDateSegment`, or a literal between
 * them, hidden from assistive tech. Shared by `DateInput`, `DateRangeInput`
 * and `TimeInput`.
 */
import { useRef } from 'react';
import { useDateSegment } from '@react-aria/datepicker';
import type { DateFieldState, DateSegment } from '@react-stately/datepicker';

export function Segment({ segment, state, invalid }: { segment: DateSegment; state: DateFieldState; invalid: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const { segmentProps } = useDateSegment(segment, state, ref);
  if (segment.type === 'literal') return <span {...segmentProps} className="s-date-literal">{segment.text}</span>;
  return (
    <div
      {...segmentProps}
      ref={ref}
      // The kit's own validity, not only React Aria's min/max: a partial value after blur, a refused submit, a `Field error`.
      aria-invalid={invalid || undefined}
      data-segment={segment.type}
      className="s-date-seg"
    >
      {shownText(segment, state)}
    </div>
  );
}

/**
 * A 24-hour clock pads its hour (00:00, 09:30), as the OS clocks and calendar
 * apps do; a 12-hour clock with AM/PM keeps 9:30. Only ASCII digits are padded.
 */
export function shownText(segment: Pick<DateSegment, 'type' | 'text' | 'isPlaceholder'>, state: Pick<DateFieldState, 'segments'>): string {
  if (segment.type !== 'hour' || segment.isPlaceholder || !/^\d$/.test(segment.text)) return segment.text;
  return state.segments.some((s) => s.type === 'dayPeriod') ? segment.text : `0${segment.text}`;
}

/** Every editable segment filled and a four-digit year (a year under 1000 is still being typed). */
export function isWhole(state: Pick<DateFieldState, 'segments' | 'value'>): boolean {
  const v = state.value as { year?: number } | null;
  return !!v && (v.year === undefined || v.year >= 1000) && state.segments.every((s) => !s.isEditable || !s.isPlaceholder);
}

/** No segment filled. */
export function isEmpty(state: Pick<DateFieldState, 'segments'>): boolean {
  return state.segments.every((s) => !s.isEditable || s.isPlaceholder);
}

/** Some segments filled, not all. */
export function isPartial(state: Pick<DateFieldState, 'segments'>): boolean {
  const editable = state.segments.filter((s) => s.isEditable);
  const filled = editable.filter((s) => !s.isPlaceholder).length;
  return filled > 0 && filled < editable.length;
}
