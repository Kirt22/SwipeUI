// swipeui:combobox@2.0.0
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, Platform, View, useWindowDimensions } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Field } from '@/components/swipeui/ui/field';
import type {
  FieldAppearance,
  FieldDisabledStyle,
  FieldFocusRing,
  FieldIcon,
  FieldLabelPlacement,
  FieldRequiredIndicator,
  FieldShape,
  FieldSize,
  FieldStatus,
} from '@/components/swipeui/ui/field';
import { Text } from '@/components/swipeui/ui/text';
import { TextField } from '@/components/swipeui/ui/text-field';
import type { TextFieldRef } from '@/components/swipeui/ui/text-field';
import { Dropdown } from '@/components/swipeui/ui/dropdown';
import { Popover } from '@/components/swipeui/overlay/popover';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import {
  OptionList,
  keyOf,
  matchOptions,
  orderOptions,
  resolveSelectionMessages,
  useSelectionHaptics,
} from '@/components/swipeui/lib/selection-core';
import type {
  SelectionGroup,
  SelectionHaptics,
  SelectionKeyEvent,
  SelectionMessages,
  SelectionOption,
} from '@/components/swipeui/lib/selection-core';
import {
  CREATE_VALUE,
  RECENT_GROUP,
  comboboxRows,
  rememberPick,
  resultsHeight,
  useKeyboardTop,
  useSettledQuery,
} from '@/components/swipeui/ui/use-combobox';
import type { ComboboxFilter } from '@/components/swipeui/ui/use-combobox';

export {
  CREATE_VALUE,
  RECENT_GROUP,
  comboboxRows,
  rememberPick,
  resultsHeight,
  useDebounced,
} from '@/components/swipeui/ui/use-combobox';
export type { ComboboxFilter } from '@/components/swipeui/ui/use-combobox';

/** A combobox option: the shared `SelectionOption`. */
export type ComboboxOption<T extends string = string> = SelectionOption<T>;

/** Built-in strings, for translation (the shared selection strings plus these). */
export type ComboboxMessages = SelectionMessages & {
  /** The input's placeholder. */
  placeholder: string;
  /** Shown while `loading`. */
  searching: string;
  /** The create row's label. */
  create: (query: string) => string;
  /** The heading over recent picks. */
  recent: string;
};

export const COMBOBOX_MESSAGES: Omit<ComboboxMessages, keyof SelectionMessages> = {
  placeholder: 'Search',
  searching: 'Searching…',
  create: (query) => `Create “${query}”`,
  recent: 'Recent',
};

