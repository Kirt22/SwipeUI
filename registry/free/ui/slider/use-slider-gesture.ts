// swipeui:slider@2.1.1
import { useEffect, useMemo, useRef, useState } from 'react';
import { I18nManager } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';

/** Worklet-safe quantization; decimal steps do not accumulate floating-point drift. */
export function snapSlider(value: number, min: number, max: number, step: number) {
  'worklet';
  return Math.max(
    min,
    Math.min(max, Number((min + Math.round((value - min) / step) * step).toPrecision(12))),
  );
}

/** Fine-scrub bands: every 48pt the finger moves away from the track halves the rate. */
export const SCRUB_BAND = 48;
/** The rate for a band: 1, ½, ¼, ⅛. */
export function scrubRate(band: number) {
  'worklet';
  return 1 / 2 ** Math.max(0, Math.min(3, band));
}
/** The band for a finger `distance` points away from the track's centre line. */
export function scrubBand(distance: number) {
  'worklet';
  return Math.max(0, Math.min(3, Math.floor(Math.abs(distance) / SCRUB_BAND)));
}

/** How far ahead a released fling lands, in seconds of its velocity. */
export const MOMENTUM_TIME = 0.12;
/** Where a fling released at `velocity` (points per second) comes to rest, snapped and clamped. */
export function projectMomentum(
  value: number,
  velocity: number,
  width: number,
  min: number,
  max: number,
  step: number,
  rate = 1,
) {
  'worklet';
  if (width <= 0) return snapSlider(value, min, max, step);
  const travel = (velocity * MOMENTUM_TIME * rate * (max - min)) / width;
  return snapSlider(value + travel, min, max, step);
}

/**
 * Rubber-band past an end: `limit · (1 − 1 / (d / limit + 1))`, so the first points follow the
 * finger and further ones barely move.
 */
export function rubberBand(distance: number, limit: number) {
  'worklet';
  if (limit <= 0) return 0;
  const sign = distance < 0 ? -1 : 1;
  const d = Math.abs(distance);
  return sign * limit * (1 - 1 / (d / limit + 1));
}

/** Keeps a range's thumbs `gap` apart and in order, moving only the active thumb. */
export function holdGap(
  active: 0 | 1,
  next: number,
  low: number,
  high: number,
  gap: number,
  min: number,
  max: number,
) {
  'worklet';
  if (active === 0) return Math.max(min, Math.min(next, high - gap));
  return Math.min(max, Math.max(next, low + gap));
}

export type SliderGestureOptions = {
  values: readonly number[];
  min: number;
  max: number;
  step: number;
  width: number;
  disabled?: boolean;
  /** Fling to a projected, snapped value on release. */
  momentum: boolean;
  /** Thumbs of a range stay this far apart. */
  minGap: number;
  /** A press on the track: jump there, take one step toward it, or do nothing. */
  trackPress: 'jump' | 'step' | 'none';
  /** ★ Slow the rate by moving away from the track. */
  fineScrub: boolean;
  /** Past an end: the thumb strains (a few points) toward the finger. */
  limitStrain: boolean;
  /** Past an end: rubber-band (elastic) instead of a strain, up to this many points. 0 is off. */
  overscroll: number;
  /** Values that hold the thumb for `detentHold` points of travel. */
  detents: readonly number[];
  /** How sticky a detent is, in points. */
  detentHold: number;
  onChange: (values: number[]) => void;
  onEnd: (values: number[]) => void;
  onLimit: (edge: -1 | 1) => void;
  onBand: (band: number) => void;
  onDetent: (value: number) => void;
  motion?: MotionOverride;
  testID?: string;
};

/**
 * Tracks on the UI thread and sends only changed detents and the final value to React. Drags move
 * by the finger's travel (so grabbing anywhere doesn't jump unless `trackPress` says so), at the
 * fine-scrub rate for the band the finger is in. The thumb follows the finger continuously while
 * the value it reports snaps to `step`; on release it springs onto that value, and a fling glides
 * on with momentum to a snapped value.
 */
