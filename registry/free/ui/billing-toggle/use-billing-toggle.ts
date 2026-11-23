// swipeui:billing-toggle@2.2.0
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { I18nManager } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';

/** Formats an amount in minor units (cents) for display. */
export type FormatPrice = (minor: number, currency: string, locale?: string) => string;

/** Currencies with no minor unit, for engines that can't report one. */
const NO_MINOR = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'UGX', 'XAF', 'XOF']);

/** How many minor-unit digits a currency has: from `Intl` where it can say, else 0 or 2. */
export function minorDigits(currency: string, locale?: string): number {
  try {
    const digits = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
    }).resolvedOptions().maximumFractionDigits;
    if (typeof digits === 'number' && digits >= 0 && digits <= 4) return digits;
  } catch {
    // Unknown currency or no Intl currency support: fall through.
  }
  return NO_MINOR.has(currency.toUpperCase()) ? 0 : 2;
}

/**
 * The default price format: `Intl.NumberFormat(...).format()` only (never `formatToParts`, which
 * Hermes lacks), whole amounts without decimals ("$90", "$89.99"), and a plain "USD 89.99" when the
 * engine can't format the currency.
 */
export const formatPrice: FormatPrice = (minor, currency, locale) => {
  const digits = minorDigits(currency, locale);
  const amount = minor / 10 ** digits;
  const whole = Number.isInteger(amount);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: whole ? 0 : digits,
      maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    return `${currency.toUpperCase()} ${whole ? String(amount) : amount.toFixed(digits)}`;
  }
};

/** What a plan saves against a reference plan, compared per month. */
export type PlanSavings = {
  /** Whole percent saved. */
  percent: number;
  /** Minor units saved over this plan's own term. */
  amount: number;
};

/**
 * Savings against the shortest plan, compared per month: a yearly plan at 9000 against a monthly
 * plan at 900 saves 17% and 1800 a year. Returns undefined when it saves nothing or a term is
 * missing.
 */
export function planSavings(
  plan: { price?: number; months?: number },
  reference: { price?: number; months?: number } | undefined,
): PlanSavings | undefined {
  if (!reference || plan === reference) return undefined;
  const { price, months } = plan;
  if (price === undefined || !months || reference.price === undefined || !reference.months)
    return undefined;
  const full = (reference.price / reference.months) * months;
  const amount = Math.round(full - price);
  if (amount <= 0 || full <= 0) return undefined;
  return { percent: Math.round((amount / full) * 100), amount };
}

/** The shortest-term priced plan, the reference for savings. */
export function shortestPlan<T extends { price?: number; months?: number }>(
  plans: readonly T[],
): T | undefined {
  return plans
    .filter((plan) => plan.price !== undefined && (plan.months ?? 0) > 0)
    .sort((a, b) => (a.months ?? 0) - (b.months ?? 0))[0];
}

/** A swipe's step: past 40pt or a quick flick; toward the start edge is the next plan (like paging). */
export function swipeStep(translationX: number, velocityX: number, rtl: boolean): 1 | -1 | 0 {
  'worklet';
  const far = Math.abs(translationX) > 40 || Math.abs(velocityX) > 500;
  if (!far) return 0;
  const towardStart = rtl ? translationX > 0 : translationX < 0;
  return towardStart ? 1 : -1;
}

/** ★ A horizontal swipe over the plan cards steps to the next or previous plan; vertical scrolls win. */
export function useSwipeToSwitch({
  enabled,
  onStep,
  testID,
}: {
  enabled: boolean;
  onStep: (direction: 1 | -1) => void;
  testID?: string;
}) {
  const latest = useRef(onStep);
  useEffect(() => {
    latest.current = onStep;
  }, [onStep]);
  const step = useCallback((direction: 1 | -1) => latest.current(direction), []);
  const rtl = I18nManager.isRTL;
  /* eslint-disable react-hooks/refs -- the gesture only registers `step`; it reads the latest callback when a swipe ends, never during render (Dropdown's swipe-to-cycle pattern). */
  return useMemo(
    () =>
      Gesture.Pan()
        .enabled(enabled)
        .activeOffsetX([-12, 12])
        .failOffsetY([-10, 10])
        .withTestId(testID ? `${testID}-swipe` : 'billing-swipe')
        .onEnd((event, success) => {
          if (!success) return;
          const direction = swipeStep(event.translationX, event.velocityX, rtl);
          if (direction !== 0) scheduleOnRN(step, direction);
        }),
    [enabled, rtl, step, testID],
  );
  /* eslint-enable react-hooks/refs */
}
