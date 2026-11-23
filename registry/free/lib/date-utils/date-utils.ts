// swipeui:date-utils@1.0.0
/** A possibly incomplete, inclusive range of local calendar days. */
export type DateRange = {
  /** First selected local day. */
  start?: Date;
  /** Last selected local day. */
  end?: Date;
};
/** Clone a valid date at the start of its local calendar day. */
export function startOfDay(date: Date): Date {
  if (!Number.isFinite(date.getTime())) throw new RangeError('A valid Date is required.');
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
/** A stable local day key; never truncate a UTC ISO string for a calendar day. */
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}
/** Calendar-day addition, independent of 23/25-hour daylight-saving days. */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}
/** Month addition clamps the day to the destination month's last day. */
export function addMonths(date: Date, months: number): Date {
  const first = new Date(date.getFullYear(), date.getMonth() + months, 1);
  return new Date(
    first.getFullYear(),
    first.getMonth(),
    Math.min(date.getDate(), new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()),
  );
}
/** Compare local year/month/day while allowing an empty selection. */
export function isSameDay(a: Date | null | undefined, b: Date | null | undefined): boolean {
  return Boolean(a && b && dayKey(a) === dayKey(b));
}
/** Inclusive local-day bounds and an optional application-owned disabled-day predicate. */
export function isDayAllowed(
  date: Date,
  min?: Date,
  max?: Date,
  disabled?: (date: Date) => boolean,
): boolean {
  const time = startOfDay(date).getTime();
  return (
    (min === undefined || time >= startOfDay(min).getTime()) &&
    (max === undefined || time <= startOfDay(max).getTime()) &&
    !disabled?.(date)
  );
}
/** Six complete weeks around a month, with a configurable first weekday (Sunday=0). */
export function monthGrid(month: Date, firstDay = 1): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const start = addDays(first, -((first.getDay() - firstDay + 7) % 7));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
