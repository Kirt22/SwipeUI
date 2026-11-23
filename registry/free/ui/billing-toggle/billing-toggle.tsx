// swipeui:billing-toggle@2.2.0
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, I18nManager, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
} from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { Button } from '@/components/swipeui/ui/button';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useAsyncAction } from '@/components/swipeui/hooks/use-async-action';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import {
  keyOf,
  useItemFrames,
  useSelectionHaptics,
  useSelectionHighlight,
  useSelectionHighlightStyle,
} from '@/components/swipeui/lib/selection-core';
import type { SelectionHaptics, SelectionKeyEvent } from '@/components/swipeui/lib/selection-core';
import {
  formatPrice as defaultFormatPrice,
  planSavings,
  shortestPlan,
  useSwipeToSwitch,
} from '@/components/swipeui/ui/use-billing-toggle';
import type { FormatPrice, PlanSavings } from '@/components/swipeui/ui/use-billing-toggle';

export {
  formatPrice,
  minorDigits,
  planSavings,
  shortestPlan,
  swipeStep,
} from '@/components/swipeui/ui/use-billing-toggle';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
export type { FormatPrice, PlanSavings } from '@/components/swipeui/ui/use-billing-toggle';

/** One plan card. */
export type BillingPlan = {
  /** Stable identifier, such as `yearly`. */
  value: string;
  /** The period's name on the card and in the button: "Yearly". */
  period: string;
  /** The price in minor units (cents). Leave it out and pass `priceText` for a store-formatted price. */
  price?: number;
  /** A ready-made price string (from your store); wins over `price`. */
  priceText?: string;
  /** What the price covers: "per year". */
  per?: string;
  /** The plan's length in months (1, 12), for the per-month note and savings. */
  months?: number;
  /** An old price in minor units, struck through beside the price. */
  compareAt?: number;
  /** One short line pinned to the bottom: "Cancel anytime". */
  line?: string;
  /** A tag on the card: "Best value". */
  badge?: string;
  /** Savings to show; `false` hides them. @default computed against the shortest plan from `months` */
  savings?: PlanSavings | false;
  /** The button's label for this plan. @default messages.cta(plan) */
  cta?: string;
  /** Can't be chosen. */
  disabled?: boolean;
};

/** Every built-in string, for translation. */
export type BillingToggleMessages = {
  /** The group's spoken name. */
  label: string;
  /** The button's label for a plan. */
  cta: (plan: BillingPlan) => string;
  /** The per-month note: "$7.50 / month". */
  perMonth: (price: string) => string;
  /** Savings before a plan is chosen. */
  save: (percent: number) => string;
  /** Savings once it's chosen. */
  saved: (amount: string) => string;
  /** The struck old price, spoken. */
  was: (price: string) => string;
  /** The links under the button. */
  restore: string;
  terms: string;
  privacy: string;
  /** Announced when the plan changes. */
  chosen: (plan: BillingPlan) => string;
  /** 1.x names for the two periods. */
  monthly: string;
  yearly: string;
};

export const BILLING_TOGGLE_MESSAGES: BillingToggleMessages = {
  label: 'Plans',
  cta: (plan) => `Continue with ${plan.period}`,
  perMonth: (price) => `${price} / month`,
  save: (percent) => `Save ${percent}%`,
  saved: (amount) => `You save ${amount}`,
  was: (price) => `was ${price}`,
  restore: 'Restore purchases',
  terms: 'Terms',
  privacy: 'Privacy',
  chosen: (plan) => `${plan.period} chosen`,
  monthly: 'Monthly',
  yearly: 'Yearly',
};

