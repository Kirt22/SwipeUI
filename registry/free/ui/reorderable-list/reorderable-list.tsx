// swipeui:reorderable-list@2.2.0
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AppState, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { LinearTransition, useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useReorderableRow } from '@/components/swipeui/ui/use-reorderable-row';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
export type ReorderableListItem = {
  /** Stable unique identity. */ id: string;
  /** Spoken row name. */ label: string;
  /** Non-interactive content; movement buttons remain separate. */ content: ReactNode;
};
export type ReorderableListProps = {
  /** Optional tap alternative on the drag handle; the caller can open a position chooser. */ onHandlePress?: (
    id: string,
  ) => void;
  /** Where dragging begins. @default 'handle' */ dragActivation?: 'handle' | 'row';
  /** Keep single-tap movement alternatives visible. @default true */ showMoveControls?: boolean;
  /** Scale the lifted row slightly. @default true */ liftFeedback?: boolean;
  /** Animate neighbouring rows and accepted order changes. @default true */ animateReorder?: boolean;
  /** Hold delay before dragging, in milliseconds. @default 250 */ longPressDelay?: number;
  /** Text overrides; movement entries override legacy moveLabels. */ messages?: {
    empty?: string;
    moveUp?: string;
    moveDown?: string;
    reorder?: (label: string) => string;
  };
  /** Ordered rows; the caller must accept order changes to update the display. */ items: readonly ReorderableListItem[];
  /** Reports a complete ordered identifier list after an accepted movement. */ onOrderChange: (
    ids: readonly string[],
  ) => void;
  /** Disable dragging and movement actions. */ disabled?: boolean;
  /** Localized up/down labels. @default ['Move up', 'Move down'] */ moveLabels?: readonly [
    string,
    string,
  ];
  /** Drop feedback. */ haptics?: boolean;
  /** Shared drag/reflow motion. */ motion?: MotionOverride;
  /** Root classes. */ className?: string;
  /** Root layout escape hatch. */ style?: StyleProp<ViewStyle>;
  /** Root identifier. */ testID?: string;
};
type RowProps = {
  onHandlePress?: (id: string) => void;
  handleLabel: string;
  dragActivation: 'handle' | 'row';
  showMoveControls: boolean;
  liftFeedback: boolean;
  animateReorder: boolean;
  longPressDelay: number;
  item: ReorderableListItem;
  index: number;
  count: number;
  offsets: SharedValue<number[]>;
  heights: SharedValue<number[]>;
  active: SharedValue<number>;
  target: SharedValue<number>;
  translation: SharedValue<number>;
  onMeasure: (id: string, height: number) => void;
  onDrop: (id: string, target: number) => void;
  disabled?: boolean;
  dragDisabled?: boolean;
  labels: readonly [string, string];
  motion?: MotionOverride;
  testID?: string;
};
function ReorderableRow({
  onHandlePress,
  handleLabel,
  dragActivation,
  showMoveControls,
  liftFeedback,
  animateReorder,
  longPressDelay,
  item,
  index,
  count,
  offsets,
  heights,
  active,
  target,
  translation,
  onMeasure,
  onDrop,
  disabled,
  dragDisabled,
  labels,
  motion: override,
  testID,
}: RowProps) {
  const glass = useThemeSurface('card', 'rounded-control');
  const drag = useReorderableRow({
    id: item.id,
    index,
    offsets,
    heights,
    active,
    target,
    translation,
    disabled: disabled || dragDisabled,
    longPressDelay,
    liftFeedback,
    animateReorder,
    onDrop,
    motion: override,
    testID: testID ? `${testID}-${item.id}-pan` : undefined,
  });
  const motion = useMotion('list', override);
  const layout = LinearTransition.springify()
    .duration(motion.spring.duration)
    .dampingRatio(motion.spring.dampingRatio);
  const bars = (
    <>
      <View className="h-0.5 w-3 rounded-full bg-muted-foreground" />
      <View className="h-0.5 w-3 rounded-full bg-muted-foreground" />
      <View className="h-0.5 w-3 rounded-full bg-muted-foreground" />
    </>
  );
  const handle = onHandlePress ? (
    <Pressable
      disabled={disabled || dragDisabled}
      haptics={false}
      motion={override}
      accessibilityLabel={handleLabel}
      onPress={() => onHandlePress(item.id)}
      className="min-h-11 min-w-11 items-center justify-center gap-1 active:bg-foreground/5"
      testID={testID ? `${testID}-${item.id}-handle` : undefined}
    >
      {bars}
    </Pressable>
  ) : (
    <View
      className="min-h-11 min-w-11 items-center justify-center gap-1"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID ? `${testID}-${item.id}-handle` : undefined}
    >
      {bars}
    </View>
  );
  const row = (
    <Animated.View
      layout={animateReorder && !motion.reduced ? layout : undefined}
      onLayout={(e) => onMeasure(item.id, e.nativeEvent.layout.height)}
      style={drag.style}
      className={`relative flex-row items-center gap-1 rounded-control px-1 py-2 ${glass ? '' : 'bg-card'}`}
      testID={testID ? `${testID}-${item.id}` : undefined}
    >
      {glass}
      <View
        accessible
        className="min-w-0 flex-1 px-2"
        accessibilityLabel={item.label}
        accessibilityState={{ disabled: Boolean(disabled) }}
        accessibilityActions={[
          { name: 'increment', label: labels[1] },
          { name: 'decrement', label: labels[0] },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment') onDrop(item.id, index + 1);
          if (e.nativeEvent.actionName === 'decrement') onDrop(item.id, index - 1);
        }}
      >
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {item.content}
        </View>
      </View>
      {showMoveControls ? (
        <View className="flex-row">
          <Pressable
            disabled={disabled || index === 0}
            haptics={false}
            motion={override}
            accessibilityLabel={`${labels[0]}: ${item.label}`}
            onPress={() => onDrop(item.id, index - 1)}
            className="items-center justify-center active:bg-foreground/5"
          >
            <View
              className="size-1.5 rotate-225 border-b-2 border-r-2 border-muted-foreground"
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          </Pressable>
          <Pressable
            disabled={disabled || index === count - 1}
            haptics={false}
            motion={override}
            accessibilityLabel={`${labels[1]}: ${item.label}`}
            onPress={() => onDrop(item.id, index + 1)}
            className="items-center justify-center active:bg-foreground/5"
          >
            <View
              className="size-1.5 rotate-45 border-b-2 border-r-2 border-muted-foreground"
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          </Pressable>
        </View>
      ) : null}
      {dragActivation === 'handle' ? (
        <GestureDetector gesture={drag.gesture}>{handle}</GestureDetector>
      ) : (
        handle
      )}
    </Animated.View>
  );
  return dragActivation === 'row' ? (
    <GestureDetector gesture={drag.gesture}>{row}</GestureDetector>
  ) : (
    row
  );
}
/** Variable-height reordering for bounded collections; parent owns scrolling, without edge autoscroll. */
export function ReorderableList({
  onHandlePress,
  dragActivation = 'handle',
  showMoveControls = true,
  liftFeedback = true,
  animateReorder = true,
  longPressDelay = 250,
  messages,
  items,
  onOrderChange,
  disabled,
  moveLabels = ['Move up', 'Move down'],
  haptics,
  motion,
  className,
  style,
  testID,
}: ReorderableListProps) {
  const [measurements, setMeasurements] = useState<Record<string, number>>({});
  const offsets = useSharedValue<number[]>([]);
  const heights = useSharedValue<number[]>([]);
  const active = useSharedValue(-1);
  const target = useSharedValue(-1);
  const translation = useSharedValue(0);
  const feedback = useHaptics(haptics);
  const ids = items.map((item) => item.id);
  if (!Number.isFinite(longPressDelay) || longPressDelay < 0 || new Set(ids).size !== ids.length)
    throw new RangeError('ReorderableList requires unique identities.');
  const signature = JSON.stringify(ids);
  useEffect(() => {
    let total = 0;
    const order = JSON.parse(signature) as string[];
    heights.set(order.map((id) => measurements[id] ?? 0));
    offsets.set(
      order.map((id) => {
        const start = total;
        total += measurements[id] ?? 0;
        return start;
      }),
    );
    active.set(-1);
    target.set(-1);
    translation.set(0);
  }, [signature, measurements, offsets, heights, active, target, translation, disabled]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        active.set(-1);
        target.set(-1);
        translation.set(0);
      }
    });
    return () => sub.remove();
  }, [active, target, translation]);
  const measure = useCallback(
    (id: string, height: number) =>
      setMeasurements((current) =>
        current[id] === height ? current : { ...current, [id]: height },
      ),
    [],
  );
  const drop = useCallback(
    (id: string, next: number) => {
      const current = items.findIndex((item) => item.id === id);
      if (disabled || current < 0 || next < 0 || next >= items.length || current === next) return;
      const order = items.map((item) => item.id);
      order.splice(current, 1);
      order.splice(next, 0, id);
      feedback.selection();
      onOrderChange(order);
    },
    [items, disabled, feedback, onOrderChange],
  );
  return (
    <View className={className} style={style} testID={testID}>
      {items.length ? (
        items.map((item, index) => (
          <ReorderableRow
            onHandlePress={onHandlePress}
            handleLabel={messages?.reorder?.(item.label) ?? `Reorder ${item.label}`}
            dragActivation={dragActivation}
            showMoveControls={showMoveControls}
            liftFeedback={liftFeedback}
            animateReorder={animateReorder}
            longPressDelay={longPressDelay}
            key={item.id}
            item={item}
            index={index}
            count={items.length}
            offsets={offsets}
            heights={heights}
            active={active}
            target={target}
            translation={translation}
            onMeasure={measure}
            onDrop={drop}
            disabled={disabled}
            dragDisabled={!items.every((row) => (measurements[row.id] ?? 0) > 0)}
            labels={[messages?.moveUp ?? moveLabels[0], messages?.moveDown ?? moveLabels[1]]}
            motion={motion}
            testID={testID}
          />
        ))
      ) : (
        <Text className="p-4 text-subheadline text-muted-foreground">
          {messages?.empty ?? 'No items'}
        </Text>
      )}
    </View>
  );
}
