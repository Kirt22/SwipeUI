// swipeui:tab-bar-core@1.8.0
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import type { HapticsApi } from '@/components/swipeui/hooks/use-haptics';

/** Where a bar's one-time action stands. */
export type TabBarActionStatus = 'idle' | 'busy' | 'success' | 'failure';

/**
 * What moves a one-time action on: `fire` (a press), `resolve` and `reject` (how the work
 * ended), `dwell` (success has shown for its time) and `reset` (back to rest without retrying).
 */
export type TabBarActionEvent = 'fire' | 'resolve' | 'reject' | 'dwell' | 'reset';

/** The words a one-time action announces, and a bar can show, for each status. */
export type TabBarActionMessages = {
  /**
   * While the work runs.
   * @default 'Working'
   */
  busy: string;
  /**
   * When the work succeeded.
   * @default 'Done'
   */
  success: string;
  /**
   * When the work failed.
   * @default 'Failed'
   */
  failure: string;
  /**
   * The hint on a failed action: a press tries again.
   * @default 'Try again'
   */
  retry: string;
};

/** What `useTabBarAction` takes. */
export type UseTabBarActionOptions = {
  /**
   * The work. Resolve (or return) for success, reject (or throw) for failure. The signal aborts
   * when the bar unmounts; nothing changes after that, whatever the work does.
   */
  onAction: (signal: AbortSignal) => void | Promise<void>;
  /** The action's name for screen readers, such as "Pay". */
  label: string;
  /**
   * Controlled status, for a host that tracks the work itself. The action shows this and reports
   * the statuses it would move to through `onStatusChange`.
   */
  status?: TabBarActionStatus;
  /** Called with each status the action moves to. */
  onStatusChange?: (status: TabBarActionStatus) => void;
  /**
   * How long success shows before the action returns to idle, in milliseconds. A reading time,
   * not an animation, so Reduce Motion leaves it as it is. `Infinity` keeps success until `reset()`.
   * @default 900
   */
  successDwell?: number;
  /**
   * Stops presses from starting the action. Work already running carries on.
   * @default false
   */
  disabled?: boolean;
  /**
   * A light impact when a press starts the work, then a success or error notification with the
   * result.
   * @default true
   */
  haptics?: boolean;
  /** Words for each status, over the defaults. */
  messages?: Partial<TabBarActionMessages>;
};

/** Accessibility props for the action's button. */
export type TabBarActionAccessibility = {
  accessibilityRole: 'button';
  /** The action's name, the same in every status. */
  accessibilityLabel: string;
  accessibilityState: { busy: boolean; disabled: boolean };
  /** The status's words while it isn't idle, so focusing the button reads where it stands. */
  accessibilityValue?: { text: string };
  /** On failure, says that a press tries again. */
  accessibilityHint?: string;
};

/** What `useTabBarAction` returns. */
export type TabBarAction = {
  status: TabBarActionStatus;
  /**
   * Starts the action from idle and retries it from failure. Ignored while busy (so the work
   * never runs twice at once), while success shows, and while disabled.
   */
  fire: () => void;
  /** Returns to idle from failure without retrying, or ends success early. */
  reset: () => void;
  /** The words in use: the defaults with `messages` over them, for the bar to show. */
  messages: TabBarActionMessages;
  /** Spread on the button. */
  accessibility: TabBarActionAccessibility;
};

const DEFAULT_MESSAGES: TabBarActionMessages = {
  busy: 'Working',
  success: 'Done',
  failure: 'Failed',
  retry: 'Try again',
};

/** How long success stays readable, in milliseconds. A product timing, not motion. */
const DEFAULT_SUCCESS_DWELL = 900;

/**
 * The status after an event. A press starts the work only from idle or failure, so a second
 * press while it runs does nothing; the work's outcome counts only while it runs; success returns
 * to idle after its dwell; failure stays until a press retries or `reset` clears it.
 */
export function nextTabBarActionStatus(
  status: TabBarActionStatus,
  event: TabBarActionEvent,
): TabBarActionStatus {
  switch (event) {
    case 'fire':
      return status === 'idle' || status === 'failure' ? 'busy' : status;
    case 'resolve':
      return status === 'busy' ? 'success' : status;
    case 'reject':
      return status === 'busy' ? 'failure' : status;
    case 'dwell':
      return status === 'success' ? 'idle' : status;
    case 'reset':
      return status === 'success' || status === 'failure' ? 'idle' : status;
  }
}

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return typeof (value as PromiseLike<unknown> | undefined)?.then === 'function';
}