export type BillingToggleProps = {
  /** The plans, side by side. */
  plans?: readonly BillingPlan[];
  /** The chosen plan (controlled). */
  value?: string;
  /** The plan chosen at first (uncontrolled). @default the second plan, else the first */
  defaultValue?: string;
  /** Reports the chosen plan's value. */
  onValueChange?: (value: string) => void;
  /** Currency for `price` and `compareAt` (ISO 4217). @default 'USD' */
  currency?: string;
  /** Locale for prices. @default the device's */
  locale?: string;
  /** Your own price format, given minor units. @default `Intl.NumberFormat(...).format()` (Hermes-safe) */
  formatPrice?: FormatPrice;
  /** The full-width button under the cards; its label follows the chosen plan. @default true */
  showCta?: boolean;
  /** The button's action, given the chosen plan. A promise shows a spinner until it settles. */
  onContinue?: (plan: BillingPlan) => unknown;
  /** "Restore purchases" under the button, shown when given. */
  onRestore?: () => void;
  /** "Terms" under the button, shown when given. */
  onTerms?: () => void;
  /** "Privacy" under the button, shown when given. */
  onPrivacy?: () => void;
  /** ★ Swipe across the cards to switch plans, with a tick. @default true */
  swipeToSwitch?: boolean;
  /** Card and button size. @default 'md' */
  size?: 'md' | 'lg';
  /** Minimum plan height in points; content can grow for larger text. @default 144 with notes, 88 for simple prices */
  cardMinHeight?: number;
  /** 1.x: the monthly price, already formatted. */
  monthlyPrice?: string;
  /** 1.x: the yearly price, already formatted. */
  yearlyPrice?: string;
  /** 1.x: a savings line on the yearly card. */
  savingsLabel?: string;
  /** No switching or continuing. @default false */
  disabled?: boolean;
  /** Haptics: a switch, or per part (`select` for a plan, `detent` for a swipe, `limit` at the ends). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Ring, check, card and button motion. @default the app's feel */
  motion?: MotionOverride;
  /** Built-in strings. @default English */
  messages?: Partial<BillingToggleMessages>;
  /** Root classes. */
  className?: string;
  /** Root style. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier; cards append `-<value>`, plus `-plans`, `-cta`, `-restore`, `-terms`, `-privacy`, `-ring`. */
  testID?: string;
};

/**
 * A paywall footer: plan cards side by side (period, price, centered savings, one bottom line and an
 * optional badge). The chosen card wears a gliding ring; its savings show the amount instead of
 * the percentage. A full-width button follows the plan, with Restore · Terms · Privacy under it.
 * ★ Swipe across the cards to switch.
 */
