// swipeui:tab-bar-core@1.8.0
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useEffect, useMemo, useReducer, useState, useSyncExternalStore } from 'react';
import type { ReactElement } from 'react';
import { AppState } from 'react-native';
import {
  SensorType,
  useAnimatedReaction,
  useAnimatedSensor,
  useSharedValue,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnUI } from 'react-native-worklets';

/*
 * Where "down" is, from the phone's gravity sensor.
 *
 * Read from react-native-reanimated 4.7.1's source (paths inside its package), since the sign of
 * each axis decides which way water runs:
 *
 * - Both platforms hand `useAnimatedSensor(SensorType.GRAVITY)` the gravity vector pointing toward
 *   the ground, in m/s², in the screen's frame: x toward the screen's right edge, y toward its top
 *   edge, z out of the screen toward the person holding it. A phone held upright reads about
 *   (0, -9.81, 0) and one lying face up about (0, 0, -9.81).
 *   - iOS (`apple/reanimated/apple/sensor/ReanimatedSensor.m`, lines 89-112) passes Core Motion's
 *     `CMDeviceMotion.gravity` times 9.81, unchanged. Core Motion's gravity points toward the
 *     ground in the device frame above.
 *   - Android (`android/src/main/java/com/swmansion/reanimated/sensor/ReanimatedSensorListener.kt`,
 *     lines 48-50) reads `Sensor.TYPE_GRAVITY` (`ReanimatedSensorType.kt`, line 10) and negates all
 *     three values. TYPE_GRAVITY reports the reaction to gravity, pointing away from the ground
 *     (+9.81 on y when upright), so after the negation Android agrees with iOS. Nothing here
 *     flips a sign per platform: Reanimated already did.
 *   - Note that y grows toward the top of the screen, the opposite of React Native's layout y.
 * - `adjustToInterfaceOrientation: true` (the default, `src/hook/useAnimatedSensor.ts` lines
 *   61-75 and 112-121) turns x and y into the current interface orientation's frame, so "upright"
 *   means upright for the screen as laid out, in landscape too. The orientation comes from the
 *   window scene on iOS (`ReanimatedSensor.m` lines 195-213) and `Display.getRotation()` on
 *   Android (`ReanimatedSensorListener.kt` lines 33-39); 90 is the phone turned a quarter
 *   anticlockwise on both.
 * - The rate: `interval` is milliseconds between readings. `'auto'` is the screen's refresh rate
 *   on iOS (`ReanimatedSensor.m` lines 13-17, up to 120 Hz) and every 8 ms on Android
 *   (`ReanimatedSensor.kt` lines 23 and 32), and every reading runs the reactions that depend on it
 *   on the UI thread (`Common/cpp/reanimated/AnimatedSensor/AnimatedSensorModule.cpp` line 59).
 *   Android requests the rate as a sampling period and also drops readings that come sooner
 *   (`ReanimatedSensorListener.kt` lines 26-30); iOS sets Core Motion's update interval.
 * - Reanimated keeps one gravity sensor per app, shared by every hook that asks for it with the
 *   same orientation setting, and it keeps the interval the first one asked for
 *   (`src/SensorContainer.ts` lines 16-60, `src/Sensor.ts` lines 45-63). It stops the sensor
 *   when the last one unregisters (`SensorContainer.ts` lines 62-72).
 * - A phone without the sensor (`isDeviceMotionAvailable` on iOS, no default TYPE_GRAVITY sensor
 *   on Android) never registers, and `isAvailable` is false. `useAnimatedSensor` sets
 *   `isAvailable` in its effect on a new object (`useAnimatedSensor.ts` lines 132-168), so it can
 *   only be read on a render after the one that mounted it.
 * - Reanimated doesn't pause sensors when the app leaves the foreground: nothing in its sensor
 *   code listens to the app's state (`AnimatedSensorModule.cpp` lines 67-78; Android's
 *   `ReanimatedModule.kt` lines 26-32 pause only its frame callbacks). This hook stops the
 *   sensor itself.
 * - Neither platform asks for a permission for this sensor: Reanimated's Android manifest adds
 *   none, and Android only needs `HIGH_SAMPLING_RATE_SENSORS` above 200 Hz; this hook reads at
 *   about 30 Hz.
 */

