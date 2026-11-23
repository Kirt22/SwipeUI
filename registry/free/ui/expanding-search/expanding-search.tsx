// swipeui:expanding-search@2.0.0
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { I18nManager, Keyboard, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SearchIcon } from '@/components/swipeui/ui/search-field';
import type { SearchFieldProps } from '@/components/swipeui/ui/search-field';
import { TextField } from '@/components/swipeui/ui/text-field';
import type { TextFieldRef } from '@/components/swipeui/ui/text-field';
import { FieldGlyph } from '@/components/swipeui/ui/field';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import { useThemeSurface } from '@/components/swipeui/lib/theme';

/** The resting circle, the capsule's height and each action circle share this size. */
const BAR = 44;
/** The space between the capsule and an action circle. */
const GAP = 8;
/** Where the search glyph sits, so it is centred in the resting circle. */
const ICON_INSET = (BAR - 20) / 2;

/** The buttons that appear beside the open field. */
export type ExpandingSearchActions = 'close' | 'submit' | 'both' | 'none';

export type ExpandingSearchProps = Omit<SearchFieldProps, 'showCancel' | 'closeWhenEmpty'> & {
  /** Controlled expanded state. */
  expanded?: boolean;
  /** Initial expanded state. @default false */
  defaultExpanded?: boolean;
  /** Reports expansion/collapse requests. */
  onExpandedChange?: (expanded: boolean) => void;
  /**
   * The way the field opens: `end` keeps the circle at the start and stretches toward the end
   * (right in left-to-right layouts); `start` keeps it at the end and stretches back.
   * @default 'end'
   */
  expandTo?: 'start' | 'end';
  /**
   * The round buttons that appear beside the open field: a cross that closes, a tick that
   * searches, both, or none (the keyboard's Search key and a blur still work).
   * @default 'close'
   */
  actions?: ExpandingSearchActions;
  /**
   * The side of the field the buttons sit on.
   * @default 'end'
   */
  actionsSide?: 'start' | 'end';
  /** Clears the query when the cross is pressed. @default true */
  clearOnClose?: boolean;
  /** Closes the field after the tick runs the search, keeping the query. @default true */
  closeOnSubmit?: boolean;
  /** Closes when the field loses focus with nothing typed. @default true */
  closeOnEmptyBlur?: boolean;
  /** Spoken name of the cross. @default 'Close search' */
  closeLabel?: string;
  /** Spoken name of the tick. @default 'Search' */
  submitLabel?: string;
};

/** A plain cross: two rounded bars in the foreground colour. */
function CrossGlyph() {
  return (
    <View accessible={false} className="size-5 items-center justify-center">
      <View className="absolute h-0.5 w-3.5 rotate-45 rounded-full bg-foreground" />
      <View className="absolute h-0.5 w-3.5 -rotate-45 rounded-full bg-foreground" />
    </View>
  );
}

