// swipeui:time-of-day-card@1.1.0
import { useEffect, useState } from 'react';
import { AppState, I18nManager } from 'react-native';
import {
  cancelAnimation,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import type { TimeOfDayPeriod } from '@/components/swipeui/card/time-of-day-palette';

/** Local hours 05:00–11:59 are morning, 12:00–17:59 afternoon, all others night. */
export function getTimeOfDayPeriod(date: Date): TimeOfDayPeriod {
  if (!Number.isFinite(date.getTime()))
    throw new RangeError('TimeOfDayCard now must be a valid Date.');
  const hour = date.getHours();
  return hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 18 ? 'afternoon' : 'night';
}

/** Follow the device clock while auto is active; pause in the background and resync on return. */
export function useTimeOfDay(period: TimeOfDayPeriod | 'auto', now?: Date) {
  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    if (period !== 'auto' || now !== undefined) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    // Callback subscription owns state updates, including the initial foreground refresh.
    const subscription = AppState.addEventListener('change', (state) => {
      if (timer !== undefined) clearInterval(timer);
      timer = undefined;
      if (state === 'active') {
        setClock(new Date());
        timer = setInterval(() => setClock(new Date()), 60_000);
      }
    });
    const refresh = setTimeout(() => setClock(new Date()), 0);
    if (AppState.currentState === 'active') timer = setInterval(() => setClock(new Date()), 60_000);
    // No render-loop clock reads: explicit periods and supplied dates do not subscribe.

    return () => {
      clearTimeout(refresh);
      if (timer !== undefined) clearInterval(timer);
      subscription.remove();
    };
  }, [period, now]);
  return period === 'auto' ? getTimeOfDayPeriod(now ?? clock) : period;
}

const BODY = { morning: { x: 96, y: 188 }, afternoon: { x: 252, y: 44 }, night: { x: 304, y: 46 } };
/** Per-sky opacity and body position; all layers keep stable identities during interrupted changes. */
export function useTimeOfDaySky({
  layer,
  period,
  animated,
  crossFade,
  animateCelestial,
  drift,
  phase,
  motion: override,
}: {
  /** Stable sky identity. */
  layer: TimeOfDayPeriod;
  /** Selected resolved period. */
  period: TimeOfDayPeriod;
  /** Master motion switch. */
  animated: boolean;
  /** Fade between periods. */
  crossFade: boolean;
  /** Move the body to the new period position. */
  animateCelestial: boolean;
  /** Allow ambient haze translation. */
  drift: boolean;
  /** Shared ambient phase, stopped by lifecycle and reduced-motion handling. */
  phase: SharedValue<number>;
  /** Motion override. @default the app's feel */
  motion?: MotionOverride;
}) {
  const morph = useMotion('morph', override);
  const layout = useMotion('layout', override);
  const opacity = useSharedValue(layer === period ? 1 : 0);
  const x = useSharedValue(BODY[period].x);
  const y = useSharedValue(BODY[period].y);
  const { reduced, fade, timing } = morph;
  const { spring } = layout;
  useEffect(() => {
    const target = layer === period ? 1 : 0;
    opacity.set(
      animated && crossFade
        ? withTiming(target, { ...(reduced ? fade : timing), reduceMotion: ReduceMotion.Never })
        : target,
    );
    const targetX = BODY[period].x;
    const targetY = BODY[period].y;
    const travel = animated && animateCelestial && !reduced;
    x.set(travel ? withSpring(targetX, spring) : targetX);
    y.set(travel ? withSpring(targetY, spring) : targetY);
  }, [
    layer,
    period,
    animated,
    crossFade,
    animateCelestial,
    reduced,
    fade,
    timing,
    spring,
    opacity,
    x,
    y,
  ]);
  useEffect(
    () => () => {
      cancelAnimation(opacity);
      cancelAnimation(x);
      cancelAnimation(y);
    },
    [opacity, x, y],
  );
  const skyStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  const celestialProps = useAnimatedProps(() => ({ cx: x.get(), cy: y.get() }));
  const hazeStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: animated && drift && !reduced ? Math.sin(phase.get() * Math.PI * 2) * 12 : 0 },
      { scaleX: 1.1 },
    ],
  }));
  const mirror = I18nManager.isRTL ? -1 : 1;
  return { skyStyle, celestialProps, hazeStyle, mirror, reduced };
}
