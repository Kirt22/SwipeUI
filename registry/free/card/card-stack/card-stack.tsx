// swipeui:card-stack@2.2.0
import { useCallback, useEffect, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import type { AccessibilityActionEvent, StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeOut, useSharedValue, withSpring } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { Button } from '@/components/swipeui/ui/button';
import type { ButtonProps, ButtonShape, ButtonVariant } from '@/components/swipeui/ui/button';
import { Text } from '@/components/swipeui/ui/text';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { CARD_STACK_LAYER, useCardStackCard } from '@/components/swipeui/card/use-card-stack';
import type { CardStackDirection, CardStackEntry } from '@/components/swipeui/card/use-card-stack';

export {
  CARD_STACK_LAYER,
  CARD_STACK_THROW_DISTANCE,
  CARD_STACK_THROW_VELOCITY,
  directionSign,
  useCardStackCard,
} from '@/components/swipeui/card/use-card-stack';
export type { CardStackDirection, CardStackEntry } from '@/components/swipeui/card/use-card-stack';

export type CardStackItem = {
  /** Stable unique identity. */
  id: string;
  /** What screen readers announce for the card. */
  label: string;
  /**
   * The card itself: any element, such as a Card, an InfoCard or your own view. It brings its own
   * surface; the deck adds none, and its buttons stay outside it.
   */
  content: ReactNode;
};

/** A deck button: throw toward the start (`pass`) or the end (`keep`), step back, or start over. */
export type CardStackAction = 'pass' | 'keep' | 'undo' | 'reset';

export type CardStackActionLabels = Record<CardStackAction, string>;

export const CARD_STACK_LABELS: CardStackActionLabels = {
  pass: 'Pass',
  keep: 'Keep',
  undo: 'Undo',
  reset: 'Reset',
};

const DEFAULT_ACTIONS: readonly CardStackAction[] = ['pass', 'keep', 'reset'];

export type CardStackProps = {
  /** The ordered deck; ids must be unique. */
  items: readonly CardStackItem[];
  /** How many cards have been thrown, from 0 to items.length. Pair with `onIndexChange`. */
  index?: number;
  /** The first position when uncontrolled. @default 0 */
  defaultIndex?: number;
  /** Called with the position someone asked for: a throw, Undo or Reset. */
  onIndexChange?: (index: number) => void;
  /** Called when a card is thrown, with its id and logical direction (`start` passes, `end` keeps). */
  onThrow?: (id: string, direction: CardStackDirection) => void;
  /** Called when Undo brings the last thrown card back. */
  onUndo?: (id: string) => void;
  /** Called when Reset sends the whole deck back. */
  onReset?: () => void;
  /**
   * The buttons centred under the stack, in order. Add `'undo'` to step back one card; pass `[]`
   * for no buttons. @default ['pass', 'keep', 'reset']
   */
  actions?: readonly CardStackAction[];
  /** Words on the buttons and in the screen-reader actions. @default CARD_STACK_LABELS */
  actionLabels?: Partial<CardStackActionLabels>;
  /** Button style, per button. @default 'outline' for every button */
  actionVariants?: Partial<Record<CardStackAction, ButtonVariant>>;
  /** Corner shape for the action row. @default 'preset' */
  actionShape?: ButtonShape;
  /** Optional button component for the action row. Receives the label, handler and disabled state. @default Button */
  actionButton?: ComponentType<ButtonProps>;
  /** How many cards show at once, the top one included. @default 3 */
  layers?: number;
  /** Let people swipe the top card away. The buttons work either way. @default true */
  swipeable?: boolean;
  /** Tilt the top card as it is dragged. @default true */
  tilt?: boolean;
  /** Message when every card has been thrown. @default 'No more cards' */
  emptyLabel?: string;
  /** Shown instead of `emptyLabel` when every card has been thrown. */
  empty?: ReactNode;
  /** Stops swipes, buttons and screen-reader actions. @default false */
  disabled?: boolean;
  /** A tap when a card is thrown, a tick for Undo and Reset. @default true */
  haptics?: boolean;
  /** Motion for the cards and buttons. @default the app's feel (smooth without a provider) */
  motion?: MotionOverride;
  /** Classes merged over the root, which holds the stack and the buttons. */
  className?: string;
  /** Native style escape hatch for the root. */
  style?: StyleProp<ViewStyle>;
  /**
   * Root identifier. Cards add `-card-<id>`, buttons `-pass`, `-keep`, `-undo` and `-reset`, and
   * the top card's swipe is `-pan`.
   */
  testID?: string;
};

type Departure = { id: string; direction: CardStackDirection };

/**
 * A swipeable stack of cards with layers showing beneath the top one. Swipe the top card toward
 * the end to keep it or the start to pass, or use the buttons centred below. Reset springs the
 * whole deck back with a stagger.
 *
 * @example
 * <CardStack items={trails.map((trail) => ({ id: trail.id, label: trail.name, content: <InfoCard title={trail.name} /> }))} />
 */
export function CardStack({
  items,
  index,
  defaultIndex = 0,
  onIndexChange,
  onThrow,
  onUndo,
  onReset,
  actions = DEFAULT_ACTIONS,
  actionLabels,
  actionVariants,
  actionShape,
  actionButton: ActionButton = Button,
  layers = 3,
  swipeable = true,
  tilt = true,
  emptyLabel = 'No more cards',
  empty,
  disabled = false,
  haptics = true,
  motion,
  className,
  style,
  testID,
}: CardStackProps) {
  const [position, setPosition] = useControllableState({
    value: index,
    defaultValue: defaultIndex,
    onChange: onIndexChange,
  });
  const count = Math.max(1, Math.floor(layers) || 1);
  const [width, setWidth] = useState(0);
  const [cardHeight, setCardHeight] = useState(0);
  const [history, setHistory] = useState<readonly { id: string; index: number }[]>([]);
  const [decisions, setDecisions] = useState<Readonly<Record<string, CardStackDirection>>>({});
  const [shown, setShown] = useState(position);
  const [departing, setDeparting] = useState<readonly Departure[]>([]);
  const [entries, setEntries] = useState<Readonly<Record<string, CardStackEntry>>>({});
  // The position a throw started from, checked on the next render: if a controlled deck didn't
  // move on, the throw was refused and the swiped card comes back.
  const [pending, setPending] = useState<number | null>(null);
  const [refusals, setRefusals] = useState(0);
  const list = useMotion('list', motion);
  const layout = useMotion('layout', motion);
  const lift = useSharedValue(0);
  const feedback = useHaptics(haptics);
  const labels = { ...CARD_STACK_LABELS, ...actionLabels };

  if (
    !Number.isInteger(position) ||
    position < 0 ||
    position > items.length ||
    new Set(items.map((item) => item.id)).size !== items.length
  )
    throw new RangeError('CardStack requires a valid position and unique item identifiers.');

  if (pending !== null) {
    setPending(null);
    if (position === pending) setRefusals((count) => count + 1);
  }

  // When the position moves, cards that were showing fly off, new back layers rise from behind,
  // and cards brought back by Undo or Reset fly in from the side they left, deepest first.
  if (position !== shown) {
    setShown(position);
    const before = new Set(items.slice(shown, shown + count).map((item) => item.id));
    const after = items.slice(position, position + count);
    if (position > shown) {
      const gone = items
        .slice(shown, position)
        .filter((item) => before.has(item.id))
        .map((item) => ({ id: item.id, direction: decisions[item.id] ?? 'end' }));
      setDeparting((current) => [
        ...current.filter((entry) => !gone.some((card) => card.id === entry.id)),
        ...gone,
      ]);
      setEntries(
        Object.fromEntries(
          after.filter((item) => !before.has(item.id)).map((item) => [item.id, { from: 'behind' }]),
        ),
      );
    } else {
      const back = new Set(items.slice(position, shown).map((item) => item.id));
      const returning = after.filter((item) => back.has(item.id));
      setDeparting((current) => current.filter((entry) => !back.has(entry.id)));
      setEntries(
        Object.fromEntries(
          returning.map((item, order) => [
            item.id,
            {
              from: decisions[item.id] ?? 'end',
              delay: Math.min((returning.length - 1 - order) * list.stagger, list.maxStagger),
            },
          ]),
        ),
      );
    }
  }

  // The next layers finish rising together with the card that replaced the thrown one.
  useEffect(() => {
    lift.set(withSpring(0, layout.spring));
  }, [position, lift, layout.spring]);

  const current = items[position];
  const last = history[history.length - 1];
  const canUndo =
    last !== undefined && last.index === position - 1 && items[last.index]?.id === last.id;
  const canReset = position > 0;

  const throwCard = (direction: CardStackDirection) => {
    if (disabled || !current) return;
    setHistory((entries) => [...entries, { id: current.id, index: position }]);
    setDecisions((all) => ({ ...all, [current.id]: direction }));
    setPending(position);
    setPosition(position + 1);
    feedback.impact();
    onThrow?.(current.id, direction);
  };
  const undo = () => {
    if (disabled || !canUndo || !last) return;
    setHistory((entries) => entries.slice(0, -1));
    setPosition(last.index);
    feedback.selection();
    onUndo?.(last.id);
  };
  const reset = () => {
    if (disabled || !canReset) return;
    setHistory([]);
    setPosition(0);
    feedback.selection();
    onReset?.();
  };
  const run: Record<CardStackAction, () => void> = {
    pass: () => throwCard('start'),
    keep: () => throwCard('end'),
    undo,
    reset,
  };
  const enabled: Record<CardStackAction, boolean> = {
    pass: !!current,
    keep: !!current,
    undo: canUndo,
    reset: canReset,
  };
  const onLeft = useCallback(
    (id: string) => setDeparting((entries) => entries.filter((entry) => entry.id !== id)),
    [],
  );

  const visible = items.slice(position, position + count);
  const away = new Map(departing.map((entry) => [entry.id, entry.direction]));
  // Cards render in deck order, which never changes, so no card view is ever moved (a move can
  // restart its animation); zIndex stacks them instead, with cards flying off on top.
  const rendered = items.filter((item) => visible.includes(item) || away.has(item.id));
  const peekSpace = CARD_STACK_LAYER.peek * (count - 1);
  const base = testID ?? 'card-stack';
  const card = (item: CardStackItem, depth: number, leaving?: CardStackDirection) => (
    <StackCard
      key={item.id}
      item={item}
      depth={depth}
      layers={count}
      leaving={leaving}
      entry={entries[item.id]}
      refusals={refusals}
      width={width}
      top={depth === 0 && !leaving}
      swipeable={swipeable && !disabled}
      actionable={!disabled}
      tilt={tilt}
      lift={lift}
      motion={motion}
      labels={labels}
      onThrow={throwCard}
      onLeft={onLeft}
      onMeasure={depth === 0 && !leaving ? setCardHeight : undefined}
      zIndex={leaving ? count + 1 : count - depth}
      testID={`${base}-card-${item.id}`}
      gestureTestID={depth === 0 && !leaving ? `${base}-pan` : `${base}-pan-${item.id}`}
    />
  );
  return (
    <View
      className={cn('w-full', className)}
      style={style}
      testID={testID}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <View style={{ minHeight: cardHeight + peekSpace, paddingBottom: peekSpace }}>
        {visible.length === 0 ? (
          <View className="flex-1 items-center justify-center p-4">
            {empty ?? (
              <Text
                accessibilityLiveRegion="polite"
                className="text-center text-muted-foreground"
                testID={`${base}-empty`}
              >
                {emptyLabel}
              </Text>
            )}
          </View>
        ) : null}
        {rendered.map((item) => {
          const depth = visible.indexOf(item);
          return depth < 0 ? card(item, 0, away.get(item.id)) : card(item, depth);
        })}
      </View>
      {actions.length > 0 ? (
        <View className="mt-4 flex-row flex-wrap justify-center gap-3">
          {actions.map((action) => (
            <ActionButton
              key={action}
              shape={actionShape}
              variant={actionVariants?.[action] ?? 'outline'}
              disabled={disabled || !enabled[action]}
              motion={motion}
              haptics={false}
              onPress={run[action]}
              testID={`${base}-${action}`}
            >
              {labels[action]}
            </ActionButton>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** One card in the stack. Only the top card can be dragged, touched or read. */
function StackCard({
  item,
  depth,
  layers,
  leaving,
  entry,
  refusals,
  width,
  top,
  swipeable,
  actionable,
  tilt,
  lift,
  motion,
  labels,
  onThrow,
  onLeft,
  onMeasure,
  zIndex,
  testID,
  gestureTestID,
}: {
  item: CardStackItem;
  depth: number;
  layers: number;
  leaving?: CardStackDirection;
  entry?: CardStackEntry;
  refusals: number;
  width: number;
  top: boolean;
  swipeable: boolean;
  /** Screen readers can pass or keep the top card. */
  actionable: boolean;
  tilt: boolean;
  lift: SharedValue<number>;
  motion?: MotionOverride;
  labels: CardStackActionLabels;
  onThrow: (direction: CardStackDirection) => void;
  onLeft: (id: string) => void;
  onMeasure?: (height: number) => void;
  zIndex: number;
  testID: string;
  gestureTestID: string;
}) {
  const exit = useMotion('layout', motion).exit;
  const animation = useCardStackCard({
    id: item.id,
    depth,
    layers,
    leaving,
    entry,
    refusals,
    width,
    draggable: top && swipeable && width > 0,
    tilt,
    lift,
    motion,
    onSwipe: onThrow,
    onLeft,
    onMeasure,
    gestureTestID,
  });
  // Swiping is pointer-only; screen readers pass or keep with actions on the card.
  const actions =
    top && actionable
      ? [
          { name: 'pass', label: labels.pass },
          { name: 'keep', label: labels.keep },
        ]
      : undefined;
  return (
    <GestureDetector gesture={animation.gesture}>
      <Animated.View
        exiting={FadeOut.duration(exit.duration)}
        pointerEvents={top ? 'auto' : 'none'}
        style={[!top && styles.layer, { zIndex }, animation.style]}
        onLayout={animation.onLayout}
        testID={testID}
      >
        <View
          accessible={top}
          accessibilityLabel={top ? item.label : undefined}
          accessibilityActions={actions}
          onAccessibilityAction={(event: AccessibilityActionEvent) => {
            if (!actions) return;
            if (event.nativeEvent.actionName === 'pass') onThrow('start');
            if (event.nativeEvent.actionName === 'keep') onThrow('end');
          }}
          accessibilityElementsHidden={!top}
          importantForAccessibility={top ? 'auto' : 'no-hide-descendants'}
        >
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {item.content}
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, left: 0, right: 0 },
});
