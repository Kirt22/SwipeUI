// swipeui:island-core@1.0.0
import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { useSharedValue } from 'react-native-reanimated';

/**
 * For this long after the island shows something else, in milliseconds, a finger was still after the one
 * before it. Nobody reads and reaches in less, but a busy phone tells of a press after it has shown the
 * next one.
 */
const AIMED = 200;

/**
 * What a finger on the closed island means, by the `subject` it was put on. A swipe has a proof: the UI
 * thread notes the subject as the finger comes down. A press is only heard on JavaScript, so there the
 * time since the last change decides.
 */
export function useIslandAim(subject: string | undefined) {
  const shown = useSharedValue(subject);
  const now = useRef({ subject, since: -Infinity });
  useLayoutEffect(() => {
    shown.set(subject);
    if (now.current.subject !== subject) now.current = { subject, since: Date.now() };
  }, [shown, subject]);

  /** What a finger that came down last was put on. `null` was the one before, whatever that was. */
  const under = useRef<{ subject: string | undefined } | null>(null);
  const meant = useCallback(
    () => (Date.now() - now.current.since < AIMED ? null : now.current),
    [],
  );
  const down = useCallback(() => {
    under.current = meant();
  }, [meant]);
  /** Whether what is heard now is for what shows now. A screen reader asks without a finger. */
  const hits = useCallback(
    (byFinger: boolean) => {
      const own = meant();
      return own !== null && (!byFinger || under.current?.subject === own.subject);
    },
    [meant],
  );
  return useMemo(() => ({ shown, down, hits }), [shown, down, hits]);
}
