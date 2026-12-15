// swipeui:otp-input@2.1.1
import { forwardRef, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, TextInput, View } from 'react-native';
import { MAX_FONT_SIZE_MULTIPLIER } from '@/components/swipeui/lib/tokens';
import {
  Field,
  FIELD_ALIGN_ROW,
  FieldShake,
  FieldSurface,
  useErrorPulse,
  useField,
} from '@/components/swipeui/ui/field';
import type { FieldAlign } from '@/components/swipeui/ui/field';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { Text } from '@/components/swipeui/ui/text';
import type { TextFieldProps, TextFieldRef } from '@/components/swipeui/ui/text-field';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { cn } from '@/components/swipeui/lib/cn';

/** Where the cells sit in their row. */
export type OtpInputAlign = FieldAlign;


export type OtpInputProps = Omit<
  TextFieldProps,
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'onChangeText'
  | 'prefix'
  | 'suffix'
  | 'secureTextEntry'
  | 'autoComplete'
  | 'textContentType'
  | 'multiline'
  | 'maxLength'
> & {
  /** Digit string. */
  value?: string;
  /** Initial digit string. @default '' */
  defaultValue?: string;
  /** Reports normalized digits. */
  onValueChange?: (value: string) => void;
  /** Number of digits. @default 6 */
  length?: number;
  /** Called once per newly completed digit string, never on initial render. */
  onComplete?: (value: string) => void;
  /** Shake the cells, with an error haptic, each time a new error arrives. @default true */
  shakeOnError?: boolean;
  /** Where the row of cells sits; the label and message follow. @default 'center' */
  align?: OtpInputAlign;
};
/** Visual cells backed by one real native input for system autofill, paste and screen readers. */
export const OtpInput = forwardRef<TextFieldRef, OtpInputProps>(function OtpInput(
  { label = 'Verification code', helper, error, required, className, style, ...props },
  ref,
) {
  return (
    <Field
      label={label}
      // The label and message line up with the cells.
      align={props.align ?? 'center'}
      helper={helper}
      error={error}
      required={required}
      disabled={props.disabled}
      className={className}
      style={style}
    >
      <OtpControl {...props} ref={ref} />
    </Field>
  );
});
const OtpControl = forwardRef<TextFieldRef, OtpInputProps>(function OtpControl(
  {
    value,
    defaultValue = '',
    onValueChange,
    onComplete,
    length = 6,
    disabled,
    testID,
    onFocus,
    onBlur,
    onSubmitEditing,
    autoFocus,
    nextRef,
    inputStyle,
    inputClassName,
    controlClassName: _controlClassName,
    clearable: _clearable,
    motion,
    haptics,
    shakeOnError = true,
    align = 'center',
    ...props
  },
  ref,
) {
  const field = useField();
  const [text, setText] = useControllableState({ value, defaultValue, onChange: onValueChange });
  const [focused, setFocused] = useState(false);
  const completed = useRef<string | undefined>(undefined);
  const inactive = Boolean(disabled || field?.disabled || props.editable === false);
  const pulse = useErrorPulse(field?.error);
  const feedback = useHaptics(
    haptics !== false && (typeof haptics !== 'object' || haptics.error !== false),
  );
  useEffect(() => {
    if (pulse > 0) feedback.notification('error');
  }, [pulse, feedback]);
  if (!Number.isInteger(length) || length < 1 || length > 12)
    throw new RangeError('OtpInput length must be an integer from 1 to 12.');
  const count = length;
  const normalized = text.normalize('NFKC').replace(/\D/g, '').slice(0, count);
  const autofill =
    Platform.OS === 'ios'
      ? { textContentType: 'oneTimeCode' as const }
      : { autoComplete: 'sms-otp' as const };
  return (
    <View>
      <FieldShake pulse={pulse} enabled={shakeOnError} motion={motion}>
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className={cn('flex-row flex-wrap gap-2', FIELD_ALIGN_ROW[align])}
          testID={testID ? `${testID}-cells` : undefined}
        >
          {Array.from({ length: count }, (_, index) => (
            <FieldSurface
              key={index}
              size="lg"
              focused={focused && index === Math.min(normalized.length, count - 1)}
              status={field?.invalid ? 'invalid' : 'idle'}
              disabled={inactive}
              motion={motion}
              className="min-w-11 justify-center px-2"
              testID={testID ? `${testID}-cell-${index}` : undefined}
            >
              <Text
                className={cn(
                  'text-center font-mono text-title-2',
                  field?.invalid ? 'text-destructive' : inactive ? 'text-muted-foreground' : 'text-foreground',
                )}
              >
                {normalized[index] ?? ' '}
              </Text>
            </FieldSurface>
          ))}
        </View>
      </FieldShake>
      <TextInput
        maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER.text}
        {...props}
        underlineColorAndroid="transparent"
        {...autofill}
        ref={ref}
        nativeID={field?.id}
        accessibilityLabel={props.accessibilityLabel ?? field?.label}
        accessibilityHint={props.accessibilityHint ?? field?.description}
        accessibilityState={{ disabled: inactive }}
        value={normalized}
        editable={!inactive}
        autoFocus={autoFocus}
        maxLength={count * 4}
        keyboardType="number-pad"
        autoCorrect={false}
        caretHidden
        testID={testID}
        className={inputClassName}
        returnKeyType={props.returnKeyType ?? (nextRef ? 'next' : 'done')}
        style={[
          {
            position: 'absolute',
            top: 0,
            start: 0,
            width: '100%',
            height: '100%',
            color: 'transparent',
          },
          inputStyle,
        ]}
        onChangeText={(raw) => {
          if (inactive) return;
          const next = raw.normalize('NFKC').replace(/\D/g, '').slice(0, count);
          setText(next);
          if (next.length < count) completed.current = undefined;
          else if (next !== completed.current) {
            completed.current = next;
            onComplete?.(next);
          }
        }}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        onSubmitEditing={(event) => {
          onSubmitEditing?.(event);
          if (!event.isDefaultPrevented?.()) {
            if (nextRef) nextRef.current?.focus();
            else Keyboard.dismiss();
          }
        }}
      />
    </View>
  );
});
