// swipeui:text-reveal@1.1.0
import { useCallback, useEffect, useRef } from 'react';
import { scheduleOnRN } from 'react-native-worklets';
import { I18nManager, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, FadeOut } from 'react-native-reanimated';
import { Text } from '@/components/swipeui/ui/text';
import { segmentMotionText, requiresWholeText } from '@/components/swipeui/lib/text-segments';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
export type TextRevealProps = {
  /** Complete visible and spoken line. */
  text: string;
  /** Reveal words, characters or newline-delimited lines; shaped scripts always stay whole. @default 'word' */
  by?: 'word' | 'character' | 'line';
  /** Enter from below, above, or fade without travel. @default 'up' */
  direction?: 'up' | 'down' | 'none';
  /** Nonnegative milliseconds before the first segment. @default 0 */
  delay?: number;
  /** Called once after the last segment enters, including the reduced-motion fade. @default undefined */
  onRevealEnd?: () => void;
  /** Mount/reveal the line. @default true */
  visible?: boolean;
  /** Shared list/fade feel. */
  motion?: MotionOverride;
  /** Root classes. */
  className?: string;
  /** Text role classes. @default 'text-title-2' */
  textClassName?: string;
  /** Native layout escape hatch. */
  style?: StyleProp<ViewStyle>;
  /** Root ID. */
  testID?: string;
};
/** A short, staggered line; screen readers hear one complete sentence and joined scripts keep their shaping. */
export function TextReveal(props: TextRevealProps) {
  if (props.visible === false) return null;
  return (
    <RevealRun key={`${props.text}:${props.by}:${props.direction}:${props.delay}`} {...props} />
  );
}
function RevealRun({
  text,
  by = 'word',
  direction = 'up',
  delay = 0,
  onRevealEnd,
  motion: override,
  className,
  textClassName = 'text-title-2',
  style,
  testID,
}: TextRevealProps) {
  const motion = useMotion('list', override);
  const whole = requiresWholeText(
    by === 'line' ? text.replace(/\n/g, ' ') : text,
    I18nManager.isRTL,
  );
  const complete = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const finish = useCallback(() => {
    if (!mounted.current || complete.current) return;
    complete.current = true;
    onRevealEnd?.();
  }, [onRevealEnd]);
  const onEntered = useCallback(
    (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(finish);
    },
    [finish],
  );
  if (!Number.isFinite(delay) || delay < 0)
    throw new RangeError('TextReveal delay must be nonnegative and finite.');
  const parts = whole
    ? [text]
    : by === 'line'
      ? text.split('\n')
      : segmentMotionText(text, by, I18nManager.isRTL);
  const entrance =
    motion.reduced || whole || direction === 'none'
      ? FadeIn
      : direction === 'down'
        ? FadeInUp
        : FadeInDown;
  return (
    <View accessible accessibilityLabel={text} className={className} style={style} testID={testID}>
      <View
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        pointerEvents="none"
        className={by === 'line' ? 'w-full' : 'flex-row flex-wrap'}
        style={{ direction: whole ? undefined : 'ltr' }}
      >
        {(by === 'character' && !whole ? text.split(/(\s+)/).filter(Boolean) : parts).map(
          (group, groupIndex, groups) => {
            const offset =
              by === 'character' && !whole
                ? groups.slice(0, groupIndex).join('').length
                : groupIndex;
            const segments = by === 'character' && !whole ? Array.from(group) : [group];
            const children = segments.map((part, localIndex) => {
              const index = offset + localIndex;
              const entering = entrance
                .duration(
                  motion.reduced || whole || direction === 'none'
                    ? motion.fade.duration
                    : motion.spring.duration,
                )
                .easing(motion.timing.easing)
                .delay(
                  delay +
                    (motion.reduced || whole
                      ? 0
                      : Math.min(index * motion.stagger, motion.maxStagger)),
                );
              return (
                <RevealSegment
                  key={`${index}:${part}`}
                  part={part}
                  entering={entering}
                  last={index === parts.length - 1}
                  onEntered={onEntered}
                  exitDuration={motion.exit.duration}
                  testID={testID ? `${testID}-segment-${index}` : undefined}
                  textClassName={textClassName}
                />
              );
            });
            return by === 'character' && !whole ? (
              <View key={groupIndex} className="flex-row flex-wrap min-w-0 max-w-full">
                {children}
              </View>
            ) : (
              children
            );
          },
        )}
      </View>
    </View>
  );
}

/** The builder registers the callback for animation completion; it never invokes it during render. */
function RevealSegment({
  part,
  entering,
  last,
  onEntered,
  exitDuration,
  testID,
  textClassName,
}: {
  part: string;
  entering: ReturnType<typeof FadeIn.duration>;
  last: boolean;
  onEntered: (finished?: boolean) => void;
  exitDuration: number;
  testID?: string;
  textClassName: string;
}) {
  return (
    <Animated.View
      className="min-w-0 max-w-full"
      testID={testID}
      entering={last ? entering.withCallback(onEntered) : entering}
      exiting={FadeOut.duration(exitDuration)}
    >
      <Text className={cn(textClassName)}>{part || ' '}</Text>
    </Animated.View>
  );
}
