// swipeui:time-picker@2.0.7
import { useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import { FlatList, Platform, View, useWindowDimensions } from 'react-native';
import type { ScrollView } from 'react-native';
import { readsOn } from '@/components/swipeui/lib/reads-on';
import { textScale } from '@/components/swipeui/lib/tokens';
import NativeDateTimePicker from '@expo/ui/community/datetime-picker';
import { useCSSVariable } from 'uniwind';
import { Button } from '@/components/swipeui/ui/button';
import { Field, FieldTrigger } from '@/components/swipeui/ui/field';
import { Popover } from '@/components/swipeui/overlay/popover';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import Svg, { Path } from 'react-native-svg';
import { useTimePicker, timeMinutes, timeKey } from '@/components/swipeui/ui/use-time-picker';
import { Text } from '@/components/swipeui/ui/text';
import { Sheet, SheetScrollView } from '@/components/swipeui/sheet/sheet';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { usePickerWarning } from '@/components/swipeui/ui/use-picker-warning';
import type { DatePickerProps } from '@/components/swipeui/ui/date-picker';
/** Wall-clock time, independent of a calendar date or daylight-saving transition. */
export type TimeValue = {
  /** Hour in the 24-hour domain, 0–23. */
  hour: number;
  /** Minute, 0–59. */
  minute: number;
};
export type LegacyTimePickerProps = Omit<
  DatePickerProps,
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'minDate'
  | 'maxDate'
  | 'isDateDisabled'
  | 'firstDayOfWeek'
  | 'presentation'
> & {
  /** Controlled wall-clock time. */
  value?: TimeValue | null;
  /** Initial time. @default null */
  defaultValue?: TimeValue | null;
  /** Reports confirmed time; no implicit time zone conversion. */
  onValueChange?: (value: TimeValue | null) => void;
  /** Minute detents, a positive divisor of 60. Custom engine only. @default 1 */
  minuteInterval?: number;
  /** Custom/Android hour display style; native iOS follows locale/system settings. @default true */
  is24Hour?: boolean;
};
/** Validate rather than silently wrap an invalid wall-clock time. */
export function validateTime(value: TimeValue) {
  if (
    !Number.isInteger(value.hour) ||
    value.hour < 0 ||
    value.hour > 23 ||
    !Number.isInteger(value.minute) ||
    value.minute < 0 ||
    value.minute > 59
  )
    throw new RangeError('Time requires hour 0–23 and minute 0–59.');
  return value;
}
function Wheel({
  values,
  value,
  onChange,
  label,
  labels,
  haptics,
  testID,
  locale,
}: {
  values: number[];
  value: number;
  onChange: (value: number) => void;
  label: string;
  labels?: string[];
  haptics?: boolean;
  testID?: string;
  locale?: string;
}) {
  const number = new Intl.NumberFormat(locale, {
    minimumIntegerDigits: 2,
    maximumFractionDigits: 0,
  });
  const row = 44 * Math.max(1, textScale(useWindowDimensions().fontScale));
  const [foreground, accent, surface] = useCSSVariable([
    '--color-foreground',
    '--color-accent',
    '--color-surface',
  ]).map(String);
  // The numbers scroll through the band, so a strong accent changes the band and not the text.
  const band = readsOn(foreground ?? '', accent ?? '', 4.5, surface)
    ? 'bg-accent'
    : 'bg-foreground/16';
  const feedback = useHaptics(haptics);
  const index = Math.max(0, values.indexOf(value));
  const choose = (i: number) => {
    const next = values[Math.max(0, Math.min(values.length - 1, i))];
    if (next !== undefined && next !== value) {
      onChange(next);
      feedback.selection();
    }
  };
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{
        min: values[0],
        max: values[values.length - 1],
        now: value,
        text: labels?.[index] ?? number.format(value),
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') choose(index + 1);
        if (event.nativeEvent.actionName === 'decrement') choose(index - 1);
      }}
      style={{ flex: 1 }}
      testID={testID}
    >
      <Text className="text-center text-footnote text-muted-foreground">{label}</Text>
      <View style={{ height: row * 3 }}>
        <View
          pointerEvents="none"
          testID={testID ? `${testID}-band` : undefined}
          className={`absolute inset-x-0 rounded-control ${band}`}
          style={{ top: row, height: row }}
        />
        <FlatList
          key={`${row}`}
          data={values}
          keyExtractor={String}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          initialScrollIndex={index}
          getItemLayout={(_data, i) => ({ length: row, offset: row * i, index: i })}
          contentContainerStyle={{ paddingVertical: row }}
          bounces={false}
          alwaysBounceVertical={false}
          overScrollMode="never"
          snapToInterval={row}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          onMomentumScrollEnd={(event) =>
            choose(Math.round(event.nativeEvent.contentOffset.y / row))
          }
          onScrollEndDrag={(event) => {
            if (Math.abs(event.nativeEvent.velocity?.y ?? 0) < 0.01)
              choose(Math.round(event.nativeEvent.contentOffset.y / row));
          }}
          renderItem={({ item, index: i }) => (
            <View style={{ height: row, justifyContent: 'center' }}>
              <Text className="text-center text-title-2">{labels?.[i] ?? number.format(item)}</Text>
            </View>
          )}
        />
      </View>
    </View>
  );
}
function TimeSession({
  initial,
  onAccept,
  onCancel,
  engine = 'native',
  minuteInterval = 1,
  is24Hour = true,
  ...props
}: LegacyTimePickerProps & {
  initial: TimeValue;
  onAccept: (value: TimeValue) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<TimeValue>({
    hour: initial.hour,
    minute:
      engine === 'custom'
        ? Math.floor(initial.minute / minuteInterval) * minuteInterval
        : initial.minute,
  });
  const color = useCSSVariable('--color-primary');
  const date = new Date(2000, 0, 1, draft.hour, draft.minute);
  const hours = Array.from({ length: is24Hour ? 24 : 12 }, (_, i) => (is24Hour ? i : i + 1));
  return (
    <View className="gap-4">
      {engine === 'native' ? (
        <View
          className="items-center"
          testID={props.testID ? `${props.testID}-native-center` : undefined}
        >
          <NativeDateTimePicker
            mode="time"
            value={date}
            locale={Platform.OS === 'ios' ? props.locale : undefined}
            is24Hour={Platform.OS === 'android' ? is24Hour : undefined}
            accentColor={String(color)}
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            presentation={Platform.OS === 'android' ? 'dialog' : 'inline'}
            onDismiss={onCancel}
            onValueChange={(_event, next) => {
              if (next) {
                const time = { hour: next.getHours(), minute: next.getMinutes() };
                setDraft(time);
                if (Platform.OS === 'android') onAccept(time);
              }
            }}
            testID={props.testID ? `${props.testID}-native` : undefined}
          />
        </View>
      ) : (
        <View className="flex-row gap-2">
          <Wheel
            values={hours}
            value={is24Hour ? draft.hour : draft.hour % 12 || 12}
            onChange={(hour) =>
              setDraft({
                ...draft,
                hour: is24Hour ? hour : (hour % 12) + (draft.hour >= 12 ? 12 : 0),
              })
            }
            label="Hour"
            locale={props.locale}
            haptics={props.haptics}
            testID={props.testID ? `${props.testID}-hour` : undefined}
          />
          <Wheel
            values={Array.from({ length: 60 / minuteInterval }, (_, i) => i * minuteInterval)}
            value={draft.minute}
            onChange={(minute) => setDraft({ ...draft, minute })}
            label="Minute"
            locale={props.locale}
            haptics={props.haptics}
            testID={props.testID ? `${props.testID}-minute` : undefined}
          />
          {!is24Hour ? (
            <Wheel
              values={[0, 1]}
              labels={['AM', 'PM']}
              value={draft.hour >= 12 ? 1 : 0}
              onChange={(period) => setDraft({ ...draft, hour: (draft.hour % 12) + period * 12 })}
              label="Period"
              locale={props.locale}
              haptics={props.haptics}
            />
          ) : null}
        </View>
      )}
      {!(engine === 'native' && Platform.OS === 'android') ? (
        <View className="flex-row flex-wrap justify-end gap-2">
          <Button variant="ghost" motion={props.motion} onPress={onCancel}>
            Cancel
          </Button>
          <Button
            motion={props.motion}
            accessibilityLabel={`Apply ${props.label}`}
            onPress={() => onAccept(draft)}
          >
            Apply
          </Button>
        </View>
      ) : null}
    </View>
  );
}
/** OS native time picker or custom snap wheels behind one explicit wall-clock API. */
function LegacyTimePicker({
  value,
  defaultValue = null,
  onValueChange,
  open,
  defaultOpen = false,
  onOpenChange,
  engine = 'native',
  placeholder = 'Choose a time',
  disabled,
  className,
  style,
  ...props
}: LegacyTimePickerProps) {
  const screen = useWindowDimensions();
  const [selected, setSelected] = useControllableState<TimeValue | null>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [visible, setVisible] = useControllableState({
    value: open,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  if (selected) validateTime(selected);
  if (
    props.minuteInterval !== undefined &&
    (!Number.isInteger(props.minuteInterval) ||
      props.minuteInterval <= 0 ||
      60 % props.minuteInterval !== 0)
  )
    throw new RangeError('minuteInterval must be a positive divisor of 60.');
  usePickerWarning(engine, props);
  const text = selected
    ? new Intl.DateTimeFormat(props.locale, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: props.is24Hour === false,
      }).format(new Date(2000, 0, 1, selected.hour, selected.minute))
    : placeholder;
  const now = new Date();
  const session =
    visible && !disabled ? (
      <TimeSession
        {...props}
        engine={engine}
        initial={selected ?? { hour: now.getHours(), minute: now.getMinutes() }}
        onAccept={(time) => {
          setSelected(time);
          setVisible(false);
        }}
        onCancel={() => setVisible(false)}
      />
    ) : null;
  return (
    <Field
      label={props.label}
      helper={props.helper}
      error={props.error}
      disabled={disabled}
      className={className}
      style={style}
    >
      <FieldTrigger
        value={text}
        placeholder={placeholder}
        disabled={disabled}
        accessibilityLabel={`${props.label}: ${text}`}
        open={visible && !disabled}
        motion={props.motion}
        haptics={props.haptics}
        onPress={() => setVisible(true)}
        testID={props.testID}
      />
      {engine === 'native' && Platform.OS === 'android' ? (
        session
      ) : (
        <Sheet
          engine="gorhom"
          label={props.label}
          snapPoints={[
            Math.min(
              screen.height * 0.55,
              engine === 'native' ? 360 : 44 * Math.max(1, textScale(screen.fontScale)) * 3 + 160,
            ),
          ]}
          closeButton
          testID={props.testID ? `${props.testID}-sheet` : undefined}
          open={visible && !disabled}
          onOpenChange={setVisible}
          motion={props.motion}
        >
          {session}
        </Sheet>
      )}
    </Field>
  );
}

export type TimePickerProps<T extends string | TimeValue = string> = Omit<
  LegacyTimePickerProps,
  'value' | 'defaultValue' | 'onValueChange' | 'presentation'
> & {
  /** Canonical HH:mm value; 1.x object values remain accepted. */ value?: T | null;
  /** Initial wall-clock value. @default null */ defaultValue?: T | null;
  /** Reports a canonical string, or object for a legacy object input. */ onValueChange?: (
    value: T | null,
  ) => void;
  /** List, flat wheel, or the native engine. @default 'list' */ presentation?:
    'native' | 'list' | 'wheel';
  /** Positive divisor of 60. @default 15 */ minuteStep?: number;
  /** Locale cycle or explicit 12/24-hour display. @default 'auto' */ hourCycle?:
    'auto' | 'h12' | 'h23';
  /** Earliest wall-clock choice, inclusive. */ minTime?: string;
  /** Latest wall-clock choice, inclusive. */ maxTime?: string;
};
/** FieldTrigger time selection with bounded, centered lists and flat snapping wheels. */
export function TimePicker<T extends string | TimeValue = string>(props: TimePickerProps<T>) {
  if (props.engine && props.presentation === undefined) {
    const { value, defaultValue, onValueChange, ...rest } = props;
    return (
      <LegacyTimePicker
        {...rest}
        value={
          value == null
            ? value
            : { hour: Math.floor(timeMinutes(value) / 60), minute: timeMinutes(value) % 60 }
        }
        defaultValue={
          defaultValue == null
            ? defaultValue
            : {
                hour: Math.floor(timeMinutes(defaultValue) / 60),
                minute: timeMinutes(defaultValue) % 60,
              }
        }
        onValueChange={(next) =>
          onValueChange?.(
            (next && typeof (value ?? defaultValue) !== 'object'
              ? timeKey(timeMinutes(next))
              : next) as T | null,
          )
        }
      />
    );
  }
  return <TimePickerControl {...props} />;
}
function TimePickerControl<T extends string | TimeValue>(props: TimePickerProps<T>) {
  const c = useTimePicker(props),
    { width, height, fontScale: systemScale } = useWindowDimensions(),
    fontScale = textScale(systemScale);
  const text = c.selected === null ? (props.placeholder ?? 'Choose a time') : c.format(c.selected);
  const trigger = (
    <FieldTrigger
      {...({ ref: c.triggerRef } as object)}
      value={
        c.selected === null ? undefined : (
          <SlotText
            text={text}
            wrap={false}
            motion={props.motion}
            textClassName="text-body text-foreground"
          />
        )
      }
      placeholder={props.placeholder ?? 'Choose a time'}
      open={c.open && !props.disabled}
      disabled={props.disabled}
      accessibilityLabel={`${props.label}: ${text}`}
      onPress={() => c.setOpen(true)}
      motion={props.motion}
      haptics={props.haptics}
      testID={props.testID}
      leadingIcon={({ color, size }) => (
        <Svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth={1.8}
        >
          <Path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2" />
        </Svg>
      )}
    />
  );
  const body =
    c.open && !props.disabled ? (
      props.presentation === 'native' ? (
        <TimeSession
          {...props}
          value={undefined}
          defaultValue={undefined}
          onValueChange={undefined}
          engine="native"
          initial={{ hour: Math.floor((c.selected ?? 540) / 60), minute: (c.selected ?? 540) % 60 }}
          onAccept={(next) => c.accept(timeMinutes(next))}
          onCancel={() => c.setOpen(false)}
        />
      ) : props.presentation === 'wheel' ? (
        <FlatTimeWheel
          control={c}
          label={props.label}
          haptics={props.haptics}
          testID={props.testID}
        />
      ) : (
        <TimeList control={c} testID={props.testID} />
      )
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
      className={props.className}
      style={props.style}
    >
      {width >= 600 ? (
        <Popover
          triggerLabel={props.label}
          title={props.label}
          anchor={trigger}
          returnFocusRef={c.triggerRef}
          open={c.open && !props.disabled}
          onOpenChange={c.setOpen}
          maxContentHeight={360}
        >
          {body}
        </Popover>
      ) : (
        <>
          {trigger}
          <Sheet
            engine="gorhom"
            label={props.label}
            snapPoints={[
              Math.min(
                height * 0.55,
                props.presentation === 'native'
                  ? 360
                  : props.presentation === 'wheel'
                    ? 44 * Math.max(1, fontScale) * 3 + 160
                    : 44 * Math.max(1, fontScale) * 6 + 96,
              ),
            ]}
            closeButton
            testID={props.testID ? `${props.testID}-sheet` : undefined}
            open={c.open && !props.disabled}
            onOpenChange={c.setOpen}
          >
            {body}
          </Sheet>
        </>
      )}
      {props.clearable && c.value !== null ? (
        <View className="self-start">
          <Button
            variant="ghost"
            size="sm"
            disabled={props.disabled}
            onPress={() => {
              c.clear();
              c.setOpen(false);
            }}
          >
            Clear
          </Button>
        </View>
      ) : null}
    </Field>
  );
}
function TimeList({
  control: c,
  testID,
}: {
  control: ReturnType<typeof useTimePicker>;
  testID?: string;
}) {
  const candidate = c.values.findIndex((n) => n >= (c.selected ?? 540));
  const [active, setActive] = useState(
    candidate < 0 ? Math.max(0, c.values.length - 1) : candidate,
  );
  const refs = useRef(new Map<number, ComponentRef<typeof View>>());
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const screen = useWindowDimensions();
  const row = 44 * Math.max(1, textScale(screen.fontScale));
  const viewport = Math.max(row, Math.min(row * 6, screen.height * 0.55 - 96));
  return (
    <SheetScrollView
      showsVerticalScrollIndicator={false}
      {...({ ref: list } as object)}
      testID={testID ? `${testID}-list` : undefined}
      style={{ height: viewport, flexGrow: 0 }}
      contentOffset={{
        x: 0,
        y: Math.max(0, Math.min(c.values.length - Math.floor(viewport / row), active - 2)) * row,
      }}
      bounces={false}
      alwaysBounceVertical={false}
      overScrollMode="never"
      keyboardShouldPersistTaps="handled"
    >
      {c.values.map((item, index) => (
        <Pressable
          key={item}
          ref={(node) => {
            if (node) refs.current.set(index, node);
            else refs.current.delete(index);
          }}
          tabIndex={Platform.OS === 'web' ? (active === index ? 0 : -1) : undefined}
          onFocus={() => setActive(index)}
          style={{ minHeight: row }}
          accessibilityRole="radio"
          accessibilityLabel={c.format(item)}
          accessibilityState={{ checked: item === c.selected }}
          onPress={() => c.accept(item)}
          haptics={false}
          {...({
            onKeyDown: (event: {
              nativeEvent?: { key?: string };
              key?: string;
              preventDefault?: () => void;
            }) => {
              const key = event.key ?? event.nativeEvent?.key;
              if (key === 'ArrowDown' || key === 'ArrowUp') {
                event.preventDefault?.();
                const next =
                  (index + (key === 'ArrowDown' ? 1 : -1) + c.values.length) % c.values.length;
                setActive(next);
                refs.current.get(next)?.focus();
                list.current?.scrollTo({ y: next * row, animated: false });
              }
            },
          } as object)}
          className={
            item === c.selected
              ? 'min-h-control-md items-center justify-center rounded-control bg-primary/12 px-4'
              : 'min-h-control-md items-center justify-center px-4'
          }
          testID={testID ? `${testID}-${String(item)}` : undefined}
        >
          <Text
            className={
              item === c.selected
                ? 'text-center font-semibold text-primary'
                : 'text-center text-foreground'
            }
          >
            {c.format(item)}
          </Text>
        </Pressable>
      ))}
    </SheetScrollView>
  );
}
function FlatTimeWheel({
  control: c,
  label,
  haptics,
  testID,
}: {
  control: ReturnType<typeof useTimePicker>;
  label: string;
  haptics?: boolean;
  testID?: string;
}) {
  const [draft, setDraft] = useState(
    c.values.reduce(
      (best, n) =>
        Math.abs(n - (c.selected ?? 540)) < Math.abs(best - (c.selected ?? 540)) ? n : best,
      c.values[0] ?? 0,
    ),
  );
  const change = (n: number) => {
    const nearest = c.values.reduce(
      (best, v) => (Math.abs(v - n) < Math.abs(best - n) ? v : best),
      c.values[0] ?? 0,
    );
    setDraft(nearest);
  };
  const hours = [
      ...new Set(
        c.values.map((n) => (c.hour12 ? Math.floor(n / 60) % 12 || 12 : Math.floor(n / 60))),
      ),
    ],
    minutes = c.values
      .filter((n) => Math.floor(n / 60) === Math.floor(draft / 60))
      .map((n) => n % 60);
  return (
    <View className="gap-4">
      <View className="flex-row gap-2">
        <Wheel
          values={hours}
          value={c.hour12 ? Math.floor(draft / 60) % 12 || 12 : Math.floor(draft / 60)}
          labels={hours.map((h) => String(c.hour12 ? h % 12 || 12 : h).padStart(2, '0'))}
          onChange={(h) =>
            change((c.hour12 ? (h % 12) + (draft >= 720 ? 12 : 0) : h) * 60 + (draft % 60))
          }
          label="Hour"
          haptics={haptics}
          testID={testID ? `${testID}-hour` : undefined}
        />
        <Wheel
          values={minutes}
          value={draft % 60}
          onChange={(m) => change(Math.floor(draft / 60) * 60 + m)}
          label="Minute"
          haptics={haptics}
          testID={testID ? `${testID}-minute` : undefined}
        />
        {c.hour12 ? (
          <Wheel
            values={[0, 1]}
            labels={['AM', 'PM']}
            value={draft >= 720 ? 1 : 0}
            onChange={(period) =>
              change(((Math.floor(draft / 60) % 12) + period * 12) * 60 + (draft % 60))
            }
            label="Period"
            haptics={haptics}
          />
        ) : null}
      </View>
      <Button
        accessibilityLabel={`Apply ${label}`}
        disabled={c.values.length === 0}
        onPress={() => c.accept(draft)}
      >
        Apply
      </Button>
    </View>
  );
}
