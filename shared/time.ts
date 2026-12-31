/** Conversions between UTC instants (what Teable stores) and wall-clock time in the app timezone. */

const WALL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function wallParts(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { year: get('year').padStart(4, '0'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute') };
}

/** `2026-05-04T10:30` (a datetime-local value) in `timeZone` -> UTC ISO string, or null if it is not a real time. */
export function wallTimeToIso(value: string, timeZone: string): string | null {
  const match = WALL.exec(value);
  if (!match) return null;
  const [y, mo, d, h, mi] = match.slice(1).map(Number) as [number, number, number, number, number];
  const target = Date.UTC(y, mo - 1, d, h, mi);
  if (Number.isNaN(target)) return null;
  // Two passes settle the offset even when the first guess falls across a DST change.
  let instant = target;
  for (let i = 0; i < 2; i++) {
    instant += target - Date.parse(`${isoToWallTime(new Date(instant).toISOString(), timeZone)}:00Z`);
  }
  const iso = new Date(instant).toISOString();
  return isoToWallTime(iso, timeZone) === value ? iso : null;
}

/** UTC ISO string -> `2026-05-04T10:30` in `timeZone`. */
export function isoToWallTime(iso: string, timeZone: string): string {
  const p = wallParts(new Date(iso), timeZone);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export const isoToDay = (iso: string, timeZone: string) => isoToWallTime(iso, timeZone).slice(0, 10);

export const zoneLabel = (timeZone: string) => (timeZone === 'Asia/Kolkata' ? 'IST' : timeZone);

export function formatDateTime(iso: string | null, timeZone: string): string {
  if (!iso || Number.isNaN(Date.parse(iso))) return 'Not set';
  const text = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(iso));
  return `${text} ${zoneLabel(timeZone)}`;
}
