// swipeui:island-core@1.0.0
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { I18nManager, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue, WithTimingConfig } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';
import { Text } from '@/components/swipeui/ui/text';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useIslandContext } from '@/components/swipeui/lib/island-context';
import { useIslandMotion } from '@/components/swipeui/lib/island-motion';
import { digitRows } from '@/components/swipeui/lib/island-digits-rows';
import type { DigitGlyph, DigitRow } from '@/components/swipeui/lib/island-digits-rows';

export type IslandDigitsProps = {
  /** The whole number, or a word in its place: "64%", "1:05", "Done". */
  text: string;
  /** Text classes: the size, the weight. @default 'text-footnote font-semibold' */
  className?: string;
  /** A size of your own in points, for a number larger than any text class. @default the class's */
  size?: number;
  /** Another colour than the foreground's. */
  color?: string;
  /**
   * Where a number that changes its length holds on: its middle, as beside the island, or the start of
   * the line, for one in a panel with words after it.
   * @default 'center'
   */
  align?: 'center' | 'start';
  /** Which way new digits come: from below, as for a number that grows, or from above. @default true */
  up?: boolean;
  /** The feel of the roll. @default the provider's */
  motion?: MotionOverride;
  testID?: string;
};

const DIGITS = {
  /** The roll takes this share of the `number` role, so that one is over before the next. */
  roll: 0.4,
  /** How far a digit comes from, in points, and the least of it as a share of a size of your own. */
  reach: 9,
  share: 0.4,
  /** How many changes it may be behind before it skips to the last one. */
  behind: 3,
  /** The height of a line at a size of your own, as a share of it. */
  leading: 1.15,
} as const;
/**
 * Rolls on to a change. A number that changes faster than it rolls would fall ever further behind, with
 * nothing to read: then the last one stands there whole, and the next one rolls from it.
 */
function rollTo(turn: SharedValue<number>, to: number, timing: WithTimingConfig) {
  'worklet';
  if (turn.get() < to - DIGITS.behind) turn.set(to - 1);
  turn.set(withTiming(to, timing));
}

/** Digits stand in the order they are written in, in every language. */
const LTR = { direction: 'ltr' } as const;

/**
 * A number on the island. Only the digits that change roll, and a word takes the place of a number as
 * a whole. It keeps to one line and to the size it is given. With Reduce Motion it fades instead.
 */
export function IslandDigits({
  text,
  className,
  size,
  color,
  align = 'center',
  up = true,
  motion: override,
  testID,
}: IslandDigitsProps): ReactElement {
  const island = useIslandContext('IslandDigits');
  const { timing } = useMotion('number', override ?? island.motion);
  const { fade, reduced } = useIslandMotion(override ?? island.motion);
  const [state, setState] = useState(() => digitRows(undefined, text));
  if (state.text !== text) setState(digitRows(state, text));
  // It only ever counts on: each glyph knows the count it came with, and the one it goes with.
  const turn = useSharedValue(state.turn);
  const { duration, easing } = timing;
  useEffect(() => {
    scheduleOnUI(
      rollTo,
      turn,
      state.turn,
      reduced ? fade : { duration: duration * DIGITS.roll, easing },
    );
  }, [turn, state.turn, reduced, fade, duration, easing]);
  useEffect(() => () => cancelAnimation(turn), [turn]);

  const reach = Math.max(DIGITS.reach, (size ?? 0) * DIGITS.share);
  const way = reduced ? 0 : up ? reach : -reach;
  const glyph = ({ id, text: own, born, died }: DigitGlyph, over: boolean) => (
    <Glyph key={id} born={born} died={died} turn={turn} way={way} over={over}>
      <Text
        className={className ? `font-sans ${className}` : 'font-sans text-footnote font-semibold'}
        numberOfLines={1}
        style={[
          styles.even,
          size ? { fontSize: size, lineHeight: size * DIGITS.leading } : undefined,
          color ? { color } : undefined,
        ]}
      >
        {own}
      </Text>
    </Glyph>
  );
  const start = align === 'start' && (I18nManager.isRTL ? styles.right : styles.left);
  const row = ({ id, died, slots }: DigitRow) => (
    <View key={id} style={[styles.row, LTR, start, died === undefined ? undefined : styles.over]}>
      {slots.map((glyphs, slot) => (
        <View key={slot}>{glyphs.map((own, i) => glyph(own, i < glyphs.length - 1))}</View>
      ))}
    </View>
  );
  return (
    <View accessible={text.trim() !== ''} accessibilityLabel={text} testID={testID}>
      {state.rows.map(row)}
    </View>
  );
}

function Glyph({
  born,
  died = Infinity,
  turn,
  way,
  over,
  children,
}: Pick<DigitGlyph, 'born' | 'died'> & {
  turn: SharedValue<number>;
  way: number;
  /** One that is leaving lies over the one that comes, and takes no room. */
  over: boolean;
  children: ReactElement;
}) {
  // No number may be infinite on its way to the UI thread's styles.
  const until = Number.isFinite(died) ? died : -1;
  const rolled = useAnimatedStyle(() => {
    const now = turn.get();
    const come = Math.min(Math.max(now - born + 1, 0), 1);
    const gone = until < 0 ? 0 : Math.min(Math.max(now - until + 1, 0), 1);
    return {
      opacity: come * (1 - gone),
      transform: [{ translateY: way * (1 - come) - way * gone }],
    };
  });
  return <Animated.View style={[over ? styles.over : undefined, rolled]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center' },
  // The digits run from left to right in every language, so the line's start is on one side or the other.
  left: { justifyContent: 'flex-start' },
  right: { justifyContent: 'flex-end' },
  over: { ...StyleSheet.absoluteFill, alignItems: 'center' },
  even: { fontVariant: ['tabular-nums'] },
});