/** Half a degree, in radians: the smallest change published by default. */
const DEAD_ZONE = Math.PI / 360;
/** How much of the last value each reading keeps by default. */
const SMOOTHING = 0.5;
/** Milliseconds between readings by default: about 30 a second. */
const INTERVAL = 33;
/** Below this share of gravity in the screen's plane the lean is noise and holds still. */
const FLAT = 0.1;
/** Over this much more share the lean comes back to following in full. */
const FLAT_RAMP = 0.15;
/** Anything weaker than this, in m/s², isn't a gravity reading (an unread sensor reads 0, 0, 0). */
const MIN_GRAVITY = 1;
const TURN = Math.PI * 2;

/** One gravity reading as a tilt: where down points in the screen's plane, and how much of it. */
export type TabBarTiltReading = {
  /**
   * Radians from the screen's straight down to gravity's direction in the screen's plane:
   * 0 when the phone is upright, positive when the screen's right edge is lower (things slide
   * toward the right edge), negative for the left. A single reading lies in (-π, π]; the hook's
   * published lean is continuous instead (see `TabBarTilt.lean`).
   */
  lean: number;
  /**
   * How much of gravity lies in the screen's plane, 0 to 1: 1 upright or on its side, 0 lying
   * flat, face up or face down.
   */
  planar: number;
};

/** The smoothed tilt a reader keeps between readings. */
export type TabBarTiltFilter = TabBarTiltReading & {
  /** False until the first reading. */
  ready: boolean;
};

function clamp(value: number, min: number, max: number): number {
  'worklet';
  return value < min ? min : value > max ? max : value;
}

function finite(value: number, fallback: number): number {
  'worklet';
  return Number.isFinite(value) ? value : fallback;
}

/**
 * An angle brought into (-π, π]: the same direction, the short way round from 0.
 * A non-finite angle gives 0.
 */
export function tabBarTiltWrap(angle: number): number {
  'worklet';
  if (!Number.isFinite(angle)) return 0;
  const turned = (Math.PI - angle) % TURN;
  return Math.PI - (turned < 0 ? turned + TURN : turned);
}

/**
 * `angle`, moved by whole turns to lie within half a turn of `from`, so a spring chasing it from
 * `from` takes the short way round. For a consumer that keeps its own angle.
 */
export function tabBarTiltToward(angle: number, from: number): number {
  'worklet';
  const at = finite(from, 0);
  return at + tabBarTiltWrap(finite(angle, at) - at);
}

/**
 * The pull of gravity along the screen's width, as a share of gravity: `sin(lean) * planar`.
 * Positive toward the right edge, 1 with the right edge straight down, 0 lying flat or upright.
 * It changes smoothly everywhere, upside down included, so it suits anything that slides.
 */
export function tabBarTiltSlide(lean: number, planar: number): number {
  'worklet';
  return Math.sin(finite(lean, 0)) * clamp(finite(planar, 0), 0, 1);
}

/**
 * A gravity reading as `useAnimatedSensor(SensorType.GRAVITY)` reports it (any units, pointing
 * toward the ground, x to the screen's right, y to its top, z out of the screen) as a tilt.
 * Null when the reading isn't one: not finite, or too weak to be gravity.
 */
export function tabBarTiltFromGravity(x: number, y: number, z: number): TabBarTiltReading | null {
  'worklet';
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  const whole = Math.sqrt(x * x + y * y + z * z);
  if (!(whole >= MIN_GRAVITY)) return null;
  const across = Math.sqrt(x * x + y * y);
  // Down is -y on the screen: the angle from (0, -1) to (x, y), positive toward +x.
  const lean = across > 0 ? Math.atan2(x, -y) : 0;
  return { lean: finite(lean, 0), planar: clamp(across / whole, 0, 1) };
}

/**
 * One smoothing step. Each reading moves the filter `1 - smoothing` of the way to it (all the way
 * on the first). The lean moves the short way round, so it runs on past ±π instead of jumping a
 * turn; and the flatter the phone lies the less it follows, holding still below a tenth of
 * gravity in the screen's plane, where its direction is only noise.
 */
export function tabBarTiltSmooth(
  filter: TabBarTiltFilter,
  reading: TabBarTiltReading,
  smoothing: number,
): TabBarTiltFilter {
  'worklet';
  const keep = filter.ready ? clamp(finite(smoothing, SMOOTHING), 0, 0.95) : 0;
  const from = { lean: finite(filter.lean, 0), planar: clamp(finite(filter.planar, 1), 0, 1) };
  const sure = clamp((finite(reading.planar, 0) - FLAT) / FLAT_RAMP, 0, 1);
  const turn = tabBarTiltWrap(finite(reading.lean, from.lean) - from.lean);
  const planar =
    from.planar + (clamp(finite(reading.planar, from.planar), 0, 1) - from.planar) * (1 - keep);
  return {
    lean: finite(from.lean + turn * (1 - keep) * sure, from.lean),
    planar: clamp(finite(planar, from.planar), 0, 1),
    ready: true,
  };
}

