// swipeui:quantity-button@1.2.0
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Platform } from 'react-native';
import { useAsyncAction } from '@/components/swipeui/hooks/use-async-action';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import type { QuantityButtonProps } from '@/components/swipeui/ui/quantity-button';

type Options = Pick<
  QuantityButtonProps,
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'min'
  | 'max'
  | 'step'
  | 'disabled'
  | 'repeatOnHold'
  | 'repeatDelay'
  | 'repeatInterval'
  | 'repeatMinInterval'
  | 'repeatAcceleration'
  | 'minPending'
  | 'failureDuration'
  | 'onError'
  | 'limitFeedback'
  | 'haptics'
  | 'failureLabel'
>;
type Run = { previous: number; next: number; stale: boolean; promise: Promise<void> };

/** Safe finite bounds; invalid configuration fails early instead of creating an endless repeat. */
export function quantityBounds(min = 0, max = 99, step = 1) {
  if (
    ![min, max, step].every(Number.isFinite) ||
    min < 0 ||
    max < min ||
    max > Number.MAX_SAFE_INTEGER ||
    step < 1e-10 ||
    step > Number.MAX_SAFE_INTEGER
  )
    throw new RangeError(
      'QuantityButton needs 0 <= min <= max <= MAX_SAFE_INTEGER and a positive finite step.',
    );
  return (value: number) =>
    Math.max(min, Math.min(max, Number.isFinite(value) ? Number(value.toFixed(10)) : min));
}