export function BillingToggle({
  plans: plansProp,
  value,
  defaultValue,
  onValueChange,
  currency = 'USD',
  locale,
  formatPrice = defaultFormatPrice,
  showCta = true,
  onContinue,
  onRestore,
  onTerms,
  onPrivacy,
  swipeToSwitch = true,
  size = 'md',
  cardMinHeight,
  monthlyPrice,
  yearlyPrice,
  savingsLabel,
  disabled = false,
  haptics,
  motion,
  messages: messagesProp,
  className,
  style,
  testID,
}: BillingToggleProps) {
  const messages = useMemo(() => ({ ...BILLING_TOGGLE_MESSAGES, ...messagesProp }), [messagesProp]);
  const plans = useMemo<readonly BillingPlan[]>(
    () =>
      plansProp ?? [
        { value: 'monthly', period: messages.monthly, priceText: monthlyPrice ?? '', months: 1 },
        {
          value: 'yearly',
          period: messages.yearly,
          priceText: yearlyPrice ?? '',
          months: 12,
          line: savingsLabel,
          savings: false,
        },
      ],
    [messages.monthly, messages.yearly, monthlyPrice, plansProp, savingsLabel, yearlyPrice],
  );
  const reference = shortestPlan(plans);
  const [chosen, setChosen] = useControllableState<string>({
    value,
    defaultValue: defaultValue ?? plans[Math.min(1, plans.length - 1)]?.value ?? '',
    onChange: onValueChange,
  });
  const index = plans.findIndex((plan) => plan.value === chosen);
  const current = index >= 0 ? plans[index] : undefined;
  const feedback = useSelectionHaptics(haptics);
  const price = (minor: number) => formatPrice(minor, currency, locale);
  const priceOf = (plan: BillingPlan) =>
    plan.priceText ?? (plan.price !== undefined ? price(plan.price) : '');

  const choose = (plan: BillingPlan, announce: boolean) => {
    if (disabled || plan.disabled || plan.value === chosen) return;
    feedback.select.selection();
    setChosen(plan.value);
    if (announce) AccessibilityInfo.announceForAccessibility(messages.chosen(plan));
  };
  const step = (direction: 1 | -1) => {
    for (let at = index + direction; at >= 0 && at < plans.length; at += direction) {
      const plan = plans[at];
      if (plan && !plan.disabled) {
        feedback.detent.selection();
        choose(plan, true);
        return;
      }
    }
    feedback.limit.notification('warning');
  };
  const swipe = useSwipeToSwitch({
    enabled: swipeToSwitch && !disabled && plans.length > 1,
    onStep: step,
    testID,
  });

  // One ring glides between the measured cards on the select spring.
  const { frames, onItemLayout } = useItemFrames(plans.length);
  const ring = useSelectionHighlight({ frames, index, motion });
  const ringStyle = useSelectionHighlightStyle(ring.values, 'x');

  const action = useAsyncAction((plan: BillingPlan) => onContinue?.(plan));
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  const links = [
    onRestore ? { key: 'restore', label: messages.restore, onPress: onRestore } : null,
    onTerms ? { key: 'terms', label: messages.terms, onPress: onTerms } : null,
    onPrivacy ? { key: 'privacy', label: messages.privacy, onPress: onPrivacy } : null,
  ].filter((link): link is { key: string; label: string; onPress: () => void } => link !== null);

  const onKeyDown = (event: SelectionKeyEvent) => {
    const key = keyOf(event);
    if (key === 'ArrowRight' || key === 'ArrowLeft') {
      event.preventDefault?.();
      // Arrows follow the screen: in right-to-left layouts the next card is to the left.
      step((key === 'ArrowRight') !== I18nManager.isRTL ? 1 : -1);
    }
  };

  return (
    <View className={cn('gap-4', className)} style={style} testID={testID}>
      <GestureDetector gesture={swipe}>
        <View
          collapsable={false}
          accessibilityRole="radiogroup"
          accessibilityLabel={messages.label}
          testID={part('plans')}
          className="flex-row items-stretch gap-3 pt-2.5"
          onKeyDown={onKeyDown as never}
        >
          {/* One ring under the cards' content, mounted once in a fixed layer and moved by transforms; badges sit above it. */}
          <Animated.View
            pointerEvents="none"
            className="absolute left-0 top-0 rounded-card border-2 border-primary"
            style={ringStyle}
            testID={part('ring')}
          />
          {plans.map((plan, at) => (
            <View key={plan.value} className="flex-1" onLayout={onItemLayout(at)}>
              <PlanCard
                plan={plan}
                chosen={plan.value === chosen}
                price={priceOf(plan)}
                compareAt={plan.compareAt !== undefined ? price(plan.compareAt) : undefined}
                savings={
                  plan.savings === false
                    ? undefined
                    : (plan.savings ?? planSavings(plan, reference))
                }
                formatAmount={price}
                messages={messages}
                size={size}
                minHeight={
                  cardMinHeight ??
                  (plans.some(
                    (entry) =>
                      entry.line ||
                      entry.badge ||
                      entry.compareAt ||
                      (entry.savings !== false && (entry.savings || planSavings(entry, reference))),
                  )
                    ? size === 'lg'
                      ? 160
                      : 144
                    : 88)
                }
                disabled={disabled || Boolean(plan.disabled)}
                motion={motion}
                onPress={() => choose(plan, false)}
                testID={part(plan.value)}
              />
            </View>
          ))}
        </View>
      </GestureDetector>
      {showCta && current ? (
        <Button
          block
          size={size === 'lg' ? 'lg' : 'md'}
          labelMorph="characters"
          singleLine
          disabled={disabled}
          loading={action.status === 'pending'}
          motion={motion}
          onPress={() => void action.run(current)}
          testID={part('cta')}
        >
          {current.cta ?? messages.cta(current)}
        </Button>
      ) : null}
      {links.length > 0 ? (
        <View className="flex-row flex-wrap items-center justify-center">
          {links.map((link, at) => (
            <View key={link.key} className="flex-row items-center">
              {at > 0 ? (
                <Text accessible={false} className="text-footnote text-muted-foreground">
                  ·
                </Text>
              ) : null}
              <Button
                variant="plain"
                tone="neutral"
                size="sm"
                haptics={false}
                motion={motion}
                onPress={link.onPress}
                textClassName="text-footnote font-normal text-muted-foreground"
                testID={part(link.key)}
              >
                {link.label}
              </Button>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** One plan: badge, period, price (with a struck old price), per-month note, savings and a line. */
function PlanCard({
  plan,
  chosen,
  price,
  compareAt,
  savings,
  formatAmount,
  messages,
  size,
  minHeight,
  disabled,
  motion,
  onPress,
  testID,
}: {
  plan: BillingPlan;
  chosen: boolean;
  price: string;
  compareAt?: string;
  savings?: PlanSavings;
  formatAmount: (minor: number) => string;
  messages: BillingToggleMessages;
  size: 'md' | 'lg';
  minHeight: number;
  disabled: boolean;
  motion?: MotionOverride;
  onPress: () => void;
  testID?: string;
}) {
  const glass = useThemeSurface('card', 'rounded-card', !disabled);
  const savingsText = savings
    ? chosen
      ? messages.saved(formatAmount(savings.amount))
      : messages.save(savings.percent)
    : undefined;
  const spoken = [
    plan.period,
    plan.per ? `${price} ${plan.per}` : price,
    compareAt ? messages.was(compareAt) : undefined,
    savingsText,
    plan.line,
    plan.badge,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={spoken}
      accessibilityState={{ checked: chosen, disabled }}
      disabled={disabled}
      haptics={false}
      motion={motion}
      onPress={onPress}
      className={cn(
        'relative flex-1 rounded-card border-2 border-transparent disabled:opacity-100',
        !glass && 'bg-foreground/5',
        size === 'lg' ? 'gap-1.5 p-4' : 'gap-1 p-3',
        disabled && 'opacity-50',
      )}
      style={{ minHeight }}
      testID={testID}
    >
      {glass}
      {plan.badge ? (
        <View className="absolute -top-2.5 start-3 rounded-full bg-primary px-2 py-0.5">
          <Text className="text-caption-1 font-semibold text-primary-foreground" numberOfLines={1}>
            {plan.badge}
          </Text>
        </View>
      ) : null}
      <Text className="text-subheadline font-semibold" numberOfLines={1}>
        {plan.period}
      </Text>
      <View className="flex-row flex-wrap items-baseline gap-x-1.5">
        <Text className={cn('font-display', size === 'lg' ? 'text-title-1' : 'text-title-2')}>
          {price}
        </Text>
        {plan.per ? <Text className="text-footnote text-muted-foreground">{plan.per}</Text> : null}
      </View>
      {compareAt ? (
        <Text className="text-footnote text-muted-foreground line-through">{compareAt}</Text>
      ) : null}
      {savingsText || plan.line ? (
        <View className="min-h-8 flex-1 items-center justify-center py-1">
          {savingsText ? (
            <SwapText
              text={savingsText}
              motion={motion}
              className="text-center text-footnote font-semibold text-primary"
              testID={testID ? `${testID}-savings` : undefined}
            />
          ) : null}
        </View>
      ) : null}
      {plan.line ? (
        <Text className="text-footnote text-muted-foreground" numberOfLines={2}>
          {plan.line}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Text that rises in when it changes (morph role); fades under Reduce Motion. */
function SwapText({
  text,
  className,
  motion: override,
  testID,
}: {
  text: string;
  className: string;
  motion?: MotionOverride;
  testID?: string;
}): ReactNode {
  const morph = useMotion('morph', override);
  return (
    <LayoutAnimationConfig skipEntering skipExiting>
      <Animated.View
        key={text}
        entering={
          morph.reduced
            ? FadeIn.duration(morph.fade.duration)
            : FadeInDown.springify()
                .duration(morph.spring.duration)
                .dampingRatio(morph.spring.dampingRatio)
                .withInitialValues({ opacity: 0, transform: [{ translateY: 6 }] })
        }
        exiting={FadeOut.duration(morph.exit.duration)}
      >
        <Text className={className} numberOfLines={2} testID={testID}>
          {text}
        </Text>
      </Animated.View>
    </LayoutAnimationConfig>
  );
}
