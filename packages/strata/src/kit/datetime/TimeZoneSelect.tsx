/**
 * `TimeZoneSelect`: an IANA time zone picked by city, id or offset. The kit's
 * `SearchSelect` (the APG combobox) over the runtime's zones
 * (`Intl.supportedValuesOf('timeZone')`, a built-in list where the runtime has
 * none), each labelled "Madrid (GMT+1)" with the id under it, the viewer's
 * zone and UTC first. Offsets are today's and the control says so.
 *
 * Needs no React Aria: it is in the date entry because it is half of every
 * schedule form (`TimeInput` + `TimeZoneSelect`).
 */
import { useId, useMemo, useState } from 'react';
import { SearchSelect, type PickerOption } from '../SearchSelect';
import { useFieldIds } from '../Field';
import { canonicalZoneId, isKnownZone, viewerZone } from './iso';

/** Zones for a runtime without `Intl.supportedValuesOf`: one per common offset and the busiest cities. */
const FALLBACK_ZONES = [
  'Pacific/Pago_Pago', 'Pacific/Honolulu', 'America/Anchorage', 'America/Los_Angeles', 'America/Denver', 'America/Phoenix',
  'America/Chicago', 'America/Mexico_City', 'America/New_York', 'America/Toronto', 'America/Bogota', 'America/Halifax',
  'America/Sao_Paulo', 'America/Argentina/Buenos_Aires', 'America/St_Johns', 'Atlantic/Azores', 'Europe/London', 'Europe/Dublin',
  'Europe/Lisbon', 'Africa/Lagos', 'Europe/Madrid', 'Europe/Paris', 'Europe/Berlin', 'Europe/Rome', 'Europe/Amsterdam',
  'Europe/Stockholm', 'Europe/Warsaw', 'Africa/Johannesburg', 'Africa/Cairo', 'Europe/Athens', 'Europe/Kyiv', 'Europe/Istanbul',
  'Europe/Moscow', 'Asia/Riyadh', 'Africa/Nairobi', 'Asia/Tehran', 'Asia/Dubai', 'Asia/Kabul', 'Asia/Karachi', 'Asia/Kolkata',
  'Asia/Kathmandu', 'Asia/Dhaka', 'Asia/Yangon', 'Asia/Bangkok', 'Asia/Jakarta', 'Asia/Ho_Chi_Minh', 'Asia/Shanghai',
  'Asia/Hong_Kong', 'Asia/Singapore', 'Asia/Taipei', 'Australia/Perth', 'Asia/Seoul', 'Asia/Tokyo', 'Australia/Darwin',
  'Australia/Adelaide', 'Australia/Brisbane', 'Australia/Sydney', 'Australia/Lord_Howe', 'Pacific/Noumea', 'Pacific/Auckland',
  'Pacific/Chatham', 'Pacific/Tongatapu', 'Pacific/Kiritimati',
];

/** Every zone the runtime knows, current ids only, UTC included. */
export function allTimeZones(): string[] {
  let raw: string[] = FALLBACK_ZONES;
  try {
    const fn = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf;
    if (fn) raw = fn('timeZone');
  } catch { /* the built-in list */ }
  return [...new Set(['UTC', ...raw.map(canonicalZoneId)])].filter(isKnownZone);
}