/** What one mounted action keeps between renders: whether it's mounted and the work in flight. */
type Session = { mounted: boolean; run: number; inFlight: AbortController | null };

/**
 * A tab bar's one-time centre action, such as Pay, Send or Publish: one run at a time, the
 * result shown inside the action, and every status announced to screen readers. It never selects
 * or navigates to a route; the bar draws each status its own way.
 *
 * @example
 * const pay = useTabBarAction({ label: 'Pay', onAction: (signal) => checkout(cart, { signal }) });
 * <Pressable {...pay.accessibility} onPress={pay.fire}>
 *   <PayGlyph status={pay.status} />
 * </Pressable>
 */
export function useTabBarAction(options: UseTabBarActionOptions): TabBarAction {
  const {
    label,
    status: controlled,
    successDwell = DEFAULT_SUCCESS_DWELL,
    disabled = false,
    haptics = true,
    messages,
  } = options;
  const [own, setOwn] = useState<TabBarActionStatus>('idle');
  const status = controlled ?? own;
  const words = useMemo<TabBarActionMessages>(
    () => ({
      busy: messages?.busy ?? DEFAULT_MESSAGES.busy,
      success: messages?.success ?? DEFAULT_MESSAGES.success,
      failure: messages?.failure ?? DEFAULT_MESSAGES.failure,
      retry: messages?.retry ?? DEFAULT_MESSAGES.retry,
    }),
    [messages],
  );
  const feedback = useHaptics(haptics);

  // The newest options and status, for presses and for work that ends after a render.
  const latest = useRef<{
    options: UseTabBarActionOptions;
    status: TabBarActionStatus;
    feedback: HapticsApi;
  }>({ options, status, feedback });
  useLayoutEffect(() => {
    latest.current = { options, status, feedback };
  });

  const session = useRef<Session>({ mounted: false, run: 0, inFlight: null });
  useEffect(() => {
    const current = session.current;
    current.mounted = true;
    return () => {
      current.mounted = false;
      current.run += 1;
      current.inFlight?.abort();
      current.inFlight = null;
    };
  }, []);

  const move = useCallback((event: TabBarActionEvent) => {
    const now = latest.current;
    const next = nextTabBarActionStatus(now.status, event);
    if (next === now.status) return;
    // Kept at once, so an outcome in the same tick as its press reads the status it left.
    latest.current = { ...now, status: next };
    if (now.options.status === undefined) setOwn(next);
    now.options.onStatusChange?.(next);
  }, []);

  const fire = useCallback(() => {
    const now = latest.current;
    const current = session.current;
    if (!current.mounted || now.options.disabled || current.inFlight) return;
    // Only from idle or failure: never while busy or while success shows.
    if (nextTabBarActionStatus(now.status, 'fire') === now.status) return;
    const run = ++current.run;
    const abort = new AbortController();
    current.inFlight = abort;
    now.feedback.impact();
    move('fire');
    const settle = (event: 'resolve' | 'reject') => {
      if (!current.mounted || run !== current.run) return;
      current.inFlight = null;
      move(event);
    };
    let work: ReturnType<UseTabBarActionOptions['onAction']>;
    try {
      work = now.options.onAction(abort.signal);
    } catch {
      settle('reject');
      return;
    }
    if (isThenable(work))
      void work.then(
        () => settle('resolve'),
        () => settle('reject'),
      );
    else settle('resolve');
  }, [move]);

  const reset = useCallback(() => move('reset'), [move]);

  // Success shows for its dwell, then the action rests again.
  useEffect(() => {
    if (status !== 'success' || !Number.isFinite(successDwell)) return;
    const timer = setTimeout(() => move('dwell'), Math.max(0, successDwell));
    return () => clearTimeout(timer);
  }, [status, successDwell, move]);

  // Each status the action shows is announced once, with the result's haptic.
  const announced = useRef(status);
  useEffect(() => {
    if (announced.current === status) return;
    announced.current = status;
    if (status === 'idle') return;
    AccessibilityInfo.announceForAccessibility(words[status]);
    if (status === 'success') feedback.notification('success');
    else if (status === 'failure') feedback.notification('error');
  }, [status, words, feedback]);

  return {
    status,
    fire,
    reset,
    messages: words,
    accessibility: {
      accessibilityRole: 'button',
      accessibilityLabel: label,
      accessibilityState: { busy: status === 'busy', disabled },
      accessibilityValue: status === 'idle' ? undefined : { text: words[status] },
      accessibilityHint: status === 'failure' ? words.retry : undefined,
    },
  };
}
