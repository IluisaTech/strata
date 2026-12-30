import { useState } from 'react';
import { FreeBusyStrip, freeSlots, type FreeBusyPerson } from '@iluisa/strata/kit/datetime';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const PEOPLE: FreeBusyPerson[] = [
  { id: 'me', name: 'You', busy: [{ start: at(2, 9), end: at(2, 10) }, { start: at(2, 13), end: at(2, 14) }] },
  { id: 'lee', name: 'Lee Wong', busy: [{ start: at(2, 10), end: at(2, 11, 30), tentative: true }] },
  { id: 'sam', name: 'Sam Ortiz', busy: [{ start: at(2, 15), end: at(2, 17) }] },
];
const DAY = new Date(2026, 11, 2);
const SUGGESTED = freeSlots(PEOPLE.map((p) => p.busy), DAY, 5, { length: 30, notBefore: new Date(2026, 11, 2, 8).getTime(), limit: 4 });

export default function FindATime() {
  const [start, setStart] = useState(new Date(2026, 11, 2, 11));
  return (
    <FreeBusyStrip day={DAY} people={PEOPLE} chosen={{ start, end: new Date(start.getTime() + 30 * 60_000) }}
      suggestions={SUGGESTED} onPick={setStart} />
  );
}