export type ComboboxProps<T extends string = string> = {
  /** The visible and spoken name. An empty string hides it visually. */
  label: string;
  /** The options, in order. Group them with `group` and `groups`. */
  options: readonly ComboboxOption<T>[];
  /** Group headings, in order. */
  groups?: readonly SelectionGroup[];
  /** The chosen value (controlled); `null` means nothing is chosen. */
  value?: T | null;
  /** The value it starts with (uncontrolled). @default null */
  defaultValue?: T | null;
  /** Reports a pick, or `null` after clearing. */
  onValueChange?: (value: T | null) => void;
  /** The query that filters the results (controlled, for server search); typing still reports through `onQueryChange`. @default what's typed */
  query?: string;
  /** Reports the query once typing settles for `debounce` milliseconds (for server search). */
  onQueryChange?: (query: string) => void;
  /** How long the query rests before `onQueryChange` and the results announcement, in milliseconds (content timing). @default 200 */
  debounce?: number;
  /** Shown in the empty input. @default 'Search' */
  placeholder?: string;
  /** How options are matched: accent-folded, ranked, over labels and keywords; or your own; or `false` to show `options` as given (server results). @default matchOptions */
  filter?: ComboboxFilter<T>;
  /** Results are on their way: a spinner in the field and "Searching…" in the list. @default false */
  loading?: boolean;
  /** Offers a "Create “query”" row when nothing matches exactly, and calls this when it's picked. */
  onCreate?: (query: string) => void;
  /** Recent picks shown first on an empty query. Leave it out to remember this session's picks. */
  recent?: readonly T[];
  /** How many picks to remember when `recent` isn't given; 0 turns recents off. @default 3 */
  rememberRecent?: number;
  /** `popover`: an inline input with results anchored under it. `sheet`: the 1.x field that opens a searchable sheet. @default 'popover' */
  presentation?: 'popover' | 'sheet';
  /** Bold the letters that match. @default true */
  highlightMatches?: boolean;
  /** Show results as soon as the input is focused. @default true */
  openOnFocus?: boolean;
  /** A clear button in the input while it has text; clearing also clears the value. @default true */
  clearable?: boolean;
  /** The tallest the results may be, in points; they also stop above the keyboard. @default 320 */
  maxListHeight?: number;
  /** Supporting text under the field. */
  helper?: string;
  /** Validation message. */
  error?: string;
  /** Confirmation text; replaces the helper. */
  success?: string;
  /** Validation state shown on the field (`loading` shows the spinner too). @default 'idle' */
  status?: FieldStatus;
  /** Marks the field required. @default false */
  required?: boolean;
  /** How a required field is marked. @default 'asterisk' */
  requiredIndicator?: FieldRequiredIndicator;
  /** Show "Optional" after the label. @default false */
  optionalIndicator?: boolean;
  /** No typing or picking. @default false */
  disabled?: boolean;
  /** `muted` lightens the field; `dim` lowers it to 50%. @default 'muted' */
  disabledStyle?: FieldDisabledStyle;
  /** The field's surface. @default 'filled' */
  appearance?: FieldAppearance;
  /** `sm` 36pt, `md` 44pt, `lg` 52pt. @default 'md' */
  size?: FieldSize;
  /** `preset` or `pill`. @default 'preset' */
  shape?: FieldShape;
  /** Where the label sits. @default 'above' */
  labelPlacement?: FieldLabelPlacement;
  /** The ring and halo while focused. @default 'halo' */
  focusRing?: FieldFocusRing;
  /** A leading icon in the field (the chosen option's icon replaces it). */
  leadingIcon?: FieldIcon;
  /** Built-in strings, for translation. @default English */
  messages?: Partial<ComboboxMessages>;
  /** Haptics: a switch, or per part (`select` for a pick, `clear`). @default true */
  haptics?: boolean | SelectionHaptics;
  /** Field, list and highlight motion. @default the app's feel */
  motion?: MotionOverride;
  /** Classes on the field. */
  className?: string;
  /** Field style. */
  style?: StyleProp<ViewStyle>;
  /** The input's identifier. The list appends `-option` and rows `-option-<value>`; the create row `-option-__create__`. */
  testID?: string;
};

/**
 * A text input whose results open in a popover anchored under it. Typing filters by label and
 * keywords, accent-insensitive and ranked, with the matched letters in bold; an empty query shows
 * recent picks first. Arrow keys move through the results and Enter picks; Escape throws the query
 * away. ★ The results stop above the keyboard and open upwards when there's more room there, and
 * Android's back button clears the query before it closes the list.
 */
export function Combobox<T extends string>(props: ComboboxProps<T>) {
  if (props.presentation === 'sheet') return <SheetCombobox {...props} />;
  return <InlineCombobox {...props} />;
}

/** 1.x: a field that opens a searchable sheet. */
function SheetCombobox<T extends string>({
  query: _query,
  onQueryChange: _onQueryChange,
  debounce: _debounce,
  filter: _filter,
  loading: _loading,
  onCreate: _onCreate,
  recent: _recent,
  rememberRecent: _remember,
  presentation: _presentation,
  highlightMatches: _highlight,
  openOnFocus: _openOnFocus,
  messages,
  ...props
}: ComboboxProps<T>) {
  return <Dropdown {...props} messages={messages} searchable presentation="sheet" />;
}

