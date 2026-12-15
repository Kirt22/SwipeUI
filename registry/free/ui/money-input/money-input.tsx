// swipeui:money-input@2.0.1
import { forwardRef, useMemo, useState } from 'react';
import { I18nManager, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { TextField } from '@/components/swipeui/ui/text-field';
import type { TextFieldProps, TextFieldRef } from '@/components/swipeui/ui/text-field';
import { Button } from '@/components/swipeui/ui/button';
import { FieldGlyph } from '@/components/swipeui/ui/field';
import { Text } from '@/components/swipeui/ui/text';
import { Popover } from '@/components/swipeui/overlay/popover';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import {
  createMoneyFormat,
  currencyFlag,
  currencySymbol,
  formatMinorUnits,
  minorUnitsDraft,
  parseMinorUnits,
} from '@/components/swipeui/ui/money-format';

/** The most currencies the menu lists; a longer list belongs in a searchable sheet. */
export const MONEY_MENU_LIMIT = 5;

/** Built-in strings, so the field can be translated. */
export type MoneyInputMessages = {
  /** Shown when a typed amount is incomplete or outside `min`/`max`. */
  invalid: string;
  /** The currency button's spoken name; receives the current code. */
  currency: (code: string) => string;
  /** The currency menu's heading, spoken when it opens. */
  chooseCurrency: string;
};

export const MONEY_INPUT_MESSAGES: MoneyInputMessages = {
  invalid: 'Enter a complete amount within the allowed range',
  currency: (code) => `Currency, ${code}`,
  chooseCurrency: 'Choose a currency',
};

export type MoneyInputProps = Omit<
  TextFieldProps,
  'value' | 'defaultValue' | 'onValueChange' | 'onChangeText'
> & {
  /** Safe integer minor units, or null for no amount. */
  value?: number | null;
  /** Initial amount in minor units. @default null */
  defaultValue?: number | null;
  /** Reports valid minor-unit amounts or an empty value. */
  onValueChange?: (value: number | null) => void;
  /** Lets a form block submission while a local draft is incomplete or outside its bounds. */
  onValidityChange?: (valid: boolean) => void;
  /** Controlled ISO currency code. */
  currency?: string;
  /** Initial currency when uncontrolled. @default 'USD' */
  defaultCurrency?: string;
  /** Reports a currency picked from the menu. The amount keeps its minor units; convert it here if needed. */
  onCurrencyChange?: (currency: string) => void;
  /** Codes the currency menu offers (up to five). With fewer than two the badge is not a button. @default [] */
  currencies?: readonly string[];
  /** The leading badge: a flag and the code, the symbol and the code, or nothing. @default 'flag' */
  currencyBadge?: 'flag' | 'symbol' | 'none';
  /** Where the amount sits in the field. @default 'end' */
  amountAlign?: 'start' | 'end';
  /** Formatting locale. @default device locale */
  locale?: string;
  /** Minimum minor-unit amount. */
  min?: number;
  /** Maximum minor-unit amount. */
  max?: number;
  /** Built-in strings. @default MONEY_INPUT_MESSAGES (English) */
  messages?: Partial<MoneyInputMessages>;
};

/** Exact currency entry with a currency badge and menu; formats grouping after editing. */
export const MoneyInput = forwardRef<TextFieldRef, MoneyInputProps>(function MoneyInput(
  {
    value,
    defaultValue = null,
    onValueChange,
    currency: currencyProp,
    defaultCurrency = 'USD',
    onCurrencyChange,
    currencies = [],
    currencyBadge = 'flag',
    amountAlign = 'end',
    locale,
    min,
    max,
    onValidityChange,
    messages: messagesProp,
    ...props
  },
  ref,
) {
  const messages = { ...MONEY_INPUT_MESSAGES, ...messagesProp };
  const [currency, setCurrency] = useControllableState({
    value: currencyProp,
    defaultValue: defaultCurrency,
    onChange: onCurrencyChange,
  });
  const format = useMemo(() => createMoneyFormat(currency, locale), [currency, locale]);
  const [amount, setAmount] = useControllableState<number | null>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [invalid, setInvalid] = useState(false);
  if (
    (min !== undefined && !Number.isSafeInteger(min)) ||
    (max !== undefined && !Number.isSafeInteger(max)) ||
    (min !== undefined && max !== undefined && min > max)
  )
    throw new RangeError('MoneyInput bounds must be ordered safe integer minor units.');
  const inBounds = (next: number | null | undefined) =>
    next !== undefined &&
    (next === null || ((min === undefined || next >= min) && (max === undefined || next <= max)));
  const end = amountAlign === 'end';
  const textClass = props.inputClassName ?? 'font-display text-title-2';
  const badge =
    currencyBadge === 'none' ? null : (
      <CurrencyBadge
        currency={currency}
        currencies={currencies}
        badge={currencyBadge}
        locale={locale}
        disabled={Boolean(props.disabled)}
        messages={messages}
        motion={props.motion}
        haptics={props.haptics !== false}
        onSelect={setCurrency}
        testID={props.testID}
      />
    );
  return (
    <TextField
      {...props}
      ref={ref}
      prefix={
        <>
          {badge}
          {props.prefix}
        </>
      }
      displayValue={
        !editing && !invalid && amount !== null ? (
          <View className={end ? 'w-full items-end' : 'w-full items-start'}>
            <SlotText
              text={formatMinorUnits(amount, format)}
              textClassName={textClass}
              motion={props.motion}
            />
          </View>
        ) : undefined
      }
      inputClassName={textClass}
      inputStyle={[
        end ? { textAlign: I18nManager.isRTL ? 'left' : 'right' } : undefined,
        props.inputStyle,
      ]}
      value={editing || invalid ? draft : amount === null ? '' : formatMinorUnits(amount, format)}
      keyboardType={props.keyboardType ?? 'decimal-pad'}
      error={props.error ?? (invalid ? messages.invalid : undefined)}
      onFocus={(event) => {
        if (!invalid) setDraft(amount === null ? '' : minorUnitsDraft(amount, format));
        setEditing(true);
        props.onFocus?.(event);
      }}
      onValueChange={(text) => {
        setDraft(text);
        setEditing(true);
        setInvalid(false);
        const next = parseMinorUnits(text, format);
        onValidityChange?.(inBounds(next));
        if (inBounds(next) && next !== undefined) setAmount(next);
      }}
      onBlur={(event) => {
        const next = parseMinorUnits(draft, format);
        const accepted = inBounds(next);
        onValidityChange?.(accepted);
        setInvalid(!accepted);
        setEditing(false);
        if (accepted && next !== undefined) setAmount(next);
        props.onBlur?.(event);
      }}
    />
  );
});

/** A currency's name in the locale, or undefined where the engine has no `Intl.DisplayNames`. */
function currencyName(code: string, locale?: string): string | undefined {
  try {
    if (typeof Intl.DisplayNames !== 'function') return undefined;
    return new Intl.DisplayNames(locale ? [locale] : undefined, { type: 'currency' }).of(code);
  } catch {
    return undefined;
  }
}

/** The mark before a code: a flag, or the symbol where there's no flag or `badge` asks for it. */
function currencyMark(code: string, badge: 'flag' | 'symbol', locale?: string) {
  const flag = badge === 'flag' ? currencyFlag(code) : undefined;
  if (flag) return { text: flag, flag: true };
  const symbol = currencySymbol(code, locale);
  return { text: symbol === code ? '' : symbol, flag: false };
}

function CurrencyBadge({
  currency,
  currencies,
  badge,
  locale,
  disabled,
  messages,
  motion,
  haptics,
  onSelect,
  testID,
}: {
  currency: string;
  currencies: readonly string[];
  badge: 'flag' | 'symbol';
  locale?: string;
  disabled: boolean;
  messages: MoneyInputMessages;
  motion: MoneyInputProps['motion'];
  haptics: boolean;
  onSelect: (code: string) => void;
  testID?: string;
}) {
  const [open, setOpen] = useState(false);
  const [primary, muted] = useCSSVariable(['--color-primary', '--color-muted-foreground']);
  const options = currencies.slice(0, MONEY_MENU_LIMIT);
  const mark = currencyMark(currency, badge, locale);
  const face = (
    <View className="flex-row items-center gap-1.5">
      {mark.text ? (
        <Text
          className={mark.flag ? 'text-title-3' : 'font-semibold text-body text-foreground'}
          accessible={false}
        >
          {mark.text}
        </Text>
      ) : null}
      <Text className="shrink-0 font-semibold text-subheadline text-foreground">{currency}</Text>
      {options.length > 1 ? <FieldGlyph name="chevron" color={String(muted)} size={14} /> : null}
    </View>
  );
  const part = (name: string) => (testID ? `${testID}-${name}` : undefined);
  if (options.length < 2)
    return (
      <View accessible={false} className="justify-center pe-1" testID={part('currency')}>
        {face}
      </View>
    );
  return (
    <Popover
      triggerLabel={messages.currency(currency)}
      trigger={face}
      triggerClassName="-ms-1 justify-center rounded-control px-1"
      title={messages.chooseCurrency}
      showTitle={false}
      closeButton="never"
      density="compact"
      width={232}
      align="start"
      open={open}
      onOpenChange={setOpen}
      disabled={disabled}
      motion={motion}
      haptics={haptics}
      testID={part('currency')}
    >
      {options.map((code) => {
        const option = currencyMark(code, badge, locale);
        const name = currencyName(code, locale);
        const selected = code === currency;
        return (
          <Button
            key={code}
            accessibilityRole="menuitem"
            accessibilityState={{ selected }}
            variant="ghost"
            className="justify-start px-3"
            motion={motion}
            haptics={haptics}
            leadingIcon={
              option.text ? (
                <Text className={option.flag ? 'text-title-3' : 'font-semibold text-body'}>
                  {option.text}
                </Text>
              ) : undefined
            }
            trailingIcon={
              selected ? <FieldGlyph name="check" color={String(primary)} size={16} /> : undefined
            }
            testID={part(`currency-${code}`)}
            onPress={() => {
              setOpen(false);
              if (!selected) onSelect(code);
            }}
          >
            {name ? `${code} · ${name}` : code}
          </Button>
        );
      })}
    </Popover>
  );
}
