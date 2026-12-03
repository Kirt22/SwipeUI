// swipeui:screen-core@1.1.0
/**
 * Formatters and mock helpers shared by every SwipeUI kit (Settings, Messaging, Music and the rest).
 * Every built-in word comes from a `messages` object you can replace, and numbers and dates go
 * through `Intl` with your locale. Artwork lives in `screen-artwork.tsx`.
 */

/** Options shared by the formatters. */
export type ScreenFormatOptions = {
  /** BCP 47 locale passed to `Intl`. @default the device locale */
  locale?: string;
};

/** Suffixes for compact numbers: 1.2K, 3.4M, 5.6B. */
export type CompactNumberMessages = { thousand: string; million: string; billion: string };
export const COMPACT_NUMBER_MESSAGES: CompactNumberMessages = {
  thousand: 'K',
  million: 'M',
  billion: 'B',
};

/**
 * A short count for badges and stats: 950, 1.2K, 12K, 120K, 1.2M. It rounds down, so a count never
 * reads higher than it is (999,999 is 999.9K, not 1M).
 */
export function formatCompactNumber(
  value: number,
  options: ScreenFormatOptions & { messages?: Partial<CompactNumberMessages> } = {},
): string {
  const messages = { ...COMPACT_NUMBER_MESSAGES, ...options.messages };
  const sign = value < 0 ? '-' : '';
  const size = Math.abs(value);
  const units: [number, string][] = [
    [1e9, messages.billion],
    [1e6, messages.million],
    [1e3, messages.thousand],
  ];
  for (const [unit, suffix] of units) {
    if (size >= unit) {
      const scaled = size / unit;
      const digits = scaled < 100 ? 1 : 0;
      const factor = 10 ** digits;
      const truncated = Math.floor(scaled * factor) / factor;
      const text = new Intl.NumberFormat(options.locale, { maximumFractionDigits: digits }).format(
        truncated,
      );
      return `${sign}${text}${suffix}`;
    }
  }
  return `${sign}${new Intl.NumberFormat(options.locale, { maximumFractionDigits: 0 }).format(Math.floor(size))}`;
}

/** A media position or length: 0:05, 3:05, 1:02:03. */
export function formatDuration(
  totalSeconds: number,
  options: { forceHours?: boolean } = {},
): string {
  const sign = totalSeconds < 0 ? '-' : '';
  const whole = Math.floor(Math.abs(totalSeconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;
  const pad = (part: number) => String(part).padStart(2, '0');
  return hours > 0 || options.forceHours
    ? `${sign}${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${sign}${minutes}:${pad(seconds)}`;
}

/** Words for relative times. Replace them to translate or lengthen ("5 minutes ago"). */
export type RelativeTimeMessages = {
  now: string;
  minutes: (count: number) => string;
  hours: (count: number) => string;
  yesterday: string;
  days: (count: number) => string;
};
export const RELATIVE_TIME_MESSAGES: RelativeTimeMessages = {
  now: 'Now',
  minutes: (count) => `${count}m`,
  hours: (count) => `${count}h`,
  yesterday: 'Yesterday',
  days: (count) => `${count}d`,
};

const DAY = 86_400_000;

function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/**
 * How long ago something happened, for lists and timestamps: Now, 5m, 3h, Yesterday, 4d, then a
 * short date (12 Nov, or 12 Nov 2025 in another year). Future times show the short date.
 */
export function formatRelativeTime(
  date: Date | number,
  options: ScreenFormatOptions & {
    /** The moment to compare with. @default Date.now() */
    now?: Date | number;
    messages?: Partial<RelativeTimeMessages>;
  } = {},
): string {
  const messages = { ...RELATIVE_TIME_MESSAGES, ...options.messages };
  const then = typeof date === 'number' ? date : date.getTime();
  const now =
    options.now === undefined
      ? Date.now()
      : typeof options.now === 'number'
        ? options.now
        : options.now.getTime();
  const elapsed = now - then;
  if (elapsed >= 0 && elapsed < 60_000) return messages.now;
  if (elapsed >= 0 && elapsed < 3_600_000) return messages.minutes(Math.floor(elapsed / 60_000));
  if (elapsed >= 0 && elapsed < DAY) return messages.hours(Math.floor(elapsed / 3_600_000));
  const days = Math.round((startOfDay(now) - startOfDay(then)) / DAY);
  if (elapsed >= 0 && days === 1) return messages.yesterday;
  if (elapsed >= 0 && days > 1 && days < 7) return messages.days(days);
  const sameYear = new Date(then).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(options.locale, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(then);
}

/** A clock time in the locale's style: 9:41 AM or 09:41. */
export function formatClockTime(date: Date | number, options: ScreenFormatOptions = {}): string {
  return new Intl.DateTimeFormat(options.locale, { hour: 'numeric', minute: '2-digit' }).format(
    date,
  );
}

/** Money in the locale's style, from an ISO 4217 code: $4.99, 4,99 €. */
export function formatCurrency(
  amount: number,
  currency: string,
  options: ScreenFormatOptions & {
    /** @default the currency's own minor units */
    maximumFractionDigits?: number;
  } = {},
): string {
  return new Intl.NumberFormat(options.locale, {
    style: 'currency',
    currency,
    ...(options.maximumFractionDigits === undefined
      ? {}
      : {
          minimumFractionDigits: Math.min(2, options.maximumFractionDigits),
          maximumFractionDigits: options.maximumFractionDigits,
        }),
  }).format(amount);
}

/** A ratio as a percentage: 0.042 is 4.2%. `signed` adds a plus sign to gains (+4.2%). */
export function formatPercent(
  ratio: number,
  options: ScreenFormatOptions & {
    /** @default false */
    signed?: boolean;
    /** @default 1 */
    fractionDigits?: number;
  } = {},
): string {
  const digits = options.fractionDigits ?? 1;
  const text = new Intl.NumberFormat(options.locale, {
    style: 'percent',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(ratio);
  return options.signed && ratio > 0 ? `+${text}` : text;
}

/** A stable 32-bit hash of a string (FNV-1a), for seeding. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * A repeatable random number generator (mulberry32) for mock adapters and artwork: the same seed
 * always gives the same sequence, so demos, tests and screenshots stay stable.
 */
export function createSeededRandom(seed: number | string): () => number {
  let state = (typeof seed === 'string' ? hashString(seed) : seed) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** One item from a list, chosen by a seeded generator. */
export function seededPick<T>(random: () => number, items: readonly T[]): T {
  if (items.length === 0) throw new RangeError('seededPick needs at least one item.');
  return items[Math.floor(random() * items.length) % items.length] as T;
}

/** The error a cancelled mock call rejects with; check `error.name === 'AbortError'`. */
export function abortError(): Error {
  const error = new Error('The operation was aborted.');
  error.name = 'AbortError';
  return error;
}

/** True when an error came from an aborted signal. */
export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

/**
 * Resolves after `ms`, like network latency in a mock adapter. Rejects with an `AbortError` as soon
 * as `signal` aborts, and clears its timer.
 */
export function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      reject(abortError());
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** Sequential IDs for items a mock adapter creates: `msg-1`, `msg-2`. */
export function createIdFactory(prefix: string): () => string {
  let next = 0;
  return () => {
    next += 1;
    return `${prefix}-${next}`;
  };
}
