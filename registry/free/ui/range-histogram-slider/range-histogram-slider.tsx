// swipeui:range-histogram-slider@2.0.0
import { useMemo, useRef } from 'react';
import { I18nManager, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import {
  resolveSelectionHaptics,
  resolveSelectionMessages,
  useSelectionHaptics,
} from '@/components/swipeui/lib/selection-core';
import type { SelectionMessages } from '@/components/swipeui/lib/selection-core';
import { SliderEngine } from '@/components/swipeui/ui/slider';
import type { SliderProps } from '@/components/swipeui/ui/slider';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { barAt, barInRange, bucketEdges, countInRange } from '@/components/swipeui/ui/use-range-histogram';

export { barAt, barInRange, bucketEdges, countInRange } from '@/components/swipeui/ui/use-range-histogram';

export type RangeHistogramSliderProps = Omit<
  SliderProps,
  'value' | 'defaultValue' | 'onValueChange' | 'onValueCommit' | 'children' | 'range'
> & {
  /** How many results each bar holds, in order from `min`. */
  data?: readonly number[];
  /** 1.x name for `data`. */
  bins?: readonly number[];
  /** How wide each bar is, in values. @default the span split evenly over the bars */
  bucketSize?: number;
  /** The chosen range (controlled). */
  value?: readonly [number, number];
  /** The range it starts with (uncontrolled). @default [min, max] */
  defaultValue?: readonly [number, number];
  /** Reports each new step. */
  onValueChange?: (value: readonly [number, number]) => void;
  /** Reports once when a gesture settles. */
  onValueCommit?: (value: readonly [number, number]) => void;
  /** A rolling "N results" under the bars. @default true */
  showCount?: boolean;
  /** ★ A tick as each thumb crosses a bar's edge (one per bar, not per step). @default true */
  barTicks?: boolean;
  /** The bars' height, in points. @default 56 */
  barHeight?: number;
  /** The results line, for translation. @default SELECTION_MESSAGES.results */
  messages?: Partial<Pick<SelectionMessages, 'results'>> & SliderProps['messages'];
};

/**
 * A range slider over a histogram of results: bars inside the range are tinted and the rest muted,
 * bar heights spring when the data changes, and a rolling "N results" counts what's inside.
 * ★ A tick plays as each thumb crosses a bar's edge.
 */
export function RangeHistogramSlider({
  data: dataProp,
  bins,
  bucketSize,
  value,
  defaultValue,
  onValueChange,
  onValueCommit,
  showCount = true,
  barTicks = true,
  barHeight = 56,
  min = 0,
  max = 100,
  haptics,
  motion,
  messages,
  testID,
  ...props
}: RangeHistogramSliderProps) {
  const data = useMemo(() => dataProp ?? bins ?? [], [bins, dataProp]);
  if (data.some((count) => !Number.isFinite(count) || count < 0))
    throw new RangeError('Histogram data must be finite and non-negative.');
  const [range, setRange] = useControllableState<readonly [number, number]>({
    value,
    defaultValue: defaultValue ?? [min, max],
    onChange: onValueChange,
  });
  const [low, high] = range;
  const edges = useMemo(
    () => bucketEdges(data.length, min, max, bucketSize),
    [bucketSize, data.length, max, min],
  );
  const peak = Math.max(1, ...data);
  const count = countInRange(data, edges, low, high);
  const text = resolveSelectionMessages(messages).results(count);
  // ★ Bar ticks replace the per-step ticks while they're on.
  const enabled = resolveSelectionHaptics(haptics);
  const feedback = useSelectionHaptics(haptics);
  const lastBars = useRef<[number, number]>([barAt(edges, low), barAt(edges, high)]);
  const sliderHaptics = barTicks ? { ...enabled, detent: false } : haptics;
  return (
    <View className="gap-2">
      <SliderEngine
        {...props}
        min={min}
        max={max}
        range
        value={range}
        haptics={sliderHaptics}
        motion={motion}
        messages={messages}
        testID={testID}
        onValueChange={(next) => {
          if (typeof next === 'number') return;
          const bars: [number, number] = [barAt(edges, next[0]), barAt(edges, next[1])];
          if (barTicks && (bars[0] !== lastBars.current[0] || bars[1] !== lastBars.current[1]))
            feedback.detent.selection();
          lastBars.current = bars;
          setRange([next[0], next[1]]);
        }}
        onValueCommit={(next) => {
          if (typeof next !== 'number') onValueCommit?.([next[0], next[1]]);
        }}
      >
        <View
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          className="flex-row items-end gap-0.5"
          // Bars follow the same direction switch as the track, so a bar always sits over its values.
          style={{ height: barHeight, direction: I18nManager.isRTL ? 'rtl' : 'ltr' }}
          testID={testID ? `${testID}-bars` : undefined}
        >
          {data.map((bucket, index) => {
            const bar = edges[index];
            return (
              <Bar
                key={index}
                height={(bucket / peak) * barHeight}
                inside={bar ? barInRange(bar, low, high) : false}
                motion={motion}
                testID={testID ? `${testID}-bar-${index}` : undefined}
              />
            );
          })}
        </View>
      </SliderEngine>
      {showCount ? (
        <View className="items-center">
          <SlotText
            text={text}
            wrap={false}
            motion={motion}
            textClassName="font-sans text-subheadline font-semibold"
            testID={testID ? `${testID}-count` : undefined}
          />
        </View>
      ) : null}
    </View>
  );
}

/** One bar: its height springs when the data changes (layout role); tinted inside the range. */
function Bar({
  height,
  inside,
  motion,
  testID,
}: {
  height: number;
  inside: boolean;
  motion?: MotionOverride;
  testID?: string;
}) {
  const animated = useMotionValue(height, 'layout', motion);
  const style = useAnimatedStyle(() => ({ height: Math.max(2, animated.get()) }));
  return (
    <Animated.View
      className={cn('flex-1 rounded-t-control', inside ? 'bg-primary' : 'bg-foreground/15')}
      style={style}
      testID={testID}
    />
  );
}
