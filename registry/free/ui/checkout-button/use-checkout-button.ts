// swipeui:checkout-button@2.1.1
import { useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useAsyncAction } from '@/components/swipeui/hooks/use-async-action';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
export type CheckoutOptions = {
  /** Checkout work; return the payment promise. @default undefined */
  onPress?: () => void | Promise<void>;
  /** Reports the latest completed payment. @default undefined */
  onSuccess?: () => void;
  /** Reports the latest failure. @default undefined */
  onError?: (error: unknown) => void;
  /** Pending visibility in milliseconds. @default 1200 */
  minPending?: number;
  /** Feedback lifetime in milliseconds; undefined retains the result. @default undefined */
  resetAfter?: number;
  /** Shake once when payment fails. @default true */
  shakeOnError?: boolean;
  /** Disables activation. @default false */
  disabled?: boolean;
  /** Shared motion override. @default app feel */
  motion?: MotionOverride;
  /** Independent press/success/error notifications or global switch. @default true */
  haptics?:
    | boolean
    | {
        /** Impact for an accepted checkout. @default true */
        press?: boolean;
        /** Success notification after work settles. @default true */
        success?: boolean;
        /** Error notification after failed work. @default true */
        error?: boolean;
      };
};
/** Serial payment intent and unmount-safe feedback; caller owns payment reconciliation. */
export function useCheckoutButton({
  onPress,
  onSuccess,
  onError,
  minPending = 1200,
  resetAfter,
  shakeOnError = true,
  disabled = false,
  motion,
  haptics = true,
}: CheckoutOptions) {
  const lock = useRef(false);
  const feedback = useHaptics(haptics !== false);
  const { spring, timing, reduced } = useMotion('morph', motion);
  const shake = useSharedValue(0);
  const enabled = (part: 'press' | 'success' | 'error') =>
    haptics !== false && (typeof haptics !== 'object' || haptics[part] !== false);
  const action = useAsyncAction(
    async () => {
      await onPress?.();
    },
    {
      minPending,
      resetAfter,
      onSuccess: () => {
        AccessibilityInfo.announceForAccessibility('Payment complete');
        if (enabled('success')) feedback.notification('success');
        onSuccess?.();
      },
      onError: (error) => {
        AccessibilityInfo.announceForAccessibility('Payment failed. Try again');
        if (enabled('error')) feedback.notification('error');
        if (shakeOnError && !reduced)
          shake.set(
            withTiming(-4, timing, (finished) => {
              if (finished) shake.set(withSpring(0, spring));
            }),
          );
        onError?.(error);
      },
    },
  );
  useEffect(() => {
    if (reduced || !shakeOnError) shake.set(0);
  }, [reduced, shakeOnError, shake]);
  const pay = async () => {
    if (disabled || lock.current || action.status === 'success') return;
    lock.current = true;
    if (enabled('press')) feedback.impact();
    try {
      await action.run();
    } finally {
      lock.current = false;
    }
  };
  return { status: action.status, pay, shake };
}
