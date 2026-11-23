// swipeui:resend-button@1.0.1
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';
import { useAsyncAction } from '@/components/swipeui/hooks/use-async-action';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';

export type ResendOptions = {
  /** Controlled availability timestamp, milliseconds since epoch. @default undefined */
  availableAt?: number;
  /** Receives a fresh availability timestamp after accepted resends. @default undefined */
  onAvailableAtChange?: (timestamp: number) => void;
  /** Initial cooldown, in seconds. Zero starts available. @default 30 */
  cooldown?: number;
  /** Cooldown multiplier after each successful resend. @default 1 */
  backoff?: number;
  /** Maximum cooldown, seconds. @default 300 */
  maxCooldown?: number;
  /** Work to send the code; may return a promise. @default undefined */
  onResend?: () => void | Promise<void>;
  /** Reports a failed request. @default undefined */
  onError?: (error: unknown) => void;
  /** Minimum pending visibility, milliseconds. @default 450 */
  minPending?: number;
  /** Success label visibility before countdown, milliseconds. @default 1000 */
  resetAfter?: number;
  /** Prevents activation independently of the cooldown. @default false */
  disabled?: boolean;
  /** Global feedback or independent press/success/error feedback. @default true */
  haptics?:
    | boolean
    | {
        /** Impact for an accepted resend. @default true */
        press?: boolean;
        /** Success notification after sending the code. @default true */
        success?: boolean;
        /** Error notification after a failed resend. @default true */
        error?: boolean;
      };
};
/** Timestamp-owned clock; intervals never accumulate missed seconds while backgrounded. */
export function useResendButton({
  availableAt,
  onAvailableAtChange,
  cooldown = 30,
  backoff = 1,
  maxCooldown = 300,
  onResend,
  onError,
  minPending = 450,
  resetAfter = 1000,
  disabled = false,
  haptics = true,
}: ResendOptions) {
  for (const [name, value] of Object.entries({ cooldown, maxCooldown, resetAfter }))
    if (!Number.isFinite(value) || value < 0)
      throw new RangeError(`${name} must be finite and nonnegative`);
  if (!Number.isFinite(backoff) || backoff < 1)
    throw new RangeError('backoff must be at least one');
  if (availableAt !== undefined && !Number.isFinite(availableAt))
    throw new RangeError('availableAt must be finite');
  const [initial] = useState(() => Date.now() + Math.min(cooldown, maxCooldown) * 1000);
  const [deadline, setDeadline] = useControllableState({
    value: availableAt,
    defaultValue: initial,
    onChange: onAvailableAtChange,
  });
  const [now, setNow] = useState(Date.now);
  const attempts = useRef(0);
  const lock = useRef(false);
  const feedback = useHaptics(haptics !== false);
  const enabled = (part: 'press' | 'success' | 'error') =>
    haptics !== false && (typeof haptics !== 'object' || haptics[part] !== false);
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const priorRemaining = useRef(remaining);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      listener.remove();
    };
  }, []);
  useEffect(() => {
    if (priorRemaining.current > 0 && remaining === 0)
      AccessibilityInfo.announceForAccessibility('Resend code available');
    priorRemaining.current = remaining;
  }, [remaining]);
  const action = useAsyncAction(
    async () => {
      await onResend?.();
    },
    {
      minPending,
      resetAfter,
      onSuccess: () => {
        const seconds = Math.min(maxCooldown, cooldown * Math.pow(backoff, ++attempts.current));
        setDeadline(Date.now() + seconds * 1000);
        setNow(Date.now());
        if (enabled('success')) feedback.notification('success');
        AccessibilityInfo.announceForAccessibility('Code sent');
      },
      onError: (error) => {
        if (enabled('error')) feedback.notification('error');
        AccessibilityInfo.announceForAccessibility('Code not sent. Try again');
        onError?.(error);
      },
    },
  );
  const resend = async () => {
    if (disabled || lock.current || Date.now() < deadline || action.status === 'success') return;
    lock.current = true;
    if (enabled('press')) feedback.impact();
    try {
      await action.run();
    } finally {
      lock.current = false;
    }
  };
  return { remaining, status: action.status, resend };
}
