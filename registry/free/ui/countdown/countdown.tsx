// swipeui:countdown@3.1.0
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, AppState, Platform, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { Text } from '@/components/swipeui/ui/text';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { CountdownConfetti } from '@/components/swipeui/ui/countdown-confetti';
import { cn } from '@/components/swipeui/lib/cn';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
export type CountdownProps = {
  /** Clock, separated time units or total seconds. @default 'clock' */
  format?: 'clock' | 'units' | 'seconds';
  /** Plain numbers or elevated surfaces. @default 'plain' */
  appearance?: 'plain' | 'elevated';
  /** Number typography. @default 'mono' */
  numberStyle?: 'mono' | 'sans' | 'display';
  /** Caller numeral classes. @default undefined */
  numberTextClassName?: string;
  /** Translated unit labels. @default hours/minutes/seconds */
  unitLabels?: { hours: string; minutes: string; seconds: string };
  /** Absolute epoch milliseconds; never a decrementing duration. */
  endsAt: number;
  /** Invoked once for each distinct deadline, when first observed at or after zero. */
  onComplete?: () => void;
  /** Displayed at zero; legacy prop name retained. @default 'Complete' */
  liveLabel?: string;
  /** One confetti burst per deadline; respects reduced motion and visibility. @default true */
  confetti?: boolean;
  /** Optional live-state content. */
  liveContent?: ReactNode;
  /** Spoken timer purpose. @default 'Starts in' */
  label?: string;
  /** Shared rolling-number feel. */
  motion?: MotionOverride;
  /** Root classes. */
  className?: string;
  /** Native layout escape hatch. */
  style?: StyleProp<ViewStyle>;
  /** Root ID. */
  testID?: string;
};
/** A one-Hz business clock recalculates from its deadline after resume; decorative reels use UI motion. */
/** One unit; an elevated unit is its own card, glass under the Glass material. */
function CountdownCell({ elevated, children }: { elevated: boolean; children: ReactNode }) {
  const glass = useThemeSurface('card', 'rounded-card', elevated);
  return (
    <View
      className={cn(
        'relative items-center gap-2',
        elevated && 'min-w-16 rounded-card p-4 shadow-card',
        elevated && !glass && 'bg-card',
      )}
    >
      {glass}
      {children}
    </View>
  );
}

export function Countdown({
  endsAt,
  format = 'clock',
  appearance = 'plain',
  numberStyle = 'mono',
  numberTextClassName,
  unitLabels = { hours: 'Hours', minutes: 'Minutes', seconds: 'Seconds' },
  onComplete,
  liveLabel = 'Complete',
  confetti = true,
  liveContent,
  label = 'Starts in',
  motion,
  className,
  style,
  testID,
}: CountdownProps) {
  if (!Number.isFinite(endsAt))
    throw new RangeError('Countdown endsAt must be finite epoch milliseconds.');
  const [now, setNow] = useState(Date.now);
  const [celebration, setCelebration] = useState<number>();
  const callback = useRef(onComplete);
  const completed = useRef(new Set<number>());
  const announced = useRef(new Set<number>());
  useEffect(() => {
    callback.current = onComplete;
  }, [onComplete]);
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time >= endsAt && !completed.current.has(endsAt)) {
        completed.current.add(endsAt);
        setCelebration(endsAt);
        callback.current?.();
      }
    };
    const start = () => {
      tick();
      if (Date.now() < endsAt)
        timer = setInterval(() => {
          tick();
          if (Date.now() >= endsAt) {
            clearInterval(timer);
            timer = undefined;
          }
        }, 1000);
    };
    if (AppState.currentState === 'active') start();
    const subscription = AppState.addEventListener('change', (state) => {
      clearInterval(timer);
      timer = undefined;
      if (state === 'active') start();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [endsAt]);
  const seconds = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  useEffect(() => {
    if (seconds === 0 && !announced.current.has(endsAt)) {
      announced.current.add(endsAt);
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(liveLabel);
    }
  }, [seconds, endsAt, liveLabel]);
  const numberClasses = cn(
    'text-title-1 font-semibold',
    { mono: 'font-mono', sans: 'font-sans', display: 'font-display' }[numberStyle],
    numberTextClassName,
  );
  const text = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  return (
    <View className={cn('items-center', className)} style={style} testID={testID}>
      {seconds === 0 && confetti && celebration === endsAt ? (
        <CountdownConfetti
          key={endsAt}
          motion={motion}
          testID={testID ? `${testID}-confetti` : undefined}
        />
      ) : null}
      {seconds > 0 ? (
        <View
          accessible
          accessibilityRole="timer"
          accessibilityLabel={`${label} ${hours} hours, ${minutes} minutes, ${rest} seconds`}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            className="flex-row flex-wrap justify-center gap-3"
          >
            {(format === 'units'
              ? ([
                  [hours, unitLabels.hours],
                  [minutes, unitLabels.minutes],
                  [rest, unitLabels.seconds],
                ] as const)
              : ([[format === 'seconds' ? seconds : text, '']] as const)
            ).map(([number, caption], index) => (
              <CountdownCell key={index} elevated={appearance === 'elevated'}>
                <SlotText
                  text={
                    typeof number === 'number' && format !== 'seconds'
                      ? String(number).padStart(2, '0')
                      : String(number)
                  }
                  wrap={false}
                  motion={motion}
                  textClassName={numberClasses}
                />
                {caption ? (
                  <Text className="text-caption-1 text-muted-foreground">{caption}</Text>
                ) : null}
              </CountdownCell>
            ))}
          </View>
        </View>
      ) : (
        <View accessibilityLiveRegion="polite">
          {liveContent ?? <Text accessibilityRole="header">{liveLabel}</Text>}
        </View>
      )}
    </View>
  );
}
