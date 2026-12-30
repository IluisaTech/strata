import { useState, type ReactNode } from 'react';
import { EventCalendar, type CalendarEvent, type CalendarSpan } from '@iluisa/strata/kit/datetime';
import { Timestamp } from '@iluisa/strata/kit';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const EVENTS: CalendarEvent[] = [
  { id: 'a', title: 'Standup', start: at(1, 9), end: at(1, 9, 15) },
  { id: 'b', title: 'Standup', start: at(2, 9), end: at(2, 9, 15) },
  { id: 'c', title: 'Design review', start: at(2, 11), end: at(2, 12), status: 'tentative' },
  { id: 'd', title: 'Hiring sync', start: at(2, 11, 30), end: at(2, 12, 30), tone: 'violet' },
  { id: 'e', title: 'Customer call', start: at(3, 14), end: at(3, 15), tone: 'success' },
  { id: 'f', title: 'Planning', start: at(4, 10), end: at(4, 11, 30), status: 'declined' },
];

export default function AWeek() {
  const [span, setSpan] = useState<CalendarSpan>('week');
  const [anchor, setAnchor] = useState(new Date(2026, 11, 2));
  const [said, setSaid] = useState<ReactNode>(null);
  return (
    <div className="space-y-2">
      <EventCalendar label="Meetings" events={EVENTS} span={span} onSpanChange={setSpan} anchor={anchor} onAnchorChange={setAnchor}
        now={new Date(2026, 11, 2, 10, 20).getTime()} onEventOpen={(e) => setSaid(`Opened ${e.title}`)}
        onSlotSelect={(start) => setSaid(<>New event at <Timestamp value={start} format="datetime" /></>)} />
      <p className="text-sm text-ink-muted" aria-live="polite">{said}</p>
    </div>
  );
}
