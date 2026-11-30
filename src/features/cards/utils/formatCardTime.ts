const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

const twoDigits = (value: number) => String(value).padStart(2, '0')

const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

function dayBefore(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1)
}

/**
 * Formats a created or updated time in the runtime's local time zone, 24-hour: "Oct 12, 2026, 14:03".
 * The date part becomes "today" or "yesterday" when the local calendar date matches; every other
 * day, future days included, uses the full date.
 */
export function formatCardTime(time: Date, now: Date): string {
  const clock = `${twoDigits(time.getHours())}:${twoDigits(time.getMinutes())}`
  if (isSameDay(time, now)) return `today, ${clock}`
  if (isSameDay(time, dayBefore(now))) return `yesterday, ${clock}`
  const date = `${MONTHS[time.getMonth()]} ${time.getDate()}, ${time.getFullYear()}`
  return `${date}, ${clock}`
}