/** The zone's offset at `at` as "GMT+1", "GMT+5:30", or "GMT" for none. */
export function zoneOffset(zone: string, at: Date = new Date()): string {
  try {
    const part = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' }).formatToParts(at).find((p) => p.type === 'timeZoneName');
    if (part) return part.value;
  } catch { /* computed below */ }
  // Runtimes without `shortOffset`: from the wall-clock difference.
  const wall = new Date(at.toLocaleString('en-US', { timeZone: zone }));
  const local = new Date(at.toLocaleString('en-US', { timeZone: 'UTC' }));
  const mins = Math.round((wall.getTime() - local.getTime()) / 60000);
  if (!mins) return 'GMT';
  const h = Math.floor(Math.abs(mins) / 60);
  const m = Math.abs(mins) % 60;
  return `GMT${mins < 0 ? '-' : '+'}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
}

/** Minutes east of UTC, from a "GMT+5:30" label. */
function offsetMinutes(label: string): number {
  const m = /GMT([+-])(\d+)(?::(\d+))?/.exec(label);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) : 0;
}

/** The city a zone is named for: "America/Argentina/Buenos_Aires" → "Buenos Aires"; UTC stays UTC. */
export function zoneCity(zone: string): string {
  return zone === 'UTC' ? 'UTC' : zone.split('/').pop()!.replace(/_/g, ' ');
}

/** Whether a zone matches the search: its city, its id, or its offset ("+1", "GMT+1", "UTC+1", "-5:30"). */
export function zoneMatches(zone: string, offset: string, q: string): boolean {
  const needle = q.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!needle) return true;
  if (zoneCity(zone).toLowerCase().includes(needle) || zone.toLowerCase().replace(/_/g, ' ').includes(needle) || zone.toLowerCase().includes(needle)) return true;
  const asked = /^(?:gmt|utc)?\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?$/.exec(needle);
  if (asked) return offsetMinutes(offset) === (asked[1] === '-' ? -1 : 1) * (Number(asked[2]) * 60 + Number(asked[3] ?? 0));
  if (needle === 'gmt' || needle === 'utc') return offset === 'GMT';
  return false;
}

export interface TimeZoneSelectProps {
  /** The zone as an IANA id (`'Europe/Madrid'`), `''` for none. A legacy alias (`'Asia/Calcutta'`) is shown as its current id; an unknown id is shown as typed and marked invalid. */
  value: string;
  /** Called with the picked zone's current IANA id, or `''` when cleared. */
  onChange: (zone: string) => void;
  /** The control's name, when no `Field` label names it. */
  'aria-label'?: string;
  /** Stops the list from opening. */
  disabled?: boolean;
  /** The closed control's text while nothing is chosen. Defaults to "Choose a time zone". */
  placeholder?: string;
}

/** An IANA time zone picked by city or offset. */
export function TimeZoneSelect({ value, onChange, disabled, placeholder = 'Choose a time zone', ...aria }: TimeZoneSelectProps) {
  const field = useFieldIds();
  const [query, setQuery] = useState('');
  const noteId = useId();
  const msgId = useId();
  const zones = useMemo(() => {
    const at = new Date();
    const mine = viewerZone();
    const list = allTimeZones().map((z) => ({ z, off: zoneOffset(z, at) }));
    const pinned = [mine, 'UTC'].filter((z, i, a) => a.indexOf(z) === i);
    const rest = list.filter((x) => !pinned.includes(x.z))
      .sort((a, b) => offsetMinutes(a.off) - offsetMinutes(b.off) || zoneCity(a.z).localeCompare(zoneCity(b.z)));
    return [...pinned.map((z) => list.find((x) => x.z === z) ?? { z, off: zoneOffset(z, at) }), ...rest];
  }, []);
  const mine = zones[0]?.z;
  const options: PickerOption[] = useMemo(() => zones
    .filter((x) => zoneMatches(x.z, x.off, query))
    .map((x) => ({
      value: x.z, label: `${zoneCity(x.z)} (${x.off})${x.z === mine && x.z !== 'UTC' ? ', your zone' : ''}`, sublabel: x.z,
      // Closed, the control says only "Madrid (GMT+1)": the id and "your zone" are the list's, and cut the city off in a form row.
      chosenLabel: `${zoneCity(x.z)} (${x.off})`,
    })), [zones, query, mine]);
  const canonical = value ? canonicalZoneId(value) : '';
  const unknown = !!value && !isKnownZone(canonical);
  const describedBy = [field?.describedBy, noteId, unknown && !(field as { invalid?: boolean } | null)?.invalid ? msgId : undefined].filter(Boolean).join(' ');
  return (
    <div className="s-date-tz" data-invalid={unknown || undefined}>
      <SearchSelect
        value={canonical}
        onChange={onChange}
        options={options}
        onSearch={setQuery}
        placeholder={placeholder}
        searchPlaceholder="City, zone or offset"
        emptyText="No zone matches."
        disabled={disabled}
        ariaLabel={field ? undefined : aria['aria-label']}
        describedBy={describedBy}
      />
      <span id={noteId} hidden>Offsets are today&apos;s.</span>
      {unknown && <p id={msgId} className="s-date-msg" role="alert">{`${value} is not a time zone this browser knows; pick one from the list`}</p>}
    </div>
  );
}
