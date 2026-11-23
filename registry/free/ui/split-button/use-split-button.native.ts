// swipeui:split-button@1.1.1
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { MenuActionFrame } from '@/components/swipeui/overlay/menu';

/** Hit-test measured, clipped window frames; physical coordinates work in RTL too. */
export function splitActionAt(frames: readonly MenuActionFrame[], x: number, y: number) {
  'worklet';
  return frames.find(
    (row) => x >= row.x && x < row.x + row.width && y >= row.y && y < row.y + row.height,
  )?.id;
}

/**
 * Native hold-and-drag follows raw touch movements from one long-press recognizer.
 * It does not depend on UIPanGestureRecognizer producing updates after delayed activation.
 */
export function useSplitButtonGesture({
  enabled,
  delay,
  onOpen,
  onSelect,
  onCross,
  testID,
}: {
  /** Whether hold-drag is available. */ enabled: boolean;
  /** Hold threshold in milliseconds (content timing). */ delay: number;
  /** Opens the held menu in the current window. */ onOpen: () => void;
  /** Runs an enabled action. */ onSelect: (id: string) => void;
  /** Feedback once on entry into each enabled row. */ onCross: () => void;
  /** Part identity. */ testID?: string;
}) {
  const [holding, setHolding] = useState(false);
  const [hover, setHover] = useState<string>();
  const frames = useSharedValue<readonly MenuActionFrame[]>([]);
  const active = useSharedValue(false);
  const hovered = useSharedValue<string | undefined>(undefined);
  const pointer = useSharedValue(-1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const consumed = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const updateFrames = useCallback(
    (next: readonly MenuActionFrame[]) => frames.set(next),
    [frames],
  );
  const begin = useCallback(() => {
    if (!alive.current) return;
    consumed.current = true;
    setHolding(true);
    onOpen();
  }, [onOpen]);
  const cross = useCallback(
    (id: string | undefined) => {
      if (!alive.current) return;
      setHover(id);
      if (id !== undefined) onCross();
    },
    [onCross],
  );
  const finish = useCallback(
    (id: string | undefined, success: boolean) => {
      if (!alive.current) return;
      setHolding(false);
      setHover(undefined);
      if (success && id !== undefined) onSelect(id);
    },
    [onSelect],
  );
  const abort = useCallback(
    (manager: { end: () => void; fail: () => void }) => {
      'worklet';
      if (active.get()) {
        // End native recognition without accepting its final coordinates.
        active.set(false);
        scheduleOnRN(finish, undefined, false);
        manager.end();
      } else manager.fail();
    },
    [active, finish],
  );
  const resetPress = useCallback(() => {
    consumed.current = false;
  }, []);
  const consumePress = useCallback(() => {
    consumed.current = true;
  }, []);
  const wasConsumed = useCallback(() => consumed.current, []);
  /* eslint-disable react-hooks/refs -- Gesture builders register callbacks; mount guards are read only by scheduleOnRN after events, never during render. */
  const gesture = useMemo(
    () =>
      Gesture.LongPress()
        .enabled(enabled)
        .minDuration(delay)
        // Keep tracking after activation, including outside the original button.
        // Before activation, onTouchesMove enforces the usual 10pt hold tolerance.
        .maxDistance(Number.MAX_SAFE_INTEGER)
        .shouldCancelWhenOutside(false)
        .numberOfPointers(1)
        .withTestId(testID ? `${testID}-pan` : 'split-button-pan')
        .onTouchesDown((event, manager) => {
          const touch = event.allTouches[0];
          if (!touch || event.numberOfTouches !== 1) {
            abort(manager);
            return;
          }
          pointer.set(touch.id);
          startX.set(touch.absoluteX);
          startY.set(touch.absoluteY);
        })
        .onStart(() => {
          active.set(true);
          hovered.set(undefined);
          scheduleOnRN(begin);
        })
        .onTouchesMove((event, manager) => {
          const touch = event.allTouches.find((entry) => entry.id === pointer.get());
          if (!touch || event.numberOfTouches !== 1) {
            abort(manager);
            return;
          }
          if (!active.get()) {
            const dx = touch.absoluteX - startX.get();
            const dy = touch.absoluteY - startY.get();
            if (dx * dx + dy * dy > 100) manager.fail();
            return;
          }
          const id = splitActionAt(frames.get(), touch.absoluteX, touch.absoluteY);
          if (id === hovered.get()) return;
          hovered.set(id);
          scheduleOnRN(cross, id);
        })
        .onEnd((event, success) => {
          if (!active.get()) return;
          // Recompute on lift, including leaving the panel and disabled rows.
          const id = splitActionAt(frames.get(), event.absoluteX, event.absoluteY);
          scheduleOnRN(finish, id, success);
        })
        .onFinalize((_event, success) => {
          // Failed recognizers finalize on ordinary taps too.
          if (!active.get()) return;
          active.set(false);
          if (!success) scheduleOnRN(finish, undefined, false);
        }),
    [
      abort,
      active,
      begin,
      cross,
      delay,
      enabled,
      finish,
      frames,
      hovered,
      pointer,
      startX,
      startY,
      testID,
    ],
  );
  /* eslint-enable react-hooks/refs */
  return { gesture, holding, hover, updateFrames, resetPress, consumePress, wasConsumed };
}