export function useSliderGesture({
  values,
  min,
  max,
  step,
  width,
  disabled,
  momentum,
  minGap,
  trackPress,
  fineScrub,
  limitStrain,
  overscroll,
  detents,
  detentHold,
  onChange,
  onEnd,
  onLimit,
  onBand,
  onDetent,
  motion,
  testID,
}: SliderGestureOptions) {
  const [revision, setRevision] = useState(0);
  const latest = useRef({ onChange, onEnd, onLimit, onBand, onDetent });
  useEffect(() => {
    latest.current = { onChange, onEnd, onLimit, onBand, onDetent };
  });
  const feel = useMotion('select', motion);
  const drag = useMotion('drag', motion);
  const reduced = feel.reduced;
  const low = useSharedValue(values[0] ?? min);
  const high = useSharedValue(values[1] ?? max);
  const dragging = useSharedValue(false);
  const active = useSharedValue<0 | 1>(0);
  /** The thumb's displacement past an end (strain or rubber band), in points. */
  const stretch = useSharedValue(0);
  /** 0 at rest, 1 while a finger is down (the thumb grows). */
  const pressed = useSharedValue(0);
  /** The finger's horizontal speed, in points per second (the tag tilts with it). */
  const velocity = useSharedValue(0);
  const anchorX = useSharedValue(0);
  const anchorValue = useSharedValue(0);
  const band = useSharedValue(0);
  const edge = useSharedValue(0);
  const detentAt = useSharedValue<number | null>(null);
  /** The snapped value the dragged thumb last reported; the thumb itself follows the finger. */
  const held = useSharedValue(0);
  const count = values.length;
  const first = values[0] ?? min;
  const second = values[1] ?? max;
  /** The committed values, which a cancelled drag springs back to. */
  const restLow = useSharedValue(first);
  const restHigh = useSharedValue(second);
  useEffect(() => {
    restLow.set(first);
    restHigh.set(second);
    if (!dragging.get()) {
      low.set(reduced ? first : withSpring(first, feel.spring));
      high.set(reduced ? second : withSpring(second, feel.spring));
    }
  }, [first, second, low, high, restLow, restHigh, dragging, feel.spring, reduced, revision]);
  const rtl = I18nManager.isRTL;
  const span = max - min;
  // Keyed by content: an inline `detents` array (or none) must not rebuild the gesture each render.
  const detentKey = detents.join(',');
  const detentList = useMemo(
    () => (detentKey ? detentKey.split(',').map(Number) : []),
    [detentKey],
  );

  const callbacks = useMemo(
    () => ({
      change: (next: number[]) => latest.current.onChange(next),
      end: (next: number[]) => {
        latest.current.onEnd(next);
        setRevision((current) => current + 1);
      },
      limit: (side: -1 | 1) => latest.current.onLimit(side),
      band: (next: number) => latest.current.onBand(next),
      detent: (value: number) => latest.current.onDetent(value),
    }),
    [],
  );

  /* eslint-disable react-hooks/refs -- the gesture only registers stable callbacks that read the latest props when they run, never during render (Dropdown's pattern). */
  const gesture = useMemo(() => {
    const valueAt = (x: number) => {
      'worklet';
      return min + (rtl ? 1 - x / width : x / width) * span;
    };
    const current = () => {
      'worklet';
      return active.get() === 0 ? low.get() : high.get();
    };
    const write = (next: number) => {
      'worklet';
      if (active.get() === 0) low.set(next);
      else high.set(next);
    };
    /** The values with the dragged thumb at `value` (the other one rests where it is). */
    const valuesWith = (value: number) => {
      'worklet';
      if (count !== 2) return [value];
      return active.get() === 0 ? [value, high.get()] : [low.get(), value];
    };
    const report = (value: number) => {
      'worklet';
      scheduleOnRN(callbacks.change, valuesWith(value));
    };
    const pan = Gesture.Pan()
      .enabled(!disabled && width > 0)
      .withTestId(testID ? `${testID}-pan` : 'slider-pan')
      .activeOffsetX([-4, 4])
      .failOffsetY([-16, 16])
      .onBegin(() => {
        pressed.set(reduced ? 1 : withSpring(1, drag.spring));
      })
      .onStart((event) => {
        dragging.set(true);
        // Measure from where the finger came down, not where the pan activated (a few points on),
        // so the thumb stays under the finger instead of trailing it by the activation distance.
        const beganX = event.x - event.translationX;
        const raw = valueAt(beganX);
        const toHigh =
          count === 2 &&
          (Math.abs(high.get() - raw) < Math.abs(low.get() - raw) ||
            (Math.abs(high.get() - raw) === Math.abs(low.get() - raw) &&
              (rtl ? -event.translationX : event.translationX) > 0));
        active.set(toHigh ? 1 : 0);
        // A drag that starts away from the thumb jumps there first (track press `jump`).
        const thumb = current();
        const near = (Math.abs(thumb - raw) / span) * width < 22;
        anchorValue.set(trackPress === 'jump' && !near ? raw : thumb);
        held.set(thumb);
        anchorX.set(beganX);
        band.set(0);
        edge.set(0);
        detentAt.set(null);
      })
      .onUpdate((event) => {
        velocity.set(Number.isFinite(event.velocityX) ? event.velocityX : 0);
        // ★ Fine scrubbing: the band sets the rate; a new band re-anchors so the thumb doesn't jump.
        const y = Number.isFinite(event.y) ? event.y : 22;
        const nextBand = fineScrub ? scrubBand(y - 22) : 0;
        if (nextBand !== band.get()) {
          anchorValue.set(current());
          anchorX.set(event.x);
          band.set(nextBand);
          scheduleOnRN(callbacks.band, nextBand);
        }
        const rate = scrubRate(band.get());
        const delta = ((rtl ? -1 : 1) * (event.x - anchorX.get()) * span * rate) / width;
        const raw = anchorValue.get() + delta;
        // Past an end: a strain, or a rubber band, toward the finger; one limit haptic per visit.
        const over = raw < min ? raw - min : raw > max ? raw - max : 0;
        const overPoints = (over / span) * width * (rtl ? -1 : 1);
        if (over !== 0 && !reduced) {
          stretch.set(
            overscroll > 0
              ? rubberBand(overPoints, overscroll)
              : limitStrain
                ? Math.max(-6, Math.min(6, overPoints * 0.2))
                : 0,
          );
        } else stretch.set(0);
        const side = over < 0 ? -1 : over > 0 ? 1 : 0;
        if (side !== 0 && edge.get() !== side) scheduleOnRN(callbacks.limit, side as -1 | 1);
        edge.set(side);
        let snapped = snapSlider(raw, min, max, step);
        // The thumb follows the finger exactly; only the value it reports snaps to the step.
        let follow = Math.max(min, Math.min(max, raw));
        // Detents hold the thumb for a few points of travel, with a tick as it lands.
        for (const detent of detentList) {
          if ((Math.abs(raw - detent) / span) * width <= detentHold) {
            snapped = detent;
            follow = detent;
            if (detentAt.get() !== detent) {
              detentAt.set(detent);
              scheduleOnRN(callbacks.detent, detent);
            }
            break;
          }
        }
        if (snapped !== detentAt.get()) detentAt.set(null);
        const gap = (value: number) => {
          'worklet';
          return count === 2
            ? holdGap(active.get(), value, low.get(), high.get(), minGap, min, max)
            : value;
        };
        const next = gap(snapped);
        write(gap(follow));
        if (held.get() !== next) {
          held.set(next);
          report(next);
        }
      })
      .onEnd((event, success) => {
        if (!success) return;
        // Momentum: the release velocity carries the value on, then it snaps. The thumb glides
        // there (and from under the finger onto a plain release's value) once React has the value.
        let settled = held.get();
        if (momentum && !reduced && Math.abs(event.velocityX) > 120 && edge.get() === 0) {
          const projected = projectMomentum(
            settled,
            (rtl ? -1 : 1) * event.velocityX,
            width,
            min,
            max,
            step,
            scrubRate(band.get()),
          );
          const target =
            count === 2
              ? holdGap(active.get(), projected, low.get(), high.get(), minGap, min, max)
              : projected;
          if (target !== settled) {
            settled = target;
            held.set(target);
            report(target);
          }
        }
        scheduleOnRN(callbacks.end, valuesWith(settled));
      })
      .onFinalize((event, success) => {
        dragging.set(false);
        pressed.set(reduced ? 0 : withSpring(0, drag.spring));
        velocity.set(reduced ? 0 : withSpring(0, drag.spring));
        stretch.set(reduced ? 0 : withSpring(0, { ...feel.spring, velocity: event.velocityX }));
        if (band.get() !== 0) {
          band.set(0);
          scheduleOnRN(callbacks.band, 0);
        }
        if (!success) {
          low.set(withSpring(restLow.get(), feel.spring));
          high.set(withSpring(restHigh.get(), feel.spring));
        }
      });
    const tap = Gesture.Tap()
      .enabled(!disabled && width > 0 && trackPress !== 'none')
      .withTestId(testID ? `${testID}-tap` : 'slider-tap')
      .onEnd((event, success) => {
        if (!success) return;
        const raw = valueAt(event.x);
        const upper = count === 2 && Math.abs(high.get() - raw) < Math.abs(low.get() - raw);
        active.set(upper ? 1 : 0);
        const from = current();
        const target =
          trackPress === 'step'
            ? snapSlider(from + (raw > from ? step : raw < from ? -step : 0), min, max, step)
            : snapSlider(raw, min, max, step);
        const next =
          count === 2
            ? holdGap(active.get(), target, low.get(), high.get(), minGap, min, max)
            : target;
        const settled = reduced ? next : withSpring(next, feel.spring);
        if (active.get() === 0) low.set(settled);
        else high.set(settled);
        const result =
          count === 2
            ? [active.get() === 0 ? next : low.get(), active.get() === 1 ? next : high.get()]
            : [next];
        scheduleOnRN(callbacks.change, result);
        scheduleOnRN(callbacks.end, result);
      });
    return Gesture.Race(pan, tap);
  }, [
    active,
    anchorValue,
    anchorX,
    band,
    callbacks,
    count,
    detentAt,
    detentHold,
    detentList,
    disabled,
    drag.spring,
    dragging,
    edge,
    feel.spring,
    fineScrub,
    held,
    high,
    limitStrain,
    low,
    max,
    min,
    minGap,
    momentum,
    overscroll,
    pressed,
    reduced,
    restHigh,
    restLow,
    rtl,
    span,
    step,
    stretch,
    testID,
    trackPress,
    velocity,
    width,
  ]);
  /* eslint-enable react-hooks/refs */
  return { gesture, low, high, stretch, pressed, velocity, band, active };
}
