// swipeui:rating@2.0.1
import type { ReactNode } from 'react';
import { I18nManager, Platform, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import type { SelectionHaptics } from '@/components/swipeui/lib/selection-core';
import { keyOf } from '@/components/swipeui/lib/selection-core';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { RATING_PALETTE } from '@/components/swipeui/ui/rating-palette';
import { useRating } from '@/components/swipeui/ui/use-rating';
export type RatingProps = {
  /** Controlled score. */ value?: number;
  /** Initial score. @default 0 */ defaultValue?: number;
  /** Reports live detents. */ onValueChange?: (value: number) => void;
  /** Reports the final accepted score. */ onValueCommit?: (value: number) => void;
  /** Number of glyphs, 1–10. @default 5 */ max?: number;
  /** Editable detents. @default 1 */ step?: 1 | 0.5;
  /** Re-tap the selected score to clear. @default true */ allowClear?: boolean;
  /** 1.x alias for allowClear. */ clearable?: boolean;
  /** Display a fractional score without editing. @default false */ readOnly?: boolean;
  /** Prevent editing. @default false */ disabled?: boolean;
  /** Show the rolling word label. @default true */ showLabel?: boolean;
  /** Labels indexed by rounded score minus one. */ labels?: readonly string[];
  /** Glyph size, with 44pt targets. @default 'md' */ size?: 'sm' | 'md' | 'lg';
  /** Built-in shape or custom glyph renderer. @default 'star' */ icon?:
    'star' | 'heart' | ((props: { color: string; size: number; filled: boolean }) => ReactNode);
  /** Drag across glyphs to scrub. @default true */ scrub?: boolean;
  /** Selection feedback. @default true */ haptics?: boolean | SelectionHaptics;
  /** Shared motion override. */ motion?: MotionOverride;
  /** Spoken purpose. @default 'Rating' */ accessibilityLabel?: string;
  /** Localized label templates. */ messages?: {
    notRated?: string;
    score?: (value: number, max: number) => string;
  };
  /** Root classes. */ className?: string;
  /** Root style. */ style?: StyleProp<ViewStyle>;
  /** Root ID; glyphs append their one-based index. */ testID?: string;
};
/** Drawn glyphs with fractional fills, live scrubbing and an adjustable alternative. */
export function Rating(props: RatingProps) {
  const {
    max = 5,
    step = 1,
    readOnly = false,
    disabled = false,
    showLabel = true,
    accessibilityLabel = 'Rating',
    testID,
  } = props;
  const c = useRating(props),
    muted = useCSSVariable('--color-muted-foreground');
  if (!Number.isInteger(max) || max < 1 || max > 10)
    throw new RangeError('Rating max must be an integer from 1 to 10.');
  const text =
    c.selected === 0
      ? (props.messages?.notRated ?? 'Not rated')
      : (props.labels?.[Math.ceil(c.selected) - 1] ??
        props.messages?.score?.(c.selected, max) ??
        `${c.selected} of ${max} stars`);
  const diameter = props.size === 'sm' ? 20 : props.size === 'lg' ? 32 : 26;
  return (
    <View className={cn('self-center items-center gap-3', props.className)} style={props.style}>
      <GestureDetector gesture={c.gesture}>
        <View
          accessible
          accessibilityRole={readOnly ? 'text' : 'adjustable'}
          accessibilityLabel={accessibilityLabel}
          accessibilityState={{ disabled }}
          accessibilityValue={{ min: 0, max, now: c.selected, text }}
          accessibilityActions={
            readOnly ? undefined : [{ name: 'increment' }, { name: 'decrement' }]
          }
          onAccessibilityAction={(e) =>
            c.choose(c.selected + (e.nativeEvent.actionName === 'increment' ? step : -step))
          }
          tabIndex={Platform.OS === 'web' && !readOnly ? 0 : undefined}
          onKeyDown={
            ((e: { nativeEvent?: { key?: string }; key?: string; preventDefault?: () => void }) => {
              if (c.key(keyOf(e))) e.preventDefault?.();
            }) as never
          }
          onLayout={(e) => c.setWidth(e.nativeEvent.layout.width)}
          className="flex-row"
          testID={testID}
        >
          {Array.from({ length: max }, (_, i) => (
            <Pressable
              key={i}
              accessible={false}
              accessibilityLabel={`${i + 1} stars`}
              accessibilityState={{ selected: c.selected === i + 1 }}
              disabled={disabled || readOnly}
              haptics={false}
              onPressIn={c.reset}
              onPress={(e) =>
                c.press(
                  step === 0.5 &&
                    (I18nManager.isRTL
                      ? (e?.nativeEvent?.locationX ?? 0) > 22
                      : (e?.nativeEvent?.locationX ?? 44) < 22)
                    ? i + 0.5
                    : i + 1,
                )
              }
              className="min-h-control-md min-w-control-md items-center justify-center"
              testID={testID ? `${testID}-${i + 1}` : undefined}
            >
              <RatingGlyph
                index={i}
                progress={c.progress}
                diameter={diameter}
                icon={props.icon ?? 'star'}
                muted={String(muted)}
                color={RATING_PALETTE[props.icon === 'heart' ? 'heart' : 'star']}
              />
            </Pressable>
          ))}
        </View>
      </GestureDetector>
      {showLabel ? (
        <SlotText
          text={text}
          motion={props.motion}
          wrap={false}
          textClassName="text-center text-footnote text-muted-foreground"
        />
      ) : null}
    </View>
  );
}
function RatingGlyph({
  index,
  progress,
  diameter,
  icon,
  muted,
  color,
}: {
  index: number;
  progress: SharedValue<number>;
  diameter: number;
  icon: NonNullable<RatingProps['icon']>;
  muted: string;
  color: string;
}) {
  const fill = useAnimatedStyle(() => {
    const amount = Math.max(0, Math.min(1, progress.get() - index));
    return { width: diameter * amount };
  });
  const wave = useAnimatedStyle(() => ({
    transform: [
      { scale: 1 + Math.sin(Math.PI * Math.max(0, Math.min(1, progress.get() - index))) * 0.12 },
    ],
  }));
  const draw = (paint: string, filled: boolean) =>
    typeof icon === 'function' ? (
      icon({ color: paint, size: diameter, filled })
    ) : (
      <Svg
        width={diameter}
        height={diameter}
        viewBox="0 0 24 24"
        fill={filled ? paint : 'none'}
        stroke={paint}
        strokeWidth={1.6}
      >
        <Path
          d={
            icon === 'heart'
              ? 'M12 20C8 17 3 13.5 3 8.7 3 3.8 9 2 12 6.1 15 2 21 3.8 21 8.7 21 13.5 16 17 12 20Z'
              : 'M12 2.5 15 8.6 21.7 9.6 16.8 14.3 18 21 12 17.8 6 21 7.2 14.3 2.3 9.6 9 8.6Z'
          }
        />
      </Svg>
    );
  return (
    <Animated.View style={[{ width: diameter, height: diameter, direction: 'ltr' }, wave]}>
      {draw(muted, false)}
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', left: 0, top: 0, height: diameter, overflow: 'hidden' },
          fill,
        ]}
      >
        <View style={{ width: diameter }}>{draw(color, true)}</View>
      </Animated.View>
    </Animated.View>
  );
}
