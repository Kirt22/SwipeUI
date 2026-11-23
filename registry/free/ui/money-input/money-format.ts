// swipeui:money-input@2.0.0
/** Locale/currency data used by exact integer minor-unit parsing and formatting. */
export type MoneyFormat = {
  formatter: Intl.NumberFormat;
  decimals: number;
  decimal: string;
  groups: readonly string[];
  minus: string;
  digits: readonly string[];
  currencies: readonly string[];
};
type NumberPart = { type: string; value: string };
const BIDI_AND_SPACE = /[\u200e\u200f\u061c\s]/g;

/**
 * `formatToParts` where the engine has it. Hermes on iOS doesn't, so there the parts are rebuilt
 * from `format()`: the locale's own digits are integers or fractions, anything between digit runs
 * is a group or decimal separator, and the text around them is a sign, a symbol or spacing.
 */
export function numberParts(
  formatter: Intl.NumberFormat,
  value: number,
  digits: readonly string[],
): NumberPart[] {
  if (typeof formatter.formatToParts === 'function') return formatter.formatToParts(value);
  const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 0;
  const chars = Array.from(formatter.format(value));
  const isDigit = (character: string) => digits.includes(character);
  const first = chars.findIndex(isDigit);
  if (first < 0) return [{ type: 'literal', value: chars.join('') }];
  let last = first;
  chars.forEach((character, index) => {
    if (isDigit(character)) last = index;
  });
  const parts: NumberPart[] = [];
  if (first > 0) parts.push({ type: 'literal', value: chars.slice(0, first).join('') });
  const runs: { digits: boolean; value: string }[] = [];
  for (const character of chars.slice(first, last + 1)) {
    const digit = isDigit(character);
    const run = runs[runs.length - 1];
    if (run && run.digits === digit) run.value += character;
    else runs.push({ digits: digit, value: character });
  }
  // With fraction digits, the last separator is the decimal and the last digit run the fraction.
  const decimalAt = fractionDigits > 0 && runs.length >= 3 ? runs.length - 2 : -1;
  runs.forEach((run, index) => {
    if (index === decimalAt) parts.push({ type: 'decimal', value: run.value });
    else if (run.digits)
      parts.push({
        type: decimalAt >= 0 && index > decimalAt ? 'fraction' : 'integer',
        value: run.value,
      });
    else parts.push({ type: 'group', value: run.value });
  });
  if (last < chars.length - 1)
    parts.push({ type: 'literal', value: chars.slice(last + 1).join('') });
  return parts;
}

/** Text around the digits, without spacing or direction marks: a sign or a currency symbol. */
function affixText(parts: readonly NumberPart[]) {
  return parts
    .filter((part) => part.type === 'literal')
    .map((part) => part.value.replace(BIDI_AND_SPACE, ''))
    .join('');
}

/** Prepare formatting without loading a currency or locale dependency. */
export function createMoneyFormat(currency: string, locale?: string): MoneyFormat {
  const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency });
  const digits = Array.from({ length: 10 }, (_, i) =>
    new Intl.NumberFormat(locale, { useGrouping: false }).format(i),
  );
  const parts = numberParts(
    new Intl.NumberFormat(locale, { minimumFractionDigits: 1 }),
    -12345.6,
    digits,
  );
  const zero = numberParts(formatter, 0, digits);
  const symbols = zero.filter((part) => part.type === 'currency').map((part) => part.value);
  const fallbackSymbol = symbols.length ? '' : affixText(zero);
  return {
    formatter,
    decimals: formatter.resolvedOptions().maximumFractionDigits ?? 2,
    decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.',
    groups: parts.filter((part) => part.type === 'group').map((part) => part.value),
    minus:
      parts.find((part) => part.type === 'minusSign')?.value ??
      (affixText(parts) || '-'),
    digits,
    currencies: [currency, ...symbols, ...(fallbackSymbol ? [fallbackSymbol] : [])],
  };
}

