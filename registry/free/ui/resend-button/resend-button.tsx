// swipeui:resend-button@1.0.1
import { LayoutAnimationConfig } from 'react-native-reanimated';
import { Button } from '@/components/swipeui/ui/button';
import type { ButtonProps } from '@/components/swipeui/ui/button';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { Text } from '@/components/swipeui/ui/text';
import { cn } from '@/components/swipeui/lib/cn';
import { useResendButton } from '@/components/swipeui/ui/use-resend-button';
import type { ResendOptions } from '@/components/swipeui/ui/use-resend-button';

export type ResendButtonProps = Omit<ButtonProps, 'children' | 'onPress' | 'haptics' | 'loading'> &
  ResendOptions & {
    /** Custom countdown text; seconds are rounded up. @default minutes:seconds */
    format?: (remaining: number) => string;
    /** Independently override available, countdown prefix, pending, success and error text. @default English labels */
    labels?: Partial<{
      idle: string;
      countdown: string;
      pending: string;
      success: string;
      error: string;
    }>;
    /** Roll countdown digits independently of label/arrival motion. @default true */
    countMotion?: boolean;
  };
/** A resend action whose availability follows an absolute deadline. */
export function ResendButton({
  availableAt,
  onAvailableAtChange,
  cooldown,
  backoff,
  maxCooldown,
  onResend,
  onError,
  minPending,
  resetAfter,
  disabled = false,
  haptics = true,
  format = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`,
  labels,
  countMotion = true,
  variant = 'plain',
  motion,
  textClassName,
  ...props
}: ResendButtonProps) {
  const { remaining, status, resend } = useResendButton({
    availableAt,
    onAvailableAtChange,
    cooldown,
    backoff,
    maxCooldown,
    onResend,
    onError,
    minPending,
    resetAfter,
    disabled,
    haptics,
  });
  const words = {
    idle: 'Resend code',
    countdown: 'Resend code in',
    pending: 'Sending code',
    success: 'Code sent',
    error: 'Try again',
    ...labels,
  };
  const label =
    status === 'pending'
      ? words.pending
      : status === 'success'
        ? words.success
        : status === 'error'
          ? words.error
          : remaining > 0
            ? `${words.countdown} ${format(remaining)}`
            : words.idle;
  const countdown = remaining > 0 && status === 'idle';
  return (
    <Button
      {...props}
      className={cn(
        props.className,
        !disabled && status === 'success' && 'opacity-100 disabled:opacity-100',
      )}
      disabledStyle={!disabled && status === 'success' ? 'dim' : props.disabledStyle}
      variant={status === 'error' ? 'tinted' : variant}
      tone={status === 'error' ? 'destructive' : status === 'success' ? 'success' : props.tone}
      disabled={disabled || remaining > 0 || status === 'success'}
      loading={status === 'pending'}
      loadingLabel={words.pending}
      singleLine
      onPress={() => {
        void resend();
      }}
      haptics={false}
      motion={motion}
      textClassName={textClassName}
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityLiveRegion="none"
    >
      {countdown ? (
        <LayoutAnimationConfig skipEntering skipExiting>
          <SlotText
            text={label}
            wrap={false}
            motion={countMotion ? motion : 'none'}
            textClassName={textClassName}
            testID={props.testID ? `${props.testID}-countdown` : undefined}
          />
        </LayoutAnimationConfig>
      ) : (
        <Text numberOfLines={1} ellipsizeMode="clip" className={textClassName}>
          {label}
        </Text>
      )}
    </Button>
  );
}
