// swipeui:radio-group@2.0.2
import { I18nManager, Platform, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { useCSSVariable } from 'uniwind';
import {
  SelectionGlyph,
  useSelectionHighlightStyle,
} from '@/components/swipeui/lib/selection-core';
import type {
  SelectionOption,
  SelectionHaptics,
  SelectionHighlightMode,
  SelectionMessages,
  SelectionHighlightValues,
} from '@/components/swipeui/lib/selection-core';
import { useGroupRadius } from '@/components/swipeui/ui/field';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { RadioCards } from '@/components/swipeui/ui/radio-cards';
import { useRadioGroup } from '@/components/swipeui/ui/use-radio-group';
/** The common selection option, including price/detail, badge and disabled reason. */
export type RadioOption<T extends string = string> = SelectionOption<T>;
export type RadioGroupProps<T extends string = string> = {
  /** Choices in reading order. */ options: readonly RadioOption<T>[];
  /** Controlled selection. */ value?: T | null;
  /** Initial selection. @default null */ defaultValue?: T | null;
  /** Reports a new selection. */ onValueChange?: (value: T | null) => void;
  /** Reading axis. @default 'vertical' */ orientation?: 'vertical' | 'horizontal';
  /** Compatibility alias; cards renders RadioCards. @default 'rows' */ variant?: 'rows' | 'cards';
  /** Grouped filled surface or separate rows. @default 'rows' */ appearance?: 'rows' | 'inset';
  /** Measured row highlight. @default 'glide' */ highlight?: SelectionHighlightMode;
  /** Hold a row and slide to choose. @default true */ slideToPick?: boolean;
  /** Hold delay in milliseconds. @default 350 */ holdDelay?: number;
  /** Letter navigation on the web. @default true */ typeahead?: boolean;
  /** Disable every row. @default false */ disabled?: boolean;
  /** Per-event selection feedback. @default true */ haptics?: boolean | SelectionHaptics;
  /** Selection and dot motion. @default the app feel */ motion?: MotionOverride;
  /** Built-in strings. @default English */ messages?: Partial<SelectionMessages>;
  /** Spoken group name. */ accessibilityLabel?: string;
  /** Root classes. */ className?: string;
  /** Root style. */ style?: StyleProp<ViewStyle>;
  /** Identifier; rows append their value. */ testID?: string;
};
/** Mutually exclusive rows with a measured highlight and drawn, springing radio dots. */
export function RadioGroup<T extends string>(props: RadioGroupProps<T>) {
  if (props.variant === 'cards') return <RadioCards {...props} />;
  return <RadioRows {...props} />;
}
function RadioRows<T extends string>(props: RadioGroupProps<T>) {
  const {
    options,
    appearance = 'rows',
    highlight = 'glide',
    disabled = false,
    motion,
    messages,
    orientation,
    className,
    style,
    testID,
    accessibilityLabel,
  } = props;
  const control = useRadioGroup(props);
  // Rows hold a label and a description, and the inset group holds every row: neither is a pill.
  const radius = useGroupRadius();
  const [muted, foreground] = useCSSVariable(['--color-muted-foreground', '--color-foreground']);
  return (
    <GestureDetector gesture={control.hold.gesture}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        {...({ onKeyDown: control.onKeyDown } as object)}
        className={cn(
          'relative',
          orientation === 'horizontal' && 'flex-row flex-wrap',
          appearance === 'inset' && 'bg-foreground/8',
          className,
        )}
        style={[appearance === 'inset' ? { borderRadius: radius } : undefined, style]}
      >
        {highlight === 'glide' ? (
          <View pointerEvents="none" className="absolute inset-0" style={{ direction: 'ltr' }}>
            <RadioHighlight
              values={control.values}
              radius={radius}
              testID={testID ? `${testID}-highlight` : undefined}
            />
          </View>
        ) : null}
        {options.map((option, i) => {
          const checked = option.value === control.selected;
          const unavailable = disabled || Boolean(option.disabled);
          const second = unavailable
            ? (option.disabledReason ?? option.description)
            : option.description;
          return (
            <View
              key={option.value}
              onLayout={control.onItemLayout(i)}
              collapsable={false}
              testID={testID ? `${testID}-${option.value}-slot` : undefined}
              style={{ direction: I18nManager.isRTL ? 'rtl' : 'ltr' }}
            >
              <Pressable
                ref={(node) => {
                  if (node) control.rows.current.set(i, node);
                  else control.rows.current.delete(i);
                }}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityHint={
                  unavailable
                    ? (option.disabledReason ?? messages?.unavailable ?? 'Unavailable')
                    : option.description
                }
                accessibilityState={{ checked, disabled: unavailable }}
                disabled={unavailable}
                tabIndex={Platform.OS === 'web' ? control.keys.tabIndex(i) : undefined}
                haptics={false}
                onPressIn={control.hold.resetPress}
                motion={{ pressScale: 1 }}
                onPress={() => {
                  if (!control.hold.wasConsumed()) control.pick(i);
                }}
                testID={testID ? `${testID}-${option.value}` : undefined}
                className="min-h-11 flex-row items-center gap-3 px-3 py-3"
                style={[
                  { borderRadius: radius },
                  Platform.OS === 'web' && checked && highlight === 'glide'
                    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <SelectionGlyph
                  name="radio"
                  active={checked}
                  motion={motion}
                  testID={testID ? `${testID}-${option.value}-mark` : undefined}
                />
                {typeof option.icon === 'function'
                  ? option.icon({ color: String(unavailable ? muted : foreground), size: 20 })
                  : option.icon}
                <View className="min-w-0 flex-1 gap-1">
                  <View className="flex-row">
                    <Text className={cn('shrink', checked && 'font-semibold')}>{option.label}</Text>
                  </View>
                  {second ? (
                    <View className="flex-row">
                      <Text className="shrink text-footnote text-muted-foreground">{second}</Text>
                    </View>
                  ) : null}
                </View>
                {option.badge ? (
                  <Text className="shrink-0 text-caption-1 text-primary" numberOfLines={1}>
                    {option.badge}
                  </Text>
                ) : null}
                {option.detail ? (
                  <Text className="shrink-0 text-footnote text-muted-foreground" numberOfLines={1}>
                    {option.detail}
                  </Text>
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </GestureDetector>
  );
}
function RadioHighlight({
  values,
  radius,
  testID,
}: {
  values: SelectionHighlightValues;
  radius: number;
  testID?: string;
}) {
  const style = useSelectionHighlightStyle(values);
  return (
    <Animated.View
      pointerEvents="none"
      className="absolute left-0 top-0 bg-foreground/8"
      style={[style, { borderRadius: radius }]}
      testID={testID}
    />
  );
}