/** Serial mutations and content clocks. JS refs are authoritative; no shared-value readback. */
export function useQuantityButton({
  value,
  defaultValue = 0,
  onValueChange,
  min = 0,
  max = 99,
  step = 1,
  disabled = false,
  repeatOnHold = true,
  repeatDelay = 400,
  repeatInterval = 180,
  repeatMinInterval = 60,
  repeatAcceleration = 0.8,
  minPending = 450,
  failureDuration = 1800,
  onError,
  limitFeedback = true,
  haptics = true,
  failureLabel = 'Try again',
}: Options) {
  const clamp = quantityBounds(min, max, step);
  for (const duration of [repeatDelay, repeatInterval, repeatMinInterval, failureDuration])
    if (!Number.isFinite(duration) || duration <= 0)
      throw new RangeError(
        'QuantityButton repeat and failure durations must be positive milliseconds.',
      );
  if (
    !Number.isFinite(repeatAcceleration) ||
    repeatAcceleration <= 0 ||
    repeatAcceleration > 1 ||
    repeatMinInterval > repeatInterval
  )
    throw new RangeError(
      'QuantityButton acceleration must be in (0, 1] and minimum interval <= interval.',
    );
  const [stored, setStored] = useControllableState({
    value,
    defaultValue: clamp(defaultValue),
    onChange: undefined,
  });
  const [preview, setPreview] = useState<number>();
  const [failed, setFailed] = useState(false);
  const [rollback, setRollback] = useState<{ rejected: number; previous: number }>();
  const [ownerSnapshot, setOwnerSnapshot] = useState(stored);
  if (stored !== ownerSnapshot) {
    setOwnerSnapshot(stored);
    if (rollback && stored !== rollback.rejected) setRollback(undefined);
  }
  const current = clamp(
    preview ?? (rollback && stored === rollback.rejected ? rollback.previous : stored),
  );
  const active = useRef<Run | undefined>(undefined);
  const mounted = useRef(false);
  const foreground = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const consumed = useRef(false);
  const repeatSource = useRef<number | undefined>(undefined);
  const latest = useRef({
    current,
    disabled,
    clamp,
    setStored,
    onValueChange,
    onError,
    min,
    max,
    step,
  });
  useEffect(() => {
    latest.current = {
      current,
      disabled,
      clamp,
      setStored,
      onValueChange,
      onError,
      min,
      max,
      step,
    };
  });
  const enabled = (key: 'press' | 'repeat' | 'limit' | 'error') =>
    typeof haptics === 'boolean' ? haptics : (haptics[key] ?? true);
  const pressFeedback = useHaptics(enabled('press'));
  const repeatFeedback = useHaptics(enabled('repeat'));
  const limitHaptics = useHaptics(enabled('limit'));
  const errorFeedback = useHaptics(enabled('error'));
  const stopHold = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  }, []);
  const announce = (next: number) => AccessibilityInfo.announceForAccessibility(`Quantity ${next}`);
  const action = useAsyncAction(
    async (run: Run) => {
      await run.promise;
      return run;
    },
    {
      minPending,
      resetAfter: failureDuration,
      onSuccess: (run) => {
        if (active.current !== run) return;
        active.current = undefined;
        if (run.stale) return;
        setRollback(undefined);
        latest.current.setStored(run.next);
        setPreview(undefined);
        announce(run.next);
        if (run.next === max && limitFeedback) limitHaptics.notification('warning');
      },
      onError: (error) => {
        const run = active.current;
        active.current = undefined;
        if (!run || run.stale) return;
        setFailed(true);
        setRollback({ rejected: run.next, previous: run.previous });
        setPreview(undefined);
        errorFeedback.notification('error');
        AccessibilityInfo.announceForAccessibility(`${failureLabel}. Quantity ${run.previous}`);
        latest.current.onError?.(error);
      },
    },
  );
  const previousOwner = useRef(stored);
  useEffect(() => {
    if (stored === previousOwner.current) return;
    previousOwner.current = stored;
    const run = active.current;
    if (run && stored !== run.next) {
      run.stale = true;
      setPreview(undefined);
      stopHold();
    }
  }, [stored, stopHold]);
  const boundsSnapshot = useRef({ min, max, step });
  useEffect(() => {
    const old = boundsSnapshot.current;
    boundsSnapshot.current = { min, max, step };
    if (old.min === min && old.max === max && old.step === step) return;
    if (active.current) {
      active.current.stale = true;
      setPreview(undefined);
    }
    stopHold();
  }, [min, max, step, stopHold]);
  useEffect(() => {
    mounted.current = true;
    const change = AppState.addEventListener('change', (state) => {
      foreground.current = state === 'active';
      if (!foreground.current) {
        consumed.current = true;
        stopHold();
      }
    });
    const blur =
      Platform.OS === 'android'
        ? AppState.addEventListener('blur', () => {
            consumed.current = true;
            stopHold();
          })
        : undefined;
    return () => {
      mounted.current = false;
      stopHold();
      change?.remove();
      blur?.remove();
    };
  }, [stopHold]);
  useEffect(() => {
    if (disabled) consumed.current = true;
    stopHold();
  }, [
    disabled,
    repeatOnHold,
    min,
    max,
    step,
    repeatDelay,
    repeatInterval,
    repeatMinInterval,
    repeatAcceleration,
    stopHold,
  ]);
  const change = (direction: -1 | 1, repeated = false): boolean => {
    const state = latest.current;
    if (!mounted.current || !foreground.current || state.disabled || active.current) return false;
    const next = state.clamp(state.current + direction * state.step);
    if (next === state.current || (repeated && repeatSource.current === state.current))
      return false;
    if (repeated) repeatSource.current = state.current;
    action.reset();
    setFailed(false);
    setRollback(undefined);
    const run: Run = { previous: state.current, next, stale: false, promise: Promise.resolve() };
    active.current = run; // Lock before invoking user code, including synchronous reentrancy.
    if (repeated) repeatFeedback.selection();
    else pressFeedback.impact();
    let result: void | Promise<void>;
    try {
      result = state.onValueChange?.(next);
    } catch (error) {
      result = Promise.reject(error);
    }
    if (result && typeof result.then === 'function') {
      run.promise = Promise.resolve(result);
      setPreview(next);
      stopHold();
      void action.run(run);
      return false; // Async updates require a fresh press, even after they settle.
    }
    active.current = undefined;
    state.setStored(next);
    if (value === undefined) latest.current.current = next;
    announce(next);
    if (next === state.max && limitFeedback) limitHaptics.notification('warning');
    return next > state.min && next < state.max;
  };
  const changeRef = useRef(change);
  useEffect(() => {
    changeRef.current = change;
  });
  return {
    current,
    pending: action.status === 'pending',
    failed: action.status === 'error' && failed,
    adjust: (direction: -1 | 1) => {
      change(direction);
    },
    add: () => {
      consumed.current = false;
      change(1);
    },
    press: (direction: -1 | 1) => {
      if (consumed.current) {
        consumed.current = false;
        return;
      }
      change(direction);
    },
    startHold: (direction: -1 | 1) => {
      stopHold();
      consumed.current = false;
      repeatSource.current = undefined;
      if (!repeatOnHold || disabled || active.current) return;
      let interval = repeatInterval;
      const tick = () => {
        consumed.current = true;
        if (!changeRef.current(direction, true)) {
          stopHold();
          return;
        }
        timer.current = setTimeout(tick, interval);
        interval = Math.max(repeatMinInterval, interval * repeatAcceleration);
      };
      timer.current = setTimeout(tick, repeatDelay);
    },
    stopHold,
    cancelHold: () => {
      consumed.current = true;
      stopHold();
    },
  };
}
