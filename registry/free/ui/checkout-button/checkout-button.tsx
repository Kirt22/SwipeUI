// swipeui:checkout-button@2.1.1
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, I18nManager, View } from 'react-native';
import Animated, {
  LayoutAnimationConfig,
  useSharedValue,
  withSpring,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import {
  BUTTON_ICON_SIZE,
  BUTTON_PALETTE,
  ButtonSpinner,
  buttonColorVariables,
  buttonTextVariants,
  buttonVariants,
  buttonWash,
  resolveButtonStyle,
  withAlpha,
} from '@/components/swipeui/ui/button';
import type { ButtonProps } from '@/components/swipeui/ui/button';
import { buttonRadiusClass, useButtonGlass } from '@/components/swipeui/ui/button-styles';
import { useButtonPress } from '@/components/swipeui/ui/use-button-press';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { IconMorph } from '@/components/swipeui/ui/icon-morph';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { Text, TextClassContext } from '@/components/swipeui/ui/text';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import { useCheckoutButton } from '@/components/swipeui/ui/use-checkout-button';
import type { CheckoutOptions } from '@/components/swipeui/ui/use-checkout-button';
export type CheckoutButtonProps = Omit<
  ButtonProps,
  'children' | 'onPress' | 'haptics' | 'loading' | 'loadingPlacement'
> &
  CheckoutOptions & {
    /** Numeric total in major currency units, or caller-formatted text. @default 0 */
    total?: number | string;
    /** ISO 4217 currency for numeric totals. @default 'USD' */
    currency?: string;
    /** Intl number locale. @default device locale */
    locale?: string;
    /** Independent lifecycle words. @default Pay / Confirming order / Paid / Payment failed / Try again */
    labels?: Partial<{
      idle: string;
      pending: string;
      success: string;
      error: string;
      retry: string;
    }>;
    /** Visible disabled explanation, also announced. @default undefined */
    disabledReason?: string;
    /** Show a neutral lock before the action. @default true */
    secure?: boolean;
    /** Morph the lock open while confirming, independent of other motion. @default true */
    unlockOnPending?: boolean;
    /** Move the icon and label into the center for the result. @default true */
    resultMotion?: boolean;
    /** Roll the exact total independently. @default true */
    amountMotion?: boolean;
    /** Spinner replaces the price; start and center remain available. @default 'end' */
    loadingPlacement?: 'start' | 'center' | 'end';
  };
/** Unlock → confirm beside an end spinner → centered tinted result. Caller owns payment work. */
export function CheckoutButton({
  total = 0,
  currency = 'USD',
  locale,
  labels,
  disabledReason,
  secure = true,
  unlockOnPending = true,
  resultMotion = true,
  amountMotion = true,
  onPress,
  onSuccess,
  onError,
  minPending = 1200,
  resetAfter,
  shakeOnError,
  haptics,
  motion,
  disabled = false,
  variant = 'solid',
  tone,
  size = 'lg',
  shape = 'preset',
  loadingPlacement = 'end',
  glow,
  highlight = true,
  pressEffect = 'both',
  disabledStyle = 'muted',
  palette,
  className,
  style,
  textClassName,
  testID,
  onPressIn,
  onPressOut,
  leadingIcon,
  trailingIcon,
  trailingIconNudge: _nudge,
  labelMorph: _labelMorph,
  loadingLabel: _loadingLabel,
  singleLine: _singleLine,
  block: _block,
  ...props
}: CheckoutButtonProps) {
  const words = {
    idle: 'Pay',
    pending: 'Confirming order',
    success: 'Paid',
    error: 'Payment failed',
    retry: 'Try again',
    ...labels,
  };
  const { status, pay, shake } = useCheckoutButton({
    onPress,
    onSuccess,
    onError,
    minPending,
    resetAfter,
    shakeOnError,
    haptics,
    motion,
    disabled: disabled || Boolean(disabledReason),
  });
  const pending = status === 'pending',
    success = status === 'success',
    failed = status === 'error';
  const result = success || failed;
  const unavailable = disabled || Boolean(disabledReason);
  const inactive = unavailable || pending || success;
  const options = {
    variant: result ? ('tinted' as const) : variant,
    tone: success ? ('success' as const) : failed ? ('destructive' as const) : tone,
    size,
    shape,
    disabled: unavailable,
    disabledStyle,
    block: true,
  };
  const { surface, ink: inkOptions } = useButtonGlass(options, !unavailable);
  const colors = buttonColorVariables(inkOptions);
  const [inkValue, fillValue] = useCSSVariable([colors.label, colors.fill]);
  const ink = String(inkValue ?? 'currentColor');
  const wash = buttonWash(options.variant, options.tone);
  const press = useButtonPress({
    wash: !inactive && (pressEffect === 'both' || pressEffect === 'wash'),
    washOpacity: wash.opacity,
    plain: resolveButtonStyle(options.variant, options.tone).style === 'plain',
    nudge: false,
    motion,
  });
  const pressMotion =
    pressEffect === 'wash' || pressEffect === 'none'
      ? typeof motion === 'string'
        ? { feel: motion, pressScale: 1 }
        : { ...motion, pressScale: 1 }
      : motion;
  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  const [contentWidth, setContentWidth] = useState(0);
  const amount =
    typeof total === 'string'
      ? total
      : new Intl.NumberFormat(locale, { style: 'currency', currency }).format(
          Number.isFinite(total) ? total : 0,
        );
  useEffect(() => {
    if (disabledReason) AccessibilityInfo.announceForAccessibility(disabledReason);
  }, [disabledReason]);
  const label = success
    ? words.success
    : failed
      ? `${words.error}. ${words.retry}`
      : pending
        ? words.pending
        : `${words.idle} ${amount}`;
  const radius = buttonRadiusClass(shape);
  const solid = resolveButtonStyle(options.variant, options.tone).style === 'solid';
  const glowColour = glow && solid && !inactive ? withAlpha(fillValue, 0.45) : undefined;
  const spinner = (
    <ButtonSpinner
      color={ink}
      size={BUTTON_ICON_SIZE[size]}
      motion={motion}
      testID={testID ? `${testID}-spinner` : undefined}
    />
  );
  const extra = (icon: ButtonProps['leadingIcon']) =>
    typeof icon === 'function' ? icon({ color: ink, size: BUTTON_ICON_SIZE[size] }) : icon;
  return (
    <Animated.View className={cn('w-full gap-2', className)} style={[animated, style]}>
      <TextClassContext.Provider value={cn(buttonTextVariants(inkOptions), textClassName)}>
        <Pressable
          {...props}
          haptics={false}
          motion={pressMotion}
          disabled={inactive}
          className={cn(
            buttonVariants(options),
            surface && 'relative',
            !unavailable && 'disabled:opacity-100',
          )}
          style={glowColour ? { boxShadow: `0px 8px 20px -6px ${glowColour}` } : undefined}
          testID={testID}
          accessibilityLabel={props.accessibilityLabel ?? label}
          accessibilityHint={disabledReason ?? props.accessibilityHint}
          accessibilityState={{ ...props.accessibilityState, disabled: inactive, busy: pending }}
          onPress={() => {
            void pay();
          }}
          onPressIn={(event) => {
            press.onPressIn();
            onPressIn?.(event);
          }}
          onPressOut={(event) => {
            press.onPressOut();
            onPressOut?.(event);
          }}
        >
          {surface}
          {!inactive && (pressEffect === 'both' || pressEffect === 'wash') && (
            <Animated.View
              pointerEvents="none"
              className={cn('absolute inset-0', radius, wash.className)}
              style={press.washStyle}
            />
          )}
          {highlight && solid && !inactive && !surface && (
            <View
              pointerEvents="none"
              className={cn('absolute inset-0', radius)}
              style={{
                borderWidth: 1,
                borderColor: 'transparent',
                borderTopColor: palette?.highlight ?? BUTTON_PALETTE.highlight,
              }}
            />
          )}
          <LayoutAnimationConfig skipEntering skipExiting>
            <View
              pointerEvents="none"
              accessible={false}
              onLayout={(event) => setContentWidth(event.nativeEvent.layout.width)}
              testID={testID ? `${testID}-row` : undefined}
              className={cn(
                'w-full items-center gap-4',
                I18nManager.isRTL ? 'flex-row-reverse' : 'flex-row',
                pending && loadingPlacement === 'center' ? 'justify-center' : 'justify-between',
              )}
            >
              {pending && loadingPlacement === 'center' ? (
                spinner
              ) : (
                <>
                  <CheckoutMessage
                    centered={result}
                    availableWidth={contentWidth}
                    animated={resultMotion}
                    motion={motion}
                    testID={testID ? `${testID}-message` : undefined}
                  >
                    {pending && loadingPlacement === 'start' ? (
                      spinner
                    ) : result ? (
                      <IconMorph
                        name={success ? 'plus-check' : 'plus-close'}
                        state
                        color={ink}
                        size={BUTTON_ICON_SIZE[size]}
                        motion={motion}
                        testID={testID ? `${testID}-result-icon` : undefined}
                      />
                    ) : (
                      <>
                        {extra(leadingIcon)}
                        {secure && (
                          <IconMorph
                            name="lock-unlock"
                            state={pending && unlockOnPending}
                            color={ink}
                            size={BUTTON_ICON_SIZE[size]}
                            motion={motion}
                            testID={testID ? `${testID}-lock` : undefined}
                          />
                        )}
                      </>
                    )}
                    <Text
                      numberOfLines={1}
                      ellipsizeMode="clip"
                      testID={testID ? `${testID}-label` : undefined}
                    >
                      {success
                        ? words.success
                        : failed
                          ? `${words.error} · ${words.retry}`
                          : pending
                            ? words.pending
                            : words.idle}
                    </Text>
                  </CheckoutMessage>
                  <View style={result ? { width: 0, opacity: 0 } : undefined}>
                    <View
                      className="flex-row items-center gap-2"
                      style={pending ? { opacity: 0 } : undefined}
                    >
                      <SlotText
                        text={amount}
                        wrap={false}
                        motion={amountMotion ? motion : 'none'}
                        textClassName={textClassName}
                        testID={testID ? `${testID}-amount` : undefined}
                      />
                      {extra(trailingIcon)}
                    </View>
                    {pending && loadingPlacement === 'end' && (
                      <View className="absolute inset-0 items-center justify-center">
                        {spinner}
                      </View>
                    )}
                  </View>
                </>
              )}
            </View>
          </LayoutAnimationConfig>
        </Pressable>
      </TextClassContext.Provider>
      {disabledReason && (
        <Text
          testID={testID ? `${testID}-reason` : undefined}
          className="text-footnote text-muted-foreground"
        >
          {disabledReason}
        </Text>
      )}
    </Animated.View>
  );
}

/** Move the actual message without scaling text or unmounting the price reels. */
function CheckoutMessage({
  children,
  centered,
  availableWidth,
  animated,
  motion,
  testID,
}: {
  children: ReactNode;
  centered: boolean;
  availableWidth: number;
  animated: boolean;
  motion: ButtonProps['motion'];
  testID?: string;
}) {
  const [width, setWidth] = useState(0);
  const movement = useMotion('morph', motion);
  const x = useSharedValue(0);
  useEffect(() => {
    const target = centered
      ? (Math.max(0, availableWidth - width) / 2) * (I18nManager.isRTL ? -1 : 1)
      : 0;
    x.set(animated && !movement.reduced ? withSpring(target, movement.spring) : target);
  }, [centered, availableWidth, width, animated, movement, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View style={style} testID={testID}>
      <View
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        testID={testID ? `${testID}-measure` : undefined}
        className={cn('items-center gap-2', I18nManager.isRTL ? 'flex-row-reverse' : 'flex-row')}
      >
        {children}
      </View>
    </Animated.View>
  );
}