/**
 * What to publish after a reading: each of `next`'s lean and planar that moved more than
 * `deadZone` from `shown` (radians for the lean, the same number as a share for planar), the
 * shown value for the other. Returns `shown` itself when neither moved, so a phone lying still
 * publishes nothing.
 */
export function tabBarTiltPublish(
  next: TabBarTiltReading,
  shown: TabBarTiltReading,
  deadZone: number,
): TabBarTiltReading {
  'worklet';
  const zone = Math.max(0, finite(deadZone, DEAD_ZONE));
  const lean = Math.abs(next.lean - shown.lean) > zone ? next.lean : shown.lean;
  const planar = Math.abs(next.planar - shown.planar) > zone ? next.planar : shown.planar;
  if (lean === shown.lean && planar === shown.planar) return shown;
  return { lean: finite(lean, shown.lean), planar: clamp(finite(planar, shown.planar), 0, 1) };
}

export type UseTabBarTiltOptions = {
  /**
   * Read the phone's tilt. False registers no sensor at all and rests the tilt upright.
   * @default true
   */
  enabled?: boolean;
  /**
   * The smallest change published, in radians of lean and as a share for planar. A phone lying
   * still publishes nothing, so a bar's frame clock can rest.
   * @default Math.PI / 360 (half a degree)
   */
  deadZone?: number;
  /**
   * How much of the last value each reading keeps, from 0 (none) to 0.95. A little smoothing
   * hides the sensor's jitter; the bar's own springs do the rest.
   * @default 0.5
   */
  smoothing?: number;
  /**
   * Milliseconds between sensor readings. About 30 a second is plenty for a bar that springs
   * toward the tilt, and each reading costs a pass of the reactions that depend on it, so a
   * faster rate spends battery on nothing visible. Reanimated keeps the interval of the first
   * gravity sensor the app asked for.
   * @default 33
   */
  interval?: number;
  /** Local motion override; a feel of `'none'`, like Reduce Motion, turns the tilt off. */
  motion?: MotionOverride;
};

/** What `useTabBarTilt` returns. */
export type TabBarTilt = {
  /**
   * Where down points in the screen's plane, in radians, on the UI thread: 0 upright for the
   * screen as laid out, positive when its right edge is lower (things slide toward the right
   * edge), whatever the layout direction. It's continuous: turning the phone past upside down
   * carries on past ±π rather than jumping a turn, so a spring chasing it never goes the long way
   * round (`tabBarTiltWrap` brings it back into (-π, π]). Lying flat it holds its last direction.
   * At rest it's 0, or the whole turn nearest the last lean.
   */
  lean: SharedValue<number>;
  /**
   * How much of gravity lies in the screen's plane, 0 to 1, on the UI thread: 1 upright or on its
   * side, falling to 0 as the phone lies flat, face up or face down. Scale the effect by it so it
   * fades out smoothly as the phone is laid down. At rest it's 1.
   */
  planar: SharedValue<number>;
  /** Whether the sensor is being read now: enabled, motion allowed, the app in front, a sensor present. */
  active: boolean;
  /** Whether the phone has a gravity sensor: null until known. Without one the tilt rests. */
  available: boolean | null;
  /** The sensor's owner. Render it anywhere inside the bar: it draws nothing. Null while inactive. */
  sensor: ReactElement | null;
};

/** The app's state, so the sensor stops while the app isn't in front. */
function subscribeAppState(change: () => void) {
  const subscription = AppState.addEventListener('change', change);
  return () => subscription.remove();
}
const appState = (): unknown => AppState.currentState;

type ReaderProps = {
  lean: SharedValue<number>;
  planar: SharedValue<number>;
  interval: number;
  deadZone: number;
  smoothing: number;
  onAvailable: (available: boolean) => void;
};

const UNREAD: TabBarTiltFilter = { lean: 0, planar: 1, ready: false };