/** The currency's short symbol (`$`, `₹`, `¥`), or its code where the locale has none. */
export function currencySymbol(currency: string, locale?: string): string {
  let formatter: Intl.NumberFormat;
  try {
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
    });
  } catch {
    // Older engines lack `narrowSymbol`.
    formatter = new Intl.NumberFormat(locale, { style: 'currency', currency });
  }
  const digits = Array.from({ length: 10 }, (_, i) => String(i));
  const parts = numberParts(formatter, 0, digits);
  return parts.find((part) => part.type === 'currency')?.value ?? (affixText(parts) || currency);
}

/** A flag emoji for currencies named after a country (USD → US); the euro uses the EU flag. */
export function currencyFlag(currency: string): string | undefined {
  const region = currency.slice(0, 2).toUpperCase();
  if (!/^[A-Z]{2}$/.test(region) || currency.length !== 3 || currency.startsWith('X')) return undefined;
  return String.fromCodePoint(...Array.from(region, (letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}
/** Exact decimal draft. Zero- and three-decimal currencies use their own minor units. */
export function minorUnitsDraft(value: number, format: MoneyFormat): string {
  if (!Number.isSafeInteger(value))
    throw new RangeError('Money values must be safe integer minor units.');
  const amount = BigInt(Math.abs(value)),
    scale = 10n ** BigInt(format.decimals);
  const integer = String(amount / scale);
  const fraction = format.decimals
    ? format.decimal + String(amount % scale).padStart(format.decimals, '0')
    : '';
  return (
    (value < 0 ? format.minus : '') +
    (integer + fraction).replace(/\d/g, (digit) => format.digits[Number(digit)] ?? digit)
  );
}
/** Format safe integer minor units without converting the amount through floating-point division. */
export function formatMinorUnits(value: number, format: MoneyFormat): string {
  if (!Number.isSafeInteger(value))
    throw new RangeError('Money values must be safe integer minor units.');
  const amount = BigInt(Math.abs(value)),
    scale = 10n ** BigInt(format.decimals);
  const whole = amount / scale;
  // The whole-number part stays a safe integer; Intl never receives a fractional Number or BigInt.
  const signed = value < 0 ? (whole === 0n ? -0 : -Number(whole)) : Number(whole);
  const fraction = String(amount % scale)
    .padStart(format.decimals, '0')
    .replace(/\d/g, (digit) => format.digits[Number(digit)] ?? digit);
  return numberParts(format.formatter, signed, format.digits)
    .map((part) => (part.type === 'fraction' ? fraction : part.value))
    .join('');
}
/** Empty text returns null; incomplete, excessive-precision or unsafe text returns undefined. */
export function parseMinorUnits(raw: string, format: MoneyFormat): number | null | undefined {
  if (!raw.trim()) return null;
  let text = raw.normalize('NFKC').replace(/[\u200e\u200f\u061c]/g, '');
  format.digits.forEach((digit, index) => {
    text = text.replaceAll(digit, String(index));
  });
  for (const currency of format.currencies) text = text.replaceAll(currency.normalize('NFKC'), '');
  for (const group of format.groups) text = text.replaceAll(group.normalize('NFKC'), '');
  text = text.replaceAll(format.minus, '-').replaceAll(format.decimal, '.').replace(/\s/g, '');
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(text)) return undefined;
  const negative = text.startsWith('-');
  const [integer = '', fraction = ''] = text.replace('-', '').split('.');
  if (fraction.length > format.decimals) return undefined;
  const scale = 10n ** BigInt(format.decimals);
  const amount =
    (BigInt(integer || '0') * scale + BigInt(fraction.padEnd(format.decimals, '0') || '0')) *
    (negative ? -1n : 1n);
  if (amount > BigInt(Number.MAX_SAFE_INTEGER) || amount < BigInt(Number.MIN_SAFE_INTEGER))
    return undefined;
  return Number(amount);
}
