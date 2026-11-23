// swipeui:date-range-picker@2.0.1
import { addDays, isDayAllowed, isSameDay, startOfDay } from '@/components/swipeui/lib/date-utils';
import type { DateRange } from '@/components/swipeui/lib/date-utils';
import { daysInclusive } from '@/components/swipeui/ui/calendar';

/** How a range's length is counted: calendar days (both ends) or nights (days − 1, for stays). */
export type RangeLengthUnit = 'days' | 'nights';

/** A named shortcut that fills the range in one tap. */
export type DateRangePreset = {
  /** The chip or row text, such as "This week". */
  label: string;
  /** An inclusive range of local days. */
  value: { start: Date; end: Date };
};

/** The built-in shortcut names, for translation. */
export type DateRangePresetMessages = {
  today: string;
  last7: string;
  last30: string;
  thisMonth: string;
  yearToDate: string;
};

/** Rejects ranges crossing unavailable days, including both endpoints. */
export function isDateRangeAllowed(
  range: DateRange,
  min?: Date,
  max?: Date,
  disabled?: (day: Date) => boolean,
): boolean {
  if (!range.start || !range.end) return false;
  let day = startOfDay(range.start);
  const end = startOfDay(range.end);
  if (day > end || !isDayAllowed(day, min, max) || !isDayAllowed(end, min, max)) return false;
  if (!disabled) return true;
  while (day <= end) {
    if (disabled(day)) return false;
    day = addDays(day, 1);
  }
  return true;
}

/** A complete range's length in the unit: inclusive days, or nights (one fewer). */
export function rangeLength(range: DateRange, unit: RangeLengthUnit): number | null {
  if (!range.start || !range.end) return null;
  const days = daysInclusive(range.start, range.end);
  return unit === 'nights' ? days - 1 : days;
}

/** The longest range, in inclusive days, that `maxLength` in a unit allows. */
export function maxDays(maxLength: number | undefined, unit: RangeLengthUnit): number | undefined {
  if (maxLength === undefined || maxLength < 0) return undefined;
  return unit === 'nights' ? maxLength + 1 : maxLength;
}

/** Whether a complete range meets the length limits; `short` or `long` says which it breaks. */
export function checkLength(
  range: DateRange,
  unit: RangeLengthUnit,
  min: number,
  max: number | undefined,
): 'ok' | 'short' | 'long' | 'incomplete' {
  const length = rangeLength(range, unit);
  if (length === null) return 'incomplete';
  if (length < min) return 'short';
  if (max !== undefined && length > max) return 'long';
  return 'ok';
}

/** The five standard shortcuts, counted back from `today` on calendar fields. */
export function standardPresets(today: Date, names: DateRangePresetMessages): DateRangePreset[] {
  const day = startOfDay(today);
  return [
    { label: names.today, value: { start: day, end: day } },
    { label: names.last7, value: { start: addDays(day, -6), end: day } },
    { label: names.last30, value: { start: addDays(day, -29), end: day } },
    {
      label: names.thisMonth,
      value: {
        start: new Date(day.getFullYear(), day.getMonth(), 1),
        end: new Date(day.getFullYear(), day.getMonth() + 1, 0),
      },
    },
    { label: names.yearToDate, value: { start: new Date(day.getFullYear(), 0, 1), end: day } },
  ];
}

/** Whether two ranges cover the same days. */
export function sameRange(a: DateRange, b: DateRange): boolean {
  return (
    isSameDay(a.start ?? null, b.start ?? null) &&
    isSameDay(a.end ?? null, b.end ?? null) &&
    Boolean(a.start) === Boolean(b.start) &&
    Boolean(a.end) === Boolean(b.end)
  );
}

type Short = (date: Date) => string;

/**
 * A compact range for the field: "12 – 18 Nov" (or "Nov 12 – 18") inside one month, "28 Nov – 3 Dec"
 * across months, and years on both ends when the range leaves `thisYear`. It works from whole
 * `format()` strings (never `formatToParts`, which Hermes lacks), so the app and the web agree.
 */
export function formatRangeText(
  range: { start: Date; end: Date },
  formats: { short: Short; shortYear: Short; month: Short },
  thisYear: number,
): string {
  const { start, end } = range;
  if (start.getFullYear() !== end.getFullYear() || start.getFullYear() !== thisYear)
    return `${formats.shortYear(start)} – ${formats.shortYear(end)}`;
  const from = formats.short(start);
  const to = formats.short(end);
  if (isSameDay(start, end)) return from;
  if (start.getMonth() === end.getMonth()) {
    const month = formats.month(start);
    if (month && from.endsWith(` ${month}`) && to.endsWith(` ${month}`))
      return `${from.slice(0, -month.length - 1)} – ${to}`;
    if (month && from.startsWith(`${month} `) && to.startsWith(`${month} `))
      return `${from} – ${to.slice(month.length + 1)}`;
  }
  return `${from} – ${to}`;
}

/**
 * A day as a whole number on calendar fields (DST-safe), or -1 for none, so `useDirection` can roll
 * the field's text up for a later range and down for an earlier one.
 */
export function dayNumber(date: Date | undefined): number {
  if (!date) return -1;
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}