/** Mounted only while the tilt is read, so mounting registers the sensor and unmounting stops it. */
function TabBarTiltReader({
  lean,
  planar,
  interval,
  deadZone,
  smoothing,
  onAvailable,
}: ReaderProps) {
  const gravity = useAnimatedSensor(SensorType.GRAVITY, {
    interval,
    adjustToInterfaceOrientation: true,
  });
  // `isAvailable` is set in useAnimatedSensor's own effect, on a new object: render once more to
  // read it.
  const [renders, rendered] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    rendered();
  }, []);
  const known = renders > 0 ? gravity.isAvailable : null;
  useEffect(() => {
    if (known !== null) onAvailable(known);
  }, [known, onAvailable]);

  const reading = gravity.sensor;
  const filter = useSharedValue<TabBarTiltFilter>(UNREAD);
  useAnimatedReaction(
    () => reading.get(),
    (raw) => {
      const tilt = tabBarTiltFromGravity(raw.x, raw.y, raw.z);
      if (tilt === null) return;
      const before = filter.get();
      const shown = { lean: lean.get(), planar: planar.get() };
      // The first reading starts from what's published, so the lean carries on from there.
      const next = tabBarTiltSmooth(
        before.ready ? before : { ...shown, ready: false },
        tilt,
        smoothing,
      );
      filter.set(next);
      const out = tabBarTiltPublish(next, shown, deadZone);
      if (out.lean !== shown.lean) lean.set(out.lean);
      if (out.planar !== shown.planar) planar.set(out.planar);
    },
    [reading, filter, lean, planar, smoothing, deadZone],
  );
  return null;
}

/**
 * The phone's tilt for a bar that answers to gravity: where down points in the screen's plane
 * (`lean`) and how much of gravity lies in it (`planar`), as UI-thread shared values that change
 * only when the phone moves. Bars use it for water that runs downhill or icons that hang.
 *
 * Render `sensor` inside the bar. The sensor runs only while it's wanted: not when `enabled` is
 * false, Reduce Motion is on, the app isn't in front or the phone has no gravity sensor. Off, the
 * tilt rests upright (`lean` 0, `planar` 1); while the app is away it holds its last value. No
 * permission or manifest entry is needed. iOS reads Core Motion's device motion and Android its
 * gravity sensor; a simulator without one reports `available` false. A bar that's hidden, for
 * example under a pushed screen, can pass `enabled: false` to stop the sensor too.
 *
 * Read `lean` and `planar` in your own worklet: destructure them rather than capturing the whole
 * object, which carries the sensor element.
 * @example
 * const tilt = useTabBarTilt({ enabled: tiltProp });
 * const { lean, planar } = tilt;
 * // Wake a resting frame clock when the phone moves.
 * useAnimatedReaction(
 *   () => ({ lean: lean.get(), planar: planar.get() }),
 *   (now, before) => {
 *     if (before !== null && asleep.get()) {
 *       asleep.set(false);
 *       scheduleOnRN(start);
 *     }
 *   },
 *   [lean, planar, asleep, start],
 * );
 * return <View>{tilt.sensor}{...}</View>;
 */
export function useTabBarTilt(options: UseTabBarTiltOptions = {}): TabBarTilt {
  const { enabled = true, motion } = options;
  const interval =
    Number.isFinite(options.interval) && (options.interval ?? 0) >= 1
      ? Math.round(options.interval ?? INTERVAL)
      : INTERVAL;
  const deadZone = Math.max(0, finite(options.deadZone ?? DEAD_ZONE, DEAD_ZONE));
  const smoothing = clamp(finite(options.smoothing ?? SMOOTHING, SMOOTHING), 0, 0.95);
  const { reduced } = useMotion('layout', motion);
  const state = useSyncExternalStore(subscribeAppState, appState, appState);
  const awake = state !== 'background' && state !== 'inactive';
  const lean = useSharedValue(0);
  const planar = useSharedValue(1);
  const [available, setAvailable] = useState<boolean | null>(null);

  const wanted = enabled && !reduced;
  const active = wanted && awake && available !== false;

  // Off or without a sensor, the tilt rests upright; the nearest whole turn, so nothing spins back.
  useEffect(() => {
    if (wanted && available !== false) return;
    scheduleOnUI(() => {
      'worklet';
      const at = lean.get();
      const upright = tabBarTiltToward(0, at);
      if (upright !== at) lean.set(upright);
      if (planar.get() !== 1) planar.set(1);
    });
  }, [wanted, available, lean, planar]);

  const sensor = useMemo(
    () =>
      active ? (
        <TabBarTiltReader
          lean={lean}
          planar={planar}
          interval={interval}
          deadZone={deadZone}
          smoothing={smoothing}
          onAvailable={setAvailable}
        />
      ) : null,
    [active, lean, planar, interval, deadZone, smoothing],
  );

  return useMemo(
    () => ({ lean, planar, active, available, sensor }),
    [lean, planar, active, available, sensor],
  );
}
