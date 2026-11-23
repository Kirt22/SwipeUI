// swipeui:date-picker@2.0.2
import { useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import NativeDateTimePicker from '@expo/ui/community/datetime-picker';
import { useCSSVariable } from 'uniwind';
import Svg, { Path } from 'react-native-svg';
import { Calendar } from '@/components/swipeui/ui/calendar';
import type { CalendarProps } from '@/components/swipeui/ui/calendar';
import { Field, FieldTrigger } from '@/components/swipeui/ui/field';
import type { FieldProps } from '@/components/swipeui/ui/field';
import { Button } from '@/components/swipeui/ui/button';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { Popover } from '@/components/swipeui/overlay/popover';
import { Sheet } from '@/components/swipeui/sheet/sheet';
import { addDays, isDayAllowed, startOfDay } from '@/components/swipeui/lib/date-utils';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import type { PickerEngine } from '@/components/swipeui/ui/picker-support';
import { usePickerWarning } from '@/components/swipeui/ui/use-picker-warning';
import { useDatePicker } from '@/components/swipeui/ui/use-date-picker';
export { PICKER_SUPPORT, unsupportedPickerProps } from '@/components/swipeui/ui/picker-support';
export type { PickerEngine } from '@/components/swipeui/ui/picker-support';
export type DatePickerProps = Pick<
  CalendarProps,
  'minDate' | 'maxDate' | 'isDateDisabled' | 'firstDayOfWeek' | 'weekStartsOn' | 'locale'
> &
  Pick<
    FieldProps,
    | 'appearance'
    | 'size'
    | 'shape'
    | 'labelPlacement'
    | 'focusRing'
    | 'disabledStyle'
    | 'required'
    | 'success'
    | 'status'
  > & {
    /** Visible and spoken field label. */
    label: string;
    /** Controlled local day. */
    value?: Date | null;
    /** Initial day. @default null */
    defaultValue?: Date | null;
    /** Reports an accepted local day after confirmation. */
    onValueChange?: (value: Date | null) => void;
    /** Native OS picker or token-aware calendar. @default 'native' */
    engine?: PickerEngine;
    /** Controlled presentation. */
    open?: boolean;
    /** Initial presentation. @default false */
    defaultOpen?: boolean;
    /** Reports opening, confirmation or dismissal. */
    onOpenChange?: (open: boolean) => void;
    /** Empty trigger text. @default 'Choose a date' */
    placeholder?: string;
    /** Supporting instructions. */
    helper?: string;
    /** Validation message. */
    error?: string;
    /** Prevent opening and selection. @default false */
    disabled?: boolean;
    /** Custom engine motion; native owns its motion. */
    motion?: MotionOverride;
    /** Trigger feedback. @default true */
    haptics?: boolean;
    /** Auto uses a sheet on phones and an anchored popover on wider screens. */
    presentation?: 'auto' | 'native' | 'popover' | 'sheet';
    /** Close shortly after selecting a date. @default true */
    closeOnSelect?: boolean;
    /** Content delay before closing in milliseconds. @default 250 */
    closeDelay?: number;
    /** Enable default shortcuts or supply named local dates. @default false */
    shortcuts?: boolean | readonly { label: string; value: Date | (() => Date) }[];
    /** Intl options or your own formatter. */
    format?: Intl.DateTimeFormatOptions | ((date: Date) => string);
    /** Show an external clear action. @default false */
    clearable?: boolean;
    /** Shortcut and clear labels. */
    messages?: { today?: string; tomorrow?: string; nextWeek?: string; clear?: string };
    /** Root classes. */
    className?: string;
    /** Native layout escape hatch. */
    style?: StyleProp<ViewStyle>;
    /** Trigger ID. */
    testID?: string;
  };
function DateSession({
  initial,
  engine,
  onAccept,
  onCancel,
  label,
  minDate,
  maxDate,
  isDateDisabled,
  firstDayOfWeek,
  locale,
  motion,
  haptics,
  testID,
  closeOnSelect = false,
  weekStartsOn,
}: DatePickerProps & {
  initial: Date;
  engine: PickerEngine;
  onAccept: (date: Date) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const color = useCSSVariable('--color-primary');
  const allowed = isDayAllowed(draft, minDate, maxDate, isDateDisabled);
  const accept = (date: Date) => {
    if (isDayAllowed(date, minDate, maxDate, isDateDisabled)) onAccept(startOfDay(date));
  };
  return (
    <View className="gap-4">
      {engine === 'native' ? (
        <NativeDateTimePicker
          value={draft}
          mode="date"
          minimumDate={minDate}
          maximumDate={maxDate}
          locale={Platform.OS === 'ios' ? locale : undefined}
          accentColor={String(color)}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          presentation={Platform.OS === 'android' ? 'dialog' : 'inline'}
          onDismiss={onCancel}
          onValueChange={(_event, date) => {
            if (date) {
              setDraft(date);
              if (Platform.OS === 'android') {
                accept(date);
                onCancel();
              }
            }
          }}
          testID={testID ? `${testID}-native` : undefined}
        />
      ) : (
        <Calendar
          surface="plain"
          caption={false}
          value={draft}
          onValueChange={(date) => {
            if (date) {
              setDraft(date);
              if (closeOnSelect) onAccept(date);
            }
          }}
          minDate={minDate}
          maxDate={maxDate}
          isDateDisabled={isDateDisabled}
          firstDayOfWeek={firstDayOfWeek}
          weekStartsOn={weekStartsOn}
          locale={locale}
          motion={motion}
          haptics={haptics}
          testID={testID ? `${testID}-calendar` : undefined}
        />
      )}
      {!(engine === 'custom' && closeOnSelect) &&
      !(engine === 'native' && Platform.OS === 'android') ? (
        <View className="flex-row flex-wrap justify-end gap-2">
          <Button variant="ghost" motion={motion} onPress={onCancel}>
            Cancel
          </Button>
          <Button
            disabled={!allowed}
            motion={motion}
            accessibilityLabel={`Apply ${label}`}
            onPress={() => accept(draft)}
          >
            Apply
          </Button>
        </View>
      ) : null}
    </View>
  );
}

/** A field trigger with an anchored calendar, phone sheet or native date engine. */
export function DatePicker(props: DatePickerProps) {
  const c = useDatePicker(props),
    { width } = useWindowDimensions();
  const requested =
    props.presentation ??
    (props.engine === 'custom' ? 'sheet' : props.engine === 'native' ? 'native' : 'auto');
  const presentation = requested === 'auto' ? (width < 600 ? 'sheet' : 'popover') : requested;
  const engine = presentation === 'native' ? 'native' : 'custom';
  const legacy = props.engine === 'custom' && props.presentation === undefined;
  const instant = props.closeOnSelect ?? !legacy;
  usePickerWarning(engine, props);
  const name = c.selected ? c.format(c.selected) : (props.placeholder ?? 'Choose a date');
  const trigger = (
    <FieldTrigger
      {...({ ref: c.triggerRef } as object)}
      value={
        c.selected ? (
          <SlotText
            text={name}
            wrap={false}
            motion={props.motion}
            textClassName="text-body text-foreground"
          />
        ) : undefined
      }
      placeholder={props.placeholder ?? 'Choose a date'}
      leadingIcon={({ color, size }) => (
        <Svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth={1.8}
        >
          <Path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5" />
        </Svg>
      )}
      open={c.visible && !props.disabled}
      disabled={props.disabled}
      accessibilityLabel={`${props.label}: ${name}`}
      motion={props.motion}
      haptics={props.haptics}
      onPress={() => c.close(true)}
      testID={props.testID}
    />
  );
  const shortcuts =
    props.shortcuts === true
      ? [
          { label: props.messages?.today ?? 'Today', value: () => new Date() },
          { label: props.messages?.tomorrow ?? 'Tomorrow', value: () => addDays(new Date(), 1) },
          { label: props.messages?.nextWeek ?? 'Next week', value: () => addDays(new Date(), 7) },
        ]
      : props.shortcuts || [];
  const body =
    c.visible && !props.disabled ? (
      <View className="gap-4">
        <DateSession
          {...props}
          engine={engine}
          initial={c.initial}
          closeOnSelect={instant}
          onAccept={(date) => {
            if (legacy || engine === 'native') {
              c.setSelected(date);
              c.close(false);
            } else c.pick(date);
          }}
          onCancel={() => c.close(false)}
        />
        {shortcuts.length ? (
          <View className="flex-row flex-wrap justify-center gap-2">
            {shortcuts.map((shortcut) => {
              const date = typeof shortcut.value === 'function' ? shortcut.value() : shortcut.value;
              return (
                <Button
                  key={shortcut.label}
                  size="sm"
                  variant="secondary"
                  disabled={!c.allowed(date)}
                  onPress={() => c.pick(date)}
                >
                  {shortcut.label}
                </Button>
              );
            })}
          </View>
        ) : null}
      </View>
    ) : null;
  return (
    <Field
      label={props.label}
      helper={props.helper}
      error={props.error}
      disabled={props.disabled}
      appearance={props.appearance}
      size={props.size}
      shape={props.shape}
      labelPlacement={props.labelPlacement}
      focusRing={props.focusRing}
      disabledStyle={props.disabledStyle}
      required={props.required}
      success={props.success}
      status={props.status}
      className={props.className}
      style={props.style}
    >
      {presentation === 'popover' ? (
        <Popover
          anchor={trigger}
          returnFocusRef={c.triggerRef}
          triggerLabel={props.label}
          title={props.label}
          showTitle={false}
          open={c.visible && !props.disabled}
          onOpenChange={c.close}
          width={360}
          density="compact"
          motion={props.motion}
        >
          {body}
        </Popover>
      ) : (
        <>
          {trigger}
          {engine === 'native' && Platform.OS === 'android' ? (
            body
          ) : (
            <Sheet
              engine="gorhom"
              label={props.label}
              testID={props.testID ? `${props.testID}-sheet` : undefined}
              open={c.visible && !props.disabled}
              onOpenChange={c.close}
              motion={props.motion}
            >
              {body}
            </Sheet>
          )}
        </>
      )}
      {props.clearable && c.selected ? (
        <View className="self-start">
          <Button
            variant="ghost"
            size="sm"
            disabled={props.disabled}
            accessibilityLabel={props.messages?.clear ?? `Clear ${props.label}`}
            onPress={() => {
              c.setSelected(null);
              c.close(false);
            }}
          >
            {props.messages?.clear ?? 'Clear'}
          </Button>
        </View>
      ) : null}
    </Field>
  );
}