function InlineCombobox<T extends string>({
  label,
  options: given,
  groups,
  value,
  defaultValue = null,
  onValueChange,
  query: queryProp,
  onQueryChange,
  debounce = 200,
  placeholder,
  filter = matchOptions,
  loading = false,
  onCreate,
  recent: recentProp,
  rememberRecent = 3,
  highlightMatches = true,
  openOnFocus = true,
  clearable = true,
  maxListHeight = 320,
  helper,
  error,
  success,
  status,
  required,
  requiredIndicator,
  optionalIndicator,
  disabled = false,
  disabledStyle = 'muted',
  appearance,
  size = 'md',
  shape,
  labelPlacement = 'above',
  focusRing,
  leadingIcon,
  messages: messagesProp,
  haptics,
  motion,
  className,
  style,
  testID,
}: ComboboxProps<T>) {
  const messages = useMemo(
    () => ({ ...resolveSelectionMessages(undefined), ...COMBOBOX_MESSAGES, ...messagesProp }),
    [messagesProp],
  );
  const options = useMemo(() => orderOptions(given, groups), [given, groups]);
  const [selected, setSelected] = useControllableState<T | null>({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const current = options.find((option) => option.value === selected);
  const feedback = useSelectionHaptics(haptics);
  const part = useCallback(
    (suffix: string) => (testID ? `${testID}-${suffix}` : undefined),
    [testID],
  );

  // The input shows the typed query while editing, and the chosen label otherwise.
  const [typed, setTyped] = useState<string | null>(null);
  // A controlled `query` (server search) wins; typing still reports through `onQueryChange`.
  const [ownQuery, setQuery] = useState('');
  const query = queryProp ?? ownQuery;
  const text = typed ?? current?.label ?? '';
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<T | null>(null);
  const [remembered, setRemembered] = useState<readonly T[]>([]);
  const recent = recentProp ?? remembered;

  const rows = useMemo(
    () =>
      comboboxRows({
        options,
        query,
        filter,
        recent,
        createLabel: onCreate ? messages.create : undefined,
      }),
    [filter, messages.create, onCreate, options, query, recent],
  );
  const shownGroups = useMemo<readonly SelectionGroup[] | undefined>(() => {
    const hasRecent = rows.some((row) => row.group === RECENT_GROUP);
    if (!hasRecent) return query.trim() ? undefined : groups;
    return [{ key: RECENT_GROUP, label: messages.recent }, ...(groups ?? [])];
  }, [groups, messages.recent, query, rows]);
  const enabled = rows.filter((row) => !row.disabled);
  const activeRow =
    enabled.find((row) => row.value === active) ?? (query.trim() ? enabled[0] : undefined);

  // Announce the result count once typing settles, and tell the app (server search).
  const settled = useSettledQuery(typed ?? '', debounce, onQueryChange);
  const count = rows.filter((row) => row.value !== CREATE_VALUE).length;
  const lastAnnounced = useRef<string | null>(null);
  useEffect(() => {
    if (!open || !settled.trim() || loading || lastAnnounced.current === settled) return;
    lastAnnounced.current = settled;
    AccessibilityInfo.announceForAccessibility(
      count === 0 ? messages.noMatches : messages.results(count),
    );
  }, [count, loading, messages, open, settled]);

  const inputRef = useRef<TextFieldRef>(null);
  const close = useCallback(() => {
    setOpen(false);
    setActive(null);
    setTyped(null);
    setQuery('');
  }, [setQuery]);
  const pick = useCallback(
    (next: T) => {
      if (disabled) return;
      if (next === CREATE_VALUE) {
        const created = query.trim();
        feedback.select.selection();
        close();
        onCreate?.(created);
        return;
      }
      const option = options.find((entry) => entry.value === next);
      if (!option || option.disabled) return;
      feedback.select.selection();
      setSelected(next);
      if (rememberRecent > 0 && !recentProp)
        setRemembered((old) => rememberPick(old, next, rememberRecent));
      AccessibilityInfo.announceForAccessibility(option.label);
      close();
    },
    [
      close,
      disabled,
      feedback.select,
      onCreate,
      options,
      query,
      recentProp,
      rememberRecent,
      setSelected,
    ],
  );

  const onKey = (event: SelectionKeyEvent) => {
    const key = keyOf(event);
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault?.();
      if (!open) {
        setOpen(true);
        return;
      }
      if (enabled.length === 0) return;
      const at = activeRow ? enabled.indexOf(activeRow) : -1;
      const next =
        key === 'ArrowDown'
          ? enabled[(at + 1) % enabled.length]
          : enabled[(at - 1 + enabled.length) % enabled.length];
      if (next) setActive(next.value);
    } else if (key === 'Enter') {
      if (open && activeRow) {
        event.preventDefault?.();
        pick(activeRow.value);
      }
    } else if (key === 'Escape') {
      event.preventDefault?.();
      // Escape throws the query away first, then closes.
      if (typed !== null && typed !== (current?.label ?? '')) {
        setTyped(null);
        setQuery('');
        setActive(null);
      } else close();
    }
  };

  // ★ Android back: the query first, then the list.
  useEffect(() => {
    if (Platform.OS !== 'android' || !open) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (query) {
        setTyped(null);
        setQuery('');
      } else close();
      return true;
    });
    return () => subscription.remove();
  }, [close, open, query, setQuery]);

  // ★ The results stop above the keyboard; Popover's `auto` side opens them upwards when that's roomier.
  const keyboardTop = useKeyboardTop();
  const screenSize = useWindowDimensions();
  const [fieldFrame, setFieldFrame] = useState<{ y: number; height: number } | null>(null);
  const measure = () =>
    (
      inputRef.current as unknown as {
        measureInWindow?: (callback: (x: number, y: number, w: number, h: number) => void) => void;
      } | null
    )?.measureInWindow?.((_x, y, _w, height) => setFieldFrame({ y, height }));
  const listHeight = resultsHeight(fieldFrame, screenSize.height, keyboardTop, maxListHeight);

  const input = (
    <View testID={part('keys')}>
      <TextField
        ref={inputRef}
        value={text}
        onValueChange={(next) => {
          if (disabled) return;
          setTyped(next);
          setQuery(next);
          setActive(null);
          if (next === '' && selected !== null && clearable) {
            feedback.clear.impact();
            setSelected(null);
          }
          setOpen(true);
        }}
        placeholder={placeholder ?? messages.placeholder}
        clearButton={clearable ? 'while-editing' : 'never'}
        undoClear={false}
        status={loading ? 'validating' : status}
        leadingIcon={current?.icon ?? leadingIcon}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        // react-native-web's input stops key events from bubbling, so keys come through here.
        onKeyPress={(event) => onKey(event as unknown as SelectionKeyEvent)}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        accessibilityState={{ expanded: open }}
        onFocus={() => {
          measure();
          if (openOnFocus) setOpen(true);
        }}
        onBlur={() => {
          // On the web, presses on rows don't move focus (see below), so a blur means it's leaving.
          if (Platform.OS === 'web') close();
        }}
        onSubmitEditing={(event) => {
          if (open && activeRow) {
            event.preventDefault?.();
            pick(activeRow.value);
          }
        }}
        submitBehavior="submit"
        disabled={disabled}
        testID={testID}
      />
    </View>
  );

  return (
    <Field
      label={label}
      helper={helper}
      error={error}
      success={success}
      status={status}
      required={required}
      requiredIndicator={requiredIndicator}
      optionalIndicator={optionalIndicator}
      disabled={disabled}
      disabledStyle={disabledStyle}
      appearance={appearance}
      size={size}
      shape={shape}
      labelPlacement={labelPlacement}
      focusRing={focusRing}
      motion={motion}
      className={className}
      style={style}
    >
      <Popover
        anchor={input}
        triggerLabel={label}
        title={label || messages.placeholder}
        showTitle={false}
        closeButton="never"
        density="compact"
        side="auto"
        width="anchor"
        maxContentHeight={listHeight}
        presentation="inline"
        // Non-modal: the input keeps focus and keeps typing while the results are open.
        modal={false}
        open={open && !disabled}
        onOpenChange={(next) => (next ? setOpen(true) : close())}
        disabled={disabled}
        haptics={false}
        motion={motion}
        testID={part('popover')}
      >
        {/* On the web a mousedown on a row would blur the input before the press lands. */}
        <View
          {...({
            onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault(),
          } as object)}
        >
          {loading && rows.length > 0 ? (
            <Text
              accessibilityLiveRegion="polite"
              className="px-3 py-1.5 text-footnote text-muted-foreground"
              testID={part('searching')}
            >
              {messages.searching}
            </Text>
          ) : null}
          <OptionList
            options={rows}
            groups={shownGroups}
            value={selected === null ? [] : [selected]}
            onPick={pick}
            activeValue={activeRow?.value ?? null}
            query={query.trim()}
            highlightMatches={highlightMatches}
            keyboard={false}
            typeahead={false}
            disabled={disabled}
            messages={{
              ...messagesProp,
              noMatches: loading ? messages.searching : messages.noMatches,
            }}
            motion={motion}
            testID={part('option')}
          />
        </View>
      </Popover>
    </Field>
  );
}