/** Clamps a progress that may overshoot to 0…1. */
function clamp(value: number) {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

/** One action circle. Its slot grows from nothing while the circle pops in from its centre. */
function ActionCircle({
  progress,
  shown,
  side,
  surface,
  label,
  onPress,
  disabled,
  haptics,
  motion,
  testID,
  children,
}: {
  progress: SharedValue<number>;
  shown: boolean;
  side: 'start' | 'end';
  surface: ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  haptics: boolean;
  motion: SearchFieldProps['motion'];
  testID?: string;
  children: ReactNode;
}) {
  const slot = useAnimatedStyle(() => ({ width: clamp(progress.get()) * (BAR + GAP) }));
  const pop = useAnimatedStyle(() => ({
    transform: [{ scale: Math.max(0.001, clamp(progress.get())) }],
  }));
  return (
    <Animated.View
      // The circle sits on the far side of its slot, so the gap opens next to the capsule.
      className={cn('justify-center', side === 'end' ? 'items-end' : 'items-start')}
      style={[{ height: BAR }, slot]}
      pointerEvents={shown ? 'box-none' : 'none'}
      accessibilityElementsHidden={!shown}
      importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
    >
      <Animated.View style={pop}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress}
          disabled={disabled}
          haptics={haptics}
          motion={motion}
          testID={testID}
          className={cn(
            'relative items-center justify-center rounded-full',
            !surface && 'bg-foreground/8',
          )}
          style={{ width: BAR, height: BAR }}
        >
          {surface}
          {children}
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * A search circle that stretches into a live field, the way a header search opens: the capsule
 * grows toward the end or the start, the keyboard comes up, and a cross, a tick or both pop in
 * beside it. The cross clears and closes; the tick runs `onSearch` and closes, keeping the
 * query. The morph runs on the UI thread with the morph spring; Reduce Motion fades instead.
 * The capsule and circles take the theme's material, glass with the Glass material.
 */
export const ExpandingSearch = forwardRef<TextFieldRef, ExpandingSearchProps>(
  function ExpandingSearch(
    {
      expanded,
      defaultExpanded = false,
      onExpandedChange,
      expandTo = 'end',
      actions = 'close',
      actionsSide = 'end',
      clearOnClose = true,
      closeOnSubmit = true,
      closeOnEmptyBlur = true,
      closeLabel = 'Close search',
      submitLabel = 'Search',
      value,
      defaultValue = '',
      onValueChange,
      onChangeText,
      onCancel,
      onSearch,
      onFocus,
      onBlur,
      onSubmitEditing,
      label,
      placeholder,
      accessibilityLabel,
      disabled,
      haptics: hapticsProp,
      motion: motionOverride,
      className,
      style,
      testID,
      ...fieldProps
    },
    ref,
  ) {
    const [open, setOpen] = useControllableState({
      value: expanded,
      defaultValue: defaultExpanded,
      onChange: onExpandedChange,
    });
    const [query, setQuery] = useControllableState({
      value,
      defaultValue,
      onChange: (next) => {
        onValueChange?.(next);
        onChangeText?.(next);
      },
    });
    const motion = useMotion('morph', motionOverride);
    const haptics = hapticsProp !== false;
    const input = useRef<TextFieldRef>(null);
    useImperativeHandle(ref, () => input.current as TextFieldRef);
    const [rowWidth, setRowWidth] = useState(0);
    const capsuleSurface = useThemeSurface('field', 'rounded-full', !disabled);
    const circleSurface = useThemeSurface('action', 'rounded-full', !disabled);

    const progress = useSharedValue(open ? 1 : 0);
    useEffect(() => {
      const target = open ? 1 : 0;
      progress.set(
        motion.reduced
          ? withTiming(target, motion.fade)
          : withSpring(target, { ...motion.spring, overshootClamping: true }),
      );
      return () => cancelAnimation(progress);
    }, [open, motion, progress]);

    useEffect(() => {
      if (!open) {
        input.current?.blur();
        return;
      }
      // Wait a frame so the field is laid out before the keyboard asks for it.
      const frame = requestAnimationFrame(() => input.current?.focus());
      return () => cancelAnimationFrame(frame);
    }, [open]);

    const showClose = actions === 'close' || actions === 'both';
    const showSubmit = actions === 'submit' || actions === 'both';
    const count = Number(showClose) + Number(showSubmit);
    const openWidth = Math.max(BAR, rowWidth - count * (BAR + GAP));
    const capsule = useAnimatedStyle(() => ({
      width: rowWidth > 0 ? BAR + (openWidth - BAR) * clamp(progress.get()) : BAR,
    }));
    const field = useAnimatedStyle(() => ({ opacity: clamp((progress.get() - 0.35) / 0.65) }));

    const name = label ?? accessibilityLabel ?? 'Search';
    const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
    const close = () => {
      if (clearOnClose) setQuery('');
      Keyboard.dismiss();
      setOpen(false);
      onCancel?.();
    };
    const submit = () => {
      onSearch?.(query);
      if (closeOnSubmit) {
        Keyboard.dismiss();
        setOpen(false);
      }
    };
    // Glyphs sit on the circle's side of the capsule: start when it grows to the end.
    const iconSide = expandTo === 'end' ? 'start' : 'end';
    const iconLeft = (iconSide === 'start') !== I18nManager.isRTL;

    const capsuleView = (
      <Animated.View style={[{ height: BAR }, capsule]}>
        <View
          className={cn(
            'relative flex-1 justify-center overflow-hidden rounded-full',
            !capsuleSurface && 'bg-foreground/8',
            disabled && 'opacity-50',
          )}
        >
          {capsuleSurface}
          <View
            pointerEvents="none"
            className="absolute"
            style={[{ top: ICON_INSET }, iconLeft ? { left: ICON_INSET } : { right: ICON_INSET }]}
          >
            <SearchIcon />
          </View>
          <Animated.View
            className="flex-1 justify-center"
            style={[
              iconLeft
                ? { paddingLeft: ICON_INSET + 26, paddingRight: 12 }
                : { paddingRight: ICON_INSET + 26, paddingLeft: 12 },
              field,
            ]}
            pointerEvents={open ? 'auto' : 'none'}
            accessibilityElementsHidden={!open}
            importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          >
            <TextField
              {...fieldProps}
              ref={input}
              label={name}
              labelPlacement="hidden"
              // The capsule is the field: no fill, border or ring of its own. Underline with no
              // border is the one appearance that never draws a surface or a focus fill.
              appearance="underline"
              shape="pill"
              focusRing="none"
              controlClassName="border-0 bg-transparent px-0"
              placeholder={placeholder ?? name}
              clearButton="while-editing"
              value={query}
              onValueChange={setQuery}
              returnKeyType="search"
              disabled={disabled}
              motion={motionOverride}
              testID={testID}
              onFocus={(event) => {
                if (!open) setOpen(true);
                onFocus?.(event);
              }}
              onBlur={(event) => {
                if (closeOnEmptyBlur && query.trim() === '') setOpen(false);
                onBlur?.(event);
              }}
              onSubmitEditing={(event) => {
                onSubmitEditing?.(event);
                if (!event.isDefaultPrevented?.()) onSearch?.(query);
              }}
            />
          </Animated.View>
        </View>
        {open ? null : (
          // At rest the circle is one button that opens search.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel ?? 'Open search'}
            accessibilityState={{ expanded: false, disabled: Boolean(disabled) }}
            disabled={disabled}
            haptics={haptics}
            motion={motionOverride}
            testID={part('open')}
            className="absolute inset-0 rounded-full"
            onPress={() => setOpen(true)}
          />
        )}
      </Animated.View>
    );

    const buttons = (
      <View className="flex-row items-center">
        {showSubmit ? (
          <ActionCircle
            progress={progress}
            shown={open}
            side={actionsSide}
            surface={circleSurface}
            label={submitLabel}
            onPress={submit}
            disabled={disabled}
            haptics={haptics}
            motion={motionOverride}
            testID={part('submit')}
          >
            <FieldGlyph name="check" size={18} />
          </ActionCircle>
        ) : null}
        {showClose ? (
          <ActionCircle
            progress={progress}
            shown={open}
            side={actionsSide}
            surface={circleSurface}
            label={closeLabel}
            onPress={close}
            disabled={disabled}
            haptics={haptics}
            motion={motionOverride}
            testID={part('cancel')}
          >
            <CrossGlyph />
          </ActionCircle>
        ) : null}
      </View>
    );

    return (
      <View
        className={cn('flex-row items-center', className)}
        style={[{ justifyContent: expandTo === 'end' ? 'flex-start' : 'flex-end' }, style]}
        onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
        testID={part('row')}
      >
        {actionsSide === 'start' ? buttons : null}
        {capsuleView}
        {actionsSide === 'end' ? buttons : null}
      </View>
    );
  },
);
