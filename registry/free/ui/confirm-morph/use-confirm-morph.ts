// swipeui:confirm-morph@2.2.0
import { useCallback, useEffect, useRef } from 'react';
import { AppState, BackHandler, Platform } from 'react-native';
import { cancelAnimation, ReduceMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useMotion } from '@/components/swipeui/lib/motion';
import { useAsyncAction } from '@/components/swipeui/hooks/use-async-action';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import type { ConfirmMorphProps, ConfirmMorphState } from '@/components/swipeui/ui/confirm-morph';

type Options = Pick<
  ConfirmMorphProps,
  | 'state'
  | 'defaultState'
  | 'onStateChange'
  | 'onConfirm'
  | 'onUndo'
  | 'onError'
  | 'minPending'
  | 'confirmWindow'
  | 'undoWindow'
  | 'resetAfter'
  | 'holdDuration'
  | 'confirmStyle'
  | 'disabled'
  | 'haptics'
>;

/** Safety clocks are content timing, independent of motion feel and UI animation completion. */
export function useConfirmMorph({
  state: controlled,
  defaultState = 'idle',
  onStateChange,
  onConfirm,
  onUndo,
  onError,
  minPending = 450,
  confirmWindow = 4000,
  undoWindow = 5000,
  resetAfter = 1800,
  holdDuration = 1200,
  confirmStyle = 'split',
  disabled = false,
  haptics = true,
}: Options) {
  for (const duration of [confirmWindow, undoWindow, resetAfter, holdDuration])
    if (!Number.isFinite(duration) || duration <= 0)
      throw new RangeError(
        'ConfirmMorph windows and holdDuration must be finite positive milliseconds.',
      );
  const [state, setState] = useControllableState<ConfirmMorphState>({
    value: controlled,
    defaultValue: defaultState,
    onChange: onStateChange,
  });
  const current = useRef(state);
  const expected = useRef<ConfirmMorphState | undefined>(undefined);
  const change = useCallback(
    (next: ConfirmMorphState) => {
      current.current = next;
      expected.current = next;
      setState(next);
    },
    [setState],
  );
  const latest = useRef({ change, disabled, state });
  useEffect(() => {
    latest.current = { change, disabled, state };
  }, [change, disabled, state]);
  const busy = useRef(false);
  const failure = useRef<'confirm' | 'undo'>('confirm');
  const armFeedback = useHaptics(typeof haptics === 'boolean' ? haptics : (haptics.arm ?? true));
  const holdFeedback = useHaptics(typeof haptics === 'boolean' ? haptics : (haptics.hold ?? true));
  const resultFeedback = useHaptics(
    typeof haptics === 'boolean' ? haptics : (haptics.result ?? true),
  );
  const action = useAsyncAction(
    async (undo: boolean) => {
      await (undo ? onUndo?.() : onConfirm());
      return undo;
    },
    {
      minPending,
      onSuccess: (undo) => {
        busy.current = false;
        change(undo ? 'undone' : 'success');
        resultFeedback.notification('success');
      },
      onError: (error) => {
        busy.current = false;
        change(failure.current === 'undo' ? 'undo-error' : 'error');
        resultFeedback.notification('error');
        onError?.(error);
      },
    },
  );
  const { reset } = action;
  const { fade } = useMotion('number');
  const linearEasing = fade.easing;
  const outline = useSharedValue(1);
  const hold = useSharedValue(0);
  const holdActive = useRef(false);
  const timers = useRef(new Map<ReturnType<typeof setTimeout>, boolean>());
  const stopHold = useCallback(() => {
    holdActive.current = false;
    for (const timer of timers.current.keys()) clearTimeout(timer);
    timers.current.clear();
    cancelAnimation(hold);
    hold.set(0);
  }, [hold]);
  const cancel = useCallback(() => {
    if (current.current !== 'armed') return;
    stopHold();
    latest.current.change('idle');
  }, [stopHold]);
  const configuration = useRef({ confirmStyle, holdDuration });
  useEffect(() => {
    if (
      configuration.current.confirmStyle !== confirmStyle ||
      configuration.current.holdDuration !== holdDuration
    )
      cancel();
    configuration.current = { confirmStyle, holdDuration };
  }, [confirmStyle, holdDuration, cancel]);
  const deadline = useRef(0);
  const run = (undo = false) => {
    if (latest.current.disabled || busy.current) return;
    if (
      undo &&
      (!onUndo ||
        !['success', 'undo-error'].includes(current.current) ||
        Date.now() >= deadline.current)
    )
      return;
    if (!undo && !['idle', 'armed', 'error'].includes(current.current)) return;
    stopHold();
    busy.current = true;
    failure.current = undo ? 'undo' : 'confirm';
    change(undo ? 'undo-pending' : 'pending');
    void action.run(undo);
  };
  const previous = useRef(state);
  useEffect(() => {
    if (previous.current === state) return;
    previous.current = state;
    if (expected.current !== state) {
      busy.current = false;
      stopHold();
      reset();
    }
    current.current = state;
    expected.current = undefined;
  }, [state, reset, stopHold]);
  const hasUndo = Boolean(onUndo);
  const timed = state === 'armed' || ((state === 'success' || state === 'undo-error') && hasUndo);
  const window = state === 'armed' ? confirmWindow : undoWindow;
  useEffect(() => {
    if (!timed) return;
    deadline.current = Date.now() + window;
    // Meaningful timer progress survives Reduce Motion. No travel or ornamental loop.
    outline.set(1);
    outline.set(
      withTiming(0, { duration: window, easing: linearEasing, reduceMotion: ReduceMotion.Never }),
    );
    const timer = setTimeout(() => {
      stopHold();
      latest.current.change('idle');
    }, window);
    return () => {
      clearTimeout(timer);
      cancelAnimation(outline);
    };
  }, [state, timed, window, outline, stopHold, linearEasing]);
  useEffect(() => {
    if (!['success', 'undone', 'error'].includes(state) || (state === 'success' && hasUndo)) return;
    const timer = setTimeout(() => latest.current.change('idle'), resetAfter);
    return () => clearTimeout(timer);
  }, [state, hasUndo, resetAfter]);
  useEffect(() => {
    if (disabled) {
      stopHold();
      cancel();
    }
  }, [disabled, cancel, stopHold]);
  useEffect(() => {
    if (state !== 'armed' || Platform.OS !== 'android') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      cancel();
      return true;
    });
    return () => back.remove();
  }, [state, cancel]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (value) => {
      if (value !== 'active') cancel();
    });
    return () => listener.remove();
  }, [cancel]);
  useEffect(
    () => () => {
      holdActive.current = false;
      for (const timer of timers.current.keys()) clearTimeout(timer);
      timers.current.clear();
      cancelAnimation(hold);
      cancelAnimation(outline);
    },
    [hold, outline],
  );
  const arm = () => {
    if (disabled || busy.current || current.current !== 'idle') return;
    change('armed');
    armFeedback.notification('warning');
  };
  const startHold = () => {
    if (disabled || busy.current || current.current !== 'armed' || holdActive.current) return;
    if (Date.now() >= deadline.current) {
      cancel();
      return;
    }
    holdActive.current = true;
    hold.set(0);
    hold.set(
      withTiming(1, {
        duration: holdDuration,
        easing: linearEasing,
        reduceMotion: ReduceMotion.Never,
      }),
    );
    for (const fraction of [0.35, 0.6, 0.78, 0.9]) {
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        if (holdActive.current) holdFeedback.selection();
      }, holdDuration * fraction);
      timers.current.set(timer, true);
    }
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      if (holdActive.current && current.current === 'armed' && Date.now() < deadline.current) run();
      else cancel();
    }, holdDuration);
    timers.current.set(timer, true);
  };
  return {
    state,
    outline,
    hold,
    timed,
    cancel,
    arm,
    startHold,
    stopHold,
    run: (undo = false) => {
      if (!undo && current.current === 'armed' && Date.now() >= deadline.current) {
        cancel();
        return;
      }
      run(undo);
    },
  };
}
