// swipeui:calendar@2.2.0
import { addDays, startOfDay } from '@/components/swipeui/lib/date-utils';

/** Every built-in string, for translation. Month and weekday names are fallbacks for Hermes builds without `Intl` names. */
export type CalendarMessages = {
  /** The previous-month button. */
  previousMonth: string;
  /** The next-month button. */
  nextMonth: string;
  /** The Today button. */
  today: string;
  /** Spoken after today's date. */
  todaySuffix: string;
  /** Spoken after a day that can't be chosen. */
  unavailable: string;
  /** Spoken after a day outside the visible month. */
  outsideMonth: string;
  /** Spoken on a range's first day. */
  rangeStart: string;
  /** Spoken on a range's last day. */
  rangeEnd: string;
  /** Spoken on days inside a range. */
  inRange: string;
  /** Collapse the month to its week. */
  showWeek: string;
  /** Expand the week to its month. */
  showMonth: string;
  /** The caption with nothing chosen. */
  noDate: string;
  /** The caption and announcement for a chosen day. @default the full local date */
  date?: (date: Date, full: string) => string;
  /** The caption and announcement for a range. */
  range: (from: string, to: string, days: number) => string;
  /** Announced when a range's first day is chosen. */
  rangeStarted: (from: string) => string;
  /** English month names, used when `Intl` can't name months. */
  months: readonly string[];
  /** English weekday names from Sunday, used when `Intl` can't name weekdays. */
  weekdays: readonly string[];
};

export const CALENDAR_MESSAGES: CalendarMessages = {
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  today: 'Today',
  todaySuffix: 'today',
  unavailable: 'unavailable',
  outsideMonth: 'outside this month',
  rangeStart: 'Range start',
  rangeEnd: 'Range end',
  inRange: 'In selected range',
  showWeek: 'Show week',
  showMonth: 'Show month',
  noDate: 'No date chosen',
  range: (from, to, days) => `From ${from} to ${to}, ${days} ${days === 1 ? 'day' : 'days'}`,
  rangeStarted: (from) => `From ${from}. Choose the last day`,
  months: [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ],
  weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

type Format = (date: Date) => string;

/**
 * An `Intl` formatter that falls back when Hermes lacks the locale data or the option: the
 * formatter throws, or it returns digits where a name was asked for (input pitfall 16).
 */
function guarded(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
  fallback: Format,
  needsLetters: boolean,
): Format {
  let format: Format | undefined;
  try {
    const intl = new Intl.DateTimeFormat(locale, options);
    format = (date) => intl.format(date);
    const sample = format(new Date(2026, 0, 4));
    if (needsLetters && !/\p{L}/u.test(sample)) format = undefined;
  } catch {
    format = undefined;
  }
  return (date) => {
    try {
      return format ? format(date) : fallback(date);
    } catch {
      return fallback(date);
    }
  };
}

/** Month titles, weekday headers and spoken dates for a locale, each with an English fallback. */
export function calendarFormats(locale: string | undefined, messages: CalendarMessages) {
  const month = (date: Date) => messages.months[date.getMonth()] ?? '';
  const weekday = (date: Date) => messages.weekdays[date.getDay()] ?? '';
  return {
    /** "November 2026". */
    title: guarded(
      locale,
      { month: 'long', year: 'numeric' },
      (date) => `${month(date)} ${date.getFullYear()}`,
      true,
    ),
    /** "M" for Monday. */
    weekdayNarrow: guarded(
      locale,
      { weekday: 'narrow' },
      (date) => weekday(date).slice(0, 1),
      true,
    ),
    /** "Sunday, November 8, 2026" (locale order). */
    full: guarded(
      locale,
      { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
      (date) => `${weekday(date)}, ${date.getDate()} ${month(date)} ${date.getFullYear()}`,
      true,
    ),
    /** "Nov 14, 2026" (locale order), for the end of a range caption. */
    shortYear: guarded(
      locale,
      { day: 'numeric', month: 'short', year: 'numeric' },
      (date) => `${date.getDate()} ${month(date).slice(0, 3)} ${date.getFullYear()}`,
      true,
    ),
    /** "8 Nov" (locale order), for range captions. */
    short: guarded(
      locale,
      { day: 'numeric', month: 'short' },
      (date) => `${date.getDate()} ${month(date).slice(0, 3)}`,
      true,
    ),
  };
}

/**
 * The locale's first day of the week (Sunday = 0), from `Intl.Locale` week info where the
 * engine has it; otherwise Monday. Never assumes Sunday.
 */
export function localeWeekStart(locale: string | undefined): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  try {
    const Locale = (Intl as unknown as { Locale?: new (tag: string) => unknown }).Locale;
    if (!Locale) return 1;
    const tag = locale ?? new Intl.DateTimeFormat().resolvedOptions().locale;
    const info = new Locale(tag) as {
      getWeekInfo?: () => { firstDay?: number };
      weekInfo?: { firstDay?: number };
    };
    const first = info.getWeekInfo?.().firstDay ?? info.weekInfo?.firstDay;
    // weekInfo counts Monday = 1 … Sunday = 7.
    if (typeof first === 'number' && first >= 1 && first <= 7) return (first % 7) as 0 | 1;
  } catch {
    // Missing on Hermes and older engines: fall through to Monday.
  }
  return 1;
}

/** Whole days from `a` to `b`, counted on calendar fields (DST-safe), inclusive of both. */
export function daysInclusive(a: Date, b: Date): number {
  const from = startOfDay(a);
  const to = startOfDay(b);
  const utc = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round(Math.abs(utc(to) - utc(from)) / 86_400_000) + 1;
}

/** The month index (year × 12 + month) a date falls in. */
export function monthIndex(date: Date): number {
  return date.getFullYear() * 12 + date.getMonth();
}

/** The first day of the month at a month index. */
export function monthAt(index: number): Date {
  return new Date(Math.floor(index / 12), ((index % 12) + 12) % 12, 1);
}

/** The next local midnight after `now`, for refreshing "today". */
export function nextMidnight(now: Date): Date {
  return addDays(startOfDay(now), 1);
}
