// swipeui:button-group@2.2.2
import { useThemeSurface } from '@/components/swipeui/lib/theme';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, I18nManager, StyleSheet, View } from 'react-native';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { cva } from 'class-variance-authority';
import { useCSSVariable } from 'uniwind';
import { Menu } from '@/components/swipeui/overlay/menu';
import type { MenuAction, MenuEngine } from '@/components/swipeui/overlay/menu';
import type { ButtonIcon } from '@/components/swipeui/ui/button';
import { buttonRadiusClass } from '@/components/swipeui/ui/button-styles';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text, TextClassContext } from '@/components/swipeui/ui/text';
import { cn } from '@/components/swipeui/lib/cn';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useButtonGroupMotion, useDividerStyle, useHighlightStyle } from '@/components/swipeui/ui/use-button-group';
import type { ButtonGroupHighlightValues, SegmentFrame } from '@/components/swipeui/ui/use-button-group';

export type { SegmentFrame } from '@/components/swipeui/ui/use-button-group';

/** The group's surface: a bordered card, a soft tray, a wash of the primary colour, or a fill. */
export type ButtonGroupVariant = 'outline' | 'soft' | 'tinted' | 'solid';
/** 1.x names: `joined` is outline, `tray` is soft, `expanding` is soft with `expandSelected`. */
export type ButtonGroupLegacyVariant = 'joined' | 'tray' | 'expanding';
/** Segment heights: `sm` 36pt, `md` 40pt, `lg` 44pt, inside a 4pt tray. */
export type ButtonGroupSize = 'sm' | 'md' | 'lg';
/** `preset` follows your preset's control radius; `pill` is a capsule. */
export type ButtonGroupShape = 'preset' | 'pill' | 'demo';
/** `fit` sizes each segment to its content; `fill` stretches the group and splits it equally. */
export type ButtonGroupLayout = 'fit' | 'fill';
/** The colour a confirmation shows in. */
export type ButtonGroupConfirmTone = 'success' | 'warning' | 'destructive' | 'primary' | 'none';
/** `true` or `false` for all feedback, or separate switches for presses and slide ticks. */
export type ButtonGroupHaptics = boolean | { press?: boolean; slide?: boolean };

export type ButtonGroupOption<T extends string = string> = {
  /** Stable identifier; also the selected value in selection mode. */
  value: T;
  /** Visible and spoken name. Icon-only segments keep it as their accessibility label. */
  label: string;
  /** Leading icon: a node, or a function that receives `{ color, size }`. */
  icon?: ButtonIcon;
  /** Shows only the icon; the label stays the spoken name. @default the group's `iconOnly` */
  iconOnly?: boolean;
  /** Replaces the label with live content, such as a zoom level. Without `onPress` it is display-only. */
  content?: ReactNode;
  /** Runs on every activation, including the selected segment. */
  onPress?: () => void;
  /** Draws the label and icon in the destructive colour. @default false */
  destructive?: boolean;
  /** A label shown briefly after a press, such as "Copied", then the label returns. */
  confirmLabel?: string;
  /** An icon shown with `confirmLabel`. */
  confirmIcon?: ButtonIcon;
  /**
   * The colour of the confirmation's label and icon: `success` (green), `warning` (your preset's
   * warning colour, amber or orange), `destructive`, `primary`, or `none` to keep the label colour.
   * @default 'success'
   */
  confirmTone?: ButtonGroupConfirmTone;
  /** Other labels this segment can show; it keeps the width of the widest so the row never shifts. */
  reserveLabels?: readonly string[];
  /** Turns the segment into a menu trigger with a chevron. */
  menu?: readonly MenuAction[];
  /** Menu engine for this segment. @default 'javascript' */
  menuEngine?: MenuEngine;
  /** Reports a chosen menu action. */
  onMenuSelect?: (id: string) => void;
  /** Prevents activation; the segment dims and is announced as disabled. */
  disabled?: boolean;
};

/** A trailing chevron segment that opens more actions. */
export type ButtonGroupMenu = {
  /** Spoken name of the chevron and the menu heading. */
  label: string;
  /** The actions; each can have an icon and be destructive or disabled. */
  actions: readonly MenuAction[];
  /** Reports the chosen action. */
  onSelect: (id: string) => void;
  /** Menu engine; native menus draw a text trigger. @default 'javascript' */
  engine?: MenuEngine;
  /** Menu width in points, kept inside the screen. @default 240 */
  width?: number;
};

export type ButtonGroupProps<T extends string = string> = {
  /** Segments in reading order. */
  options: readonly ButtonGroupOption<T>[];
  /** Selected segment; passing any selection prop makes it a selection group. */
  value?: T;
  /** Initial selection. @default the first enabled segment, in selection mode */
  defaultValue?: T;
  /** Reports a newly selected segment. */
  onValueChange?: (value: T) => void;
  /**
   * The surface: `outline`, `soft`, `tinted` or `solid`. The 1.x names `joined`, `tray` and
   * `expanding` still work.
   * @default 'outline'
   */
  variant?: ButtonGroupVariant | ButtonGroupLegacyVariant;
  /** @default 'md' */
  size?: ButtonGroupSize;
  /** @default 'preset' */
  shape?: ButtonGroupShape;
  /** A row, or a column (such as zoom controls on a canvas). @default 'horizontal' */
  orientation?: 'horizontal' | 'vertical';
  /** @default 'fit' */
  layout?: ButtonGroupLayout;
  /** Shows only icons for segments that have one. @default false */
  iconOnly?: boolean;
  /** Hairlines between segments, which fade beside the highlight. @default true */
  dividers?: boolean;
  /** The shared highlight that glides to the pressed (or selected) segment. @default true */
  highlight?: boolean;
  /** Slide a finger across the group to move the highlight, and release to choose. @default true */
  slideToSelect?: boolean;
  /** In a selection group, only the selected segment shows its label and the others shrink to icons. @default false */
  expandSelected?: boolean;
  /** A trailing chevron segment that opens more actions. */
  menu?: ButtonGroupMenu;
  /** How long a `confirmLabel` stays before the label returns, in milliseconds. @default 1600 */
  confirmDuration?: number;
  /** Disables every segment and the menu. @default false */
  disabled?: boolean;
  /** Feedback on press and ticks while sliding; pass an object to switch them separately. @default true */
  haptics?: ButtonGroupHaptics;
  /** The app's motion feel, or a local override. @default the app's feel (`smooth` without a provider) */
  motion?: MotionOverride;
  /** Names the group for screen readers. */
  accessibilityLabel?: string;
  /** Classes for the tray. */
  className?: string;
  /** Style escape hatch for the tray. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier; segments append `-<value>`, the menu `-menu`. */
  testID?: string;
};

const TRAY: Record<ButtonGroupVariant, string> = {
  outline: 'bg-card',
  soft: 'bg-muted',
  tinted: 'bg-primary/10',
  solid: 'bg-primary',
};
const HIGHLIGHT: Record<ButtonGroupVariant, string> = {
  outline: 'bg-foreground/10',
  soft: 'bg-foreground/10',
  tinted: 'bg-primary/20',
  solid: 'bg-primary-foreground/20',
};
const DIVIDER: Record<ButtonGroupVariant, string> = {
  outline: 'bg-border',
  soft: 'bg-border',
  tinted: 'bg-primary/30',
  solid: 'bg-primary-foreground/30',
};
const LABEL: Record<ButtonGroupVariant, string> = {
  outline: 'text-foreground',
  soft: 'text-foreground',
  tinted: 'text-primary',
  solid: 'text-primary-foreground',
};
const CHEVRON: Record<ButtonGroupVariant, string> = {
  outline: 'border-foreground',
  soft: 'border-foreground',
  tinted: 'border-primary',
  solid: 'border-primary-foreground',
};
const CONFIRM_TEXT: Record<Exclude<ButtonGroupConfirmTone, 'none'>, string> = {
  success: 'text-success',
  warning: 'text-warning',
  destructive: 'text-destructive',
  primary: 'text-primary',
};
const CONFIRM_VAR: Record<Exclude<ButtonGroupConfirmTone, 'none'>, string> = {
  success: '--color-success',
  warning: '--color-warning',
  destructive: '--color-destructive',
  primary: '--color-primary',
};
const LABEL_VAR: Record<ButtonGroupVariant, string> = {
  outline: '--color-foreground',
  soft: '--color-foreground',
  tinted: '--color-primary',
  solid: '--color-primary-foreground',
};
const ICON_SIZE: Record<ButtonGroupSize, number> = { sm: 16, md: 18, lg: 20 };
/** Padding of the tray, in points; the highlight's corners are inset by the same amount. */
const TRAY_INSET = 4;
/** Default width of the trailing menu, in points. */
const MENU_WIDTH = 240;

export const buttonGroupSegmentVariants = cva('flex-row items-center justify-center', {
  variants: {
    size: {
      sm: 'min-h-control-sm min-w-control-sm gap-1.5 px-2.5',
      md: 'min-h-10 min-w-10 gap-1.5 px-3',
      lg: 'min-h-control-md min-w-control-md gap-2 px-4',
    },
    iconOnly: { true: 'px-0', false: '' },
  },
  defaultVariants: { size: 'md', iconOnly: false },
});

const labelText = cva('font-semibold', {
  variants: { size: { sm: 'text-footnote', md: 'text-subheadline', lg: 'text-body' } },
  defaultVariants: { size: 'md' },
});

function resolveVariant(variant: ButtonGroupVariant | ButtonGroupLegacyVariant) {
  if (variant === 'joined') return { surface: 'outline' as const, expanding: false };
  if (variant === 'tray') return { surface: 'soft' as const, expanding: false };
  if (variant === 'expanding') return { surface: 'soft' as const, expanding: true };
  return { surface: variant, expanding: false };
}

/** Reads a radius token as points, following one `var(--radius-*)` reference. */
function radiusPoints(values: readonly unknown[]): number | undefined {
  const [control, ...scale] = values;
  const named: Record<string, unknown> = {
    '--radius-sm': scale[0],
    '--radius-md': scale[1],
    '--radius-lg': scale[2],
    '--radius-xl': scale[3],
  };
  const read = (value: unknown): number | undefined => {
    if (typeof value === 'number') return value;
    if (typeof value !== 'string') return undefined;
    const reference = /^var\((--radius-[a-z]+)\)$/.exec(value.trim());
    if (reference?.[1]) return read(named[reference[1]]);
    const points = /^(\d+(?:\.\d+)?)px$/.exec(value.trim());
    return points?.[1] ? Number(points[1]) : undefined;
  };
  return read(control);
}

function renderIcon(icon: ButtonIcon | undefined, color: string, size: number) {
  return typeof icon === 'function' ? icon({ color, size }) : icon;
}

type SegmentSize = { width: number; height: number };

/**
 * Frames from measured sizes, laid out from the tray's inset in reading order. Segment wrappers
 * animate their layout (expanding labels), and on iOS a view with a layout transition doesn't
 * report its new frame, so sizes come from plain inner views and positions are added up here.
 * Positions are physical: right-to-left rows start from the tray's right edge.
 */
function segmentFrames(
  sizes: readonly (SegmentSize | undefined)[],
  count: number,
  trayWidth: number,
  vertical: boolean,
  rtl: boolean,
): SegmentFrame[] {
  const frames: SegmentFrame[] = [];
  if (!vertical && rtl && trayWidth <= 0) return frames;
  let offset = TRAY_INSET;
  for (let i = 0; i < count; i += 1) {
    const size = sizes[i];
    if (!size) break;
    frames.push(
      vertical
        ? { x: TRAY_INSET, y: offset, width: size.width, height: size.height }
        : {
            x: rtl ? trayWidth - offset - size.width : offset,
            y: TRAY_INSET,
            width: size.width,
            height: size.height,
          },
    );
    offset += vertical ? size.height : size.width;
  }
  return frames;
}

/** A label that rises in when it changes and can reserve the width of other labels. */
function SegmentLabel({
  text,
  reserve,
  className,
  motion: override,
}: {
  text: string;
  reserve: readonly string[];
  className: string;
  motion?: MotionOverride;
}) {
  const morph = useMotion('morph', override);
  const entering = morph.reduced
    ? FadeIn.duration(morph.fade.duration)
    : FadeInDown.springify()
        .duration(morph.spring.duration)
        .dampingRatio(morph.spring.dampingRatio)
        .withInitialValues({ opacity: 0, transform: [{ translateY: 6 }] });
  return (
    <View className="items-center">
      <LayoutAnimationConfig skipEntering skipExiting>
        <Animated.View
          key={text}
          entering={entering}
          exiting={FadeOut.duration(morph.exit.duration)}
        >
          <Text className={className} numberOfLines={1}>
            {text}
          </Text>
        </Animated.View>
      </LayoutAnimationConfig>
      {reserve
        .filter((entry) => entry !== text)
        .map((entry) => (
          <Text
            key={entry}
            accessible={false}
            importantForAccessibility="no"
            accessibilityElementsHidden
            className={className}
            numberOfLines={1}
            style={{ height: 0, opacity: 0 }}
          >
            {entry}
          </Text>
        ))}
    </View>
  );
}

/** A chevron drawn from two borders, turning over while its menu is open. */
function Chevron({
  open,
  className,
  motion: override,
}: {
  open: boolean;
  className: string;
  motion?: MotionOverride;
}) {
  const toggle = useMotion('toggle', override);
  const turn = useSharedValue(open ? 1 : 0);
  useEffect(() => {
    turn.set(toggle.reduced ? (open ? 1 : 0) : withSpring(open ? 1 : 0, toggle.spring));
  }, [open, toggle, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 180}deg` }] }));
  return (
    <Animated.View className="size-4 items-center justify-center" style={style}>
      <View className={cn('size-2 -translate-y-0.5 rotate-45 border-b-2 border-r-2', className)} />
    </Animated.View>
  );
}

/** The shared highlight. Its animated style lives here so only this view re-renders. */
function Highlight({
  values,
  className,
  style,
  testID,
}: {
  values: ButtonGroupHighlightValues;
  className: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const animated = useHighlightStyle(values);
  return (
    <Animated.View
      className={cn('absolute left-0 top-0', className)}
      style={[style, animated]}
      testID={testID}
    />
  );
}

function Divider({
  index,
  frame,
  next,
  vertical,
  className,
  active,
  visible,
  testID,
}: {
  index: number;
  frame: SegmentFrame;
  next: SegmentFrame;
  vertical: boolean;
  className: string;
  active: { get: () => number };
  visible: { get: () => number };
  testID?: string;
}) {
  const fade = useDividerStyle(index, active, visible);
  const line = StyleSheet.hairlineWidth;
  const position = vertical
    ? {
        left: frame.x + frame.width * 0.2,
        width: frame.width * 0.6,
        top: next.y - line / 2,
        height: line,
      }
    : {
        left: next.x - line / 2,
        width: line,
        top: frame.y + frame.height * 0.25,
        height: frame.height * 0.5,
      };
  return (
    <Animated.View
      pointerEvents="none"
      className={cn('absolute', className)}
      style={[position, fade]}
      testID={testID}
    />
  );
}

/**
 * Related actions joined on one surface. A single highlight glides to the segment under your
 * finger (slide across to pick, release to run it), hairlines fade beside it, labels can confirm
 * in place ("Copied") without shifting the row, and a trailing chevron opens more actions. Pass a
 * selection prop to make it a segmented choice instead.
 *
 * @example
 * <ButtonGroup
 *   accessibilityLabel="Document actions"
 *   options={[
 *     { value: 'share', label: 'Share', icon: ShareIcon, confirmLabel: 'Copied', onPress: share },
 *     { value: 'duplicate', label: 'Duplicate', icon: CopyIcon, onPress: duplicate },
 *   ]}
 *   menu={{ label: 'More actions', actions: [{ id: 'delete', label: 'Delete', destructive: true }], onSelect }}
 * />
 */
export function ButtonGroup<T extends string>({
  options,
  value,
  defaultValue,
  onValueChange,
  variant = 'outline',
  size = 'md',
  shape = 'preset',
  orientation = 'horizontal',
  layout = 'fit',
  iconOnly = false,
  dividers = true,
  highlight = true,
  slideToSelect = true,
  expandSelected,
  menu,
  confirmDuration = 1600,
  disabled = false,
  haptics = true,
  motion: override,
  accessibilityLabel,
  className,
  style,
  testID,
}: ButtonGroupProps<T>) {
  const { surface, expanding } = resolveVariant(variant);
  const expand = expandSelected ?? expanding;
  const selectionMode =
    expand || value !== undefined || defaultValue !== undefined || onValueChange !== undefined;
  const [selected, setSelected] = useControllableState<T | undefined>({
    value,
    defaultValue: selectionMode
      ? (defaultValue ?? options.find((option) => !option.disabled && !option.menu)?.value)
      : undefined,
    onChange: (next) => {
      if (next !== undefined) onValueChange?.(next);
    },
  });
  const pressHaptics = useHaptics(typeof haptics === 'object' ? (haptics.press ?? true) : haptics);
  const slideHaptics = useHaptics(typeof haptics === 'object' ? (haptics.slide ?? true) : haptics);
  const press = useMotion('press', override);
  const morph = useMotion('morph', override);
  const vertical = orientation === 'vertical';
  const fill = layout === 'fill';
  const segments = menu ? options.length + 1 : options.length;
  const [sizes, setSizes] = useState<(SegmentSize | undefined)[]>([]);
  const [trayWidth, setTrayWidth] = useState(0);
  const rtl = I18nManager.isRTL;
  const frames = useMemo(
    () => segmentFrames(sizes, segments, trayWidth, vertical, rtl),
    [rtl, segments, sizes, trayWidth, vertical],
  );
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  // While a finger slides across an expanding group, the segment under it opens its label.
  const [hover, setHover] = useState<number | null>(null);
  // Set when a press changed the selection, so lifting the finger doesn't send the highlight back.
  const changed = useRef(false);
  const [confirming, setConfirming] = useState<ReadonlySet<string>>(() => new Set());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => clearTimeout(timer));
  }, []);
  const demoRadius = useCSSVariable('--radius-demo-action');
  const activeShape = shape === 'demo' && demoRadius == null ? 'pill' : shape;
  const radius = buttonRadiusClass(activeShape);
  const filled = surface === 'solid' || surface === 'tinted';
  const glass = useThemeSurface(
    'group',
    radius,
    !disabled,
    undefined,
    filled ? 'over-fill' : undefined,
  );
  const radii = useCSSVariable([
    activeShape === 'demo' ? '--radius-demo-action' : '--radius-control',
    '--radius-sm',
    '--radius-md',
    '--radius-lg',
    '--radius-xl',
  ]);
  const [labelColour, destructiveColour, ...toneColours] = useCSSVariable([
    LABEL_VAR[surface],
    '--color-destructive',
    CONFIRM_VAR.success,
    CONFIRM_VAR.warning,
    CONFIRM_VAR.destructive,
    CONFIRM_VAR.primary,
  ]);
  const toneColour: Record<Exclude<ButtonGroupConfirmTone, 'none'>, unknown> = {
    success: toneColours[0],
    warning: toneColours[1],
    destructive: toneColours[2],
    primary: toneColours[3],
  };
  const controlRadius = Array.isArray(radii) ? radiusPoints(radii) : undefined;
  const selectedIndex = selectionMode
    ? options.findIndex((option) => option.value === selected)
    : -1;
  // A key keeps the array stable across renders, so callers can rebuild `options` freely.
  const blockedKey = Array.from({ length: segments }, (_, i) => {
    const option = options[i];
    if (disabled) return '1';
    if (!option) return '0';
    return option.disabled || (option.content != null && !option.onPress) ? '1' : '0';
  }).join('');
  const blocked = useMemo(() => blockedKey.split('').map((flag) => flag === '1'), [blockedKey]);
  const confirm = useCallback(
    (key: string, label: string) => {
      setConfirming((current) => new Set(current).add(key));
      AccessibilityInfo.announceForAccessibility(label);
      clearTimeout(timers.current.get(key));
      timers.current.set(
        key,
        setTimeout(() => {
          setConfirming((current) => {
            const next = new Set(current);
            next.delete(key);
            return next;
          });
          timers.current.delete(key);
        }, confirmDuration),
      );
    },
    [confirmDuration],
  );
  const activate = useCallback(
    (index: number) => {
      if (disabled) return;
      if (menu && index === options.length) {
        setOpenMenu('__group__');
        return;
      }
      const option = options[index];
      if (!option || option.disabled) return;
      if (option.menu) {
        setOpenMenu(option.value);
        return;
      }
      if (option.content != null && !option.onPress) return;
      option.onPress?.();
      if (selectionMode && option.value !== selected) {
        changed.current = true;
        setSelected(option.value);
        pressHaptics.selection();
      } else if (!selectionMode) pressHaptics.impact();
      if (option.confirmLabel) confirm(option.value, option.confirmLabel);
    },
    [confirm, disabled, menu, options, pressHaptics, selected, selectionMode, setSelected],
  );
  const cross = useCallback(
    (index: number) => {
      slideHaptics.selection();
      if (expand) setHover(index);
    },
    [expand, slideHaptics],
  );
  const slideEnd = useCallback(() => setHover(null), []);
  const groupMotion = useButtonGroupMotion({
    frames,
    blocked,
    selected: selectedIndex,
    selectionMode,
    vertical,
    slide: slideToSelect && !disabled,
    highlight,
    onCommit: activate,
    onCross: cross,
    onSlideEnd: slideEnd,
    motion: override,
    testID,
  });
  const { rest, pressIn, follow, dragging } = groupMotion;
  const selectedRef = useRef(selectedIndex);
  useEffect(() => {
    selectedRef.current = selectedIndex;
  }, [selectedIndex]);
  /** After a press lifts: settle unless the press changed the selection (that render moves it). */
  const release = useCallback(() => {
    setTimeout(() => {
      if (!changed.current && !dragging.get()) rest(selectedRef.current);
      changed.current = false;
    }, 0);
  }, [dragging, rest]);
  const openIndex =
    openMenu === null
      ? -1
      : openMenu === '__group__'
        ? options.length
        : options.findIndex((option) => option.value === openMenu);
  useEffect(() => {
    if (dragging.get()) follow();
    else if (openIndex >= 0) pressIn(openIndex);
    else rest(selectedIndex);
  }, [dragging, follow, frames, openIndex, pressIn, rest, selectedIndex]);
  const setSize = (index: number) => (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSizes((current) => {
      const previous = current[index];
      if (previous && previous.width === width && previous.height === height) return current;
      const copy = [...current];
      copy[index] = { width, height };
      return copy;
    });
  };
  const innerRadius =
    activeShape === 'pill' || controlRadius === undefined
      ? undefined
      : { borderRadius: Math.max(0, controlRadius - TRAY_INSET) };
  const iconSize = ICON_SIZE[size];
  const textClass = labelText({ size });
  const segmentLayout = LinearTransition.springify()
    .duration(morph.spring.duration)
    .dampingRatio(morph.spring.dampingRatio);
  const deepPress = { pressScale: Math.max(0.8, 1 - (1 - press.pressScale) * 2.5) };
  const pressOverride = (iconOnlySegment: boolean): MotionOverride | undefined => {
    if (!iconOnlySegment) return override;
    return typeof override === 'string'
      ? { feel: override, ...deepPress }
      : { ...override, ...deepPress };
  };

  const renderOption = (option: ButtonGroupOption<T>, index: number) => {
    const inactive = disabled || Boolean(option.disabled);
    const isSelected = selectionMode && option.value === selected;
    const open = hover !== null ? hover === index : isSelected;
    const showsIconOnly =
      option.icon != null && ((option.iconOnly ?? iconOnly) || (expand && !open));
    const confirmed = confirming.has(option.value) && option.confirmLabel !== undefined;
    const label = confirmed ? (option.confirmLabel ?? option.label) : option.label;
    const tone = confirmed ? (option.confirmTone ?? 'success') : 'none';
    const colour =
      tone !== 'none' ? toneColour[tone] : option.destructive ? destructiveColour : labelColour;
    const iconColour = typeof colour === 'string' ? colour : '';
    const textColour =
      tone !== 'none'
        ? CONFIRM_TEXT[tone]
        : option.destructive
          ? 'text-destructive'
          : LABEL[surface];
    const icon = renderIcon(
      confirmed ? (option.confirmIcon ?? option.icon) : option.icon,
      iconColour,
      iconSize,
    );
    const segmentClass = buttonGroupSegmentVariants({ size, iconOnly: showsIconOnly });
    const body = (
      <>
        {icon != null ? (
          <LayoutAnimationConfig skipEntering skipExiting>
            <Animated.View
              key={confirmed ? 'confirm' : 'icon'}
              entering={FadeIn.duration(morph.fade.duration)}
            >
              {icon}
            </Animated.View>
          </LayoutAnimationConfig>
        ) : null}
        {option.content != null ? (
          option.content
        ) : showsIconOnly ? null : (
          <SegmentLabel
            text={label}
            reserve={[
              option.label,
              ...(option.confirmLabel ? [option.confirmLabel] : []),
              ...(option.reserveLabels ?? []),
            ]}
            className={textClass}
            motion={override}
          />
        )}
        {option.menu ? (
          <Chevron
            open={openMenu === option.value}
            className={CHEVRON[surface]}
            motion={override}
          />
        ) : null}
      </>
    );
    let control: ReactNode;
    if (option.menu) {
      const engine = option.menuEngine ?? 'javascript';
      control = (
        <Menu
          triggerLabel={option.label}
          trigger={<View className="flex-row items-center gap-1.5">{body}</View>}
          triggerClassName={segmentClass}
          actions={option.menu}
          onSelect={(id) => option.onMenuSelect?.(id)}
          engine={engine}
          {...(engine === 'javascript'
            ? {
                open: openMenu === option.value,
                onOpenChange: (next: boolean) => setOpenMenu(next ? option.value : null),
                motion: override,
              }
            : {})}
          disabled={inactive}
          haptics={pressHaptics.enabled}
          testID={testID ? `${testID}-${option.value}` : undefined}
        />
      );
    } else if (option.content != null && !option.onPress) {
      control = (
        <View
          accessible
          accessibilityLabel={option.label}
          className={cn(segmentClass, inactive && 'opacity-50')}
          testID={testID ? `${testID}-${option.value}` : undefined}
        >
          {body}
        </View>
      );
    } else {
      control = (
        <Pressable
          accessibilityRole={selectionMode ? 'tab' : 'button'}
          accessibilityLabel={label}
          accessibilityState={{
            selected: selectionMode ? isSelected : undefined,
            disabled: inactive,
          }}
          disabled={inactive}
          haptics={false}
          motion={pressOverride(showsIconOnly)}
          hitSlop={TRAY_INSET}
          className={segmentClass}
          testID={testID ? `${testID}-${option.value}` : undefined}
          onPressIn={() => {
            changed.current = false;
            pressIn(index);
          }}
          onPressOut={release}
          onPress={() => activate(index)}
        >
          {body}
        </Pressable>
      );
    }
    return (
      <TextClassContext.Provider key={option.value} value={textColour}>
        <Animated.View
          layout={expand ? segmentLayout : undefined}
          className={cn('min-w-0', fill ? 'flex-1' : 'shrink', showsIconOnly && 'shrink-0')}
          testID={testID ? `${testID}-${option.value}-segment` : undefined}
        >
          <View
            onLayout={setSize(index)}
            className={cn('min-w-0', fill && 'flex-1')}
            testID={testID ? `${testID}-${option.value}-slot` : undefined}
          >
            {control}
          </View>
        </Animated.View>
      </TextClassContext.Provider>
    );
  };

  const groupMenu = menu ? (
    <TextClassContext.Provider value={LABEL[surface]}>
      <View
        onLayout={setSize(options.length)}
        className={cn('shrink-0', fill && 'flex-1')}
        testID={testID ? `${testID}-menu-slot` : undefined}
      >
        <Menu
          triggerLabel={menu.label}
          trigger={
            <Chevron
              open={openMenu === '__group__'}
              className={CHEVRON[surface]}
              motion={override}
            />
          }
          triggerClassName={buttonGroupSegmentVariants({ size, iconOnly: true })}
          actions={menu.actions}
          onSelect={menu.onSelect}
          engine={menu.engine ?? 'javascript'}
          width={menu.width ?? MENU_WIDTH}
          {...((menu.engine ?? 'javascript') === 'javascript'
            ? {
                open: openMenu === '__group__',
                onOpenChange: (next: boolean) => setOpenMenu(next ? '__group__' : null),
                motion: override,
              }
            : {})}
          disabled={disabled}
          haptics={pressHaptics.enabled}
          testID={testID ? `${testID}-menu` : undefined}
        />
      </View>
    </TextClassContext.Provider>
  ) : null;

  return (
    <GestureDetector gesture={groupMotion.gesture}>
      <View
        accessibilityRole={selectionMode ? 'tablist' : 'toolbar'}
        accessibilityLabel={accessibilityLabel}
        onLayout={(event) => setTrayWidth(event.nativeEvent.layout.width)}
        testID={testID}
        style={style}
        className={cn(
          'relative max-w-full p-1',
          vertical ? 'flex-col' : 'flex-row',
          fill ? 'w-full self-stretch' : 'self-start',
          TRAY[surface],
          glass && !filled && 'bg-transparent',
          radius,
          className,
        )}
      >
        {glass}
        <View pointerEvents="none" className="absolute inset-0" style={{ direction: 'ltr' }}>
          {highlight ? (
            <Highlight
              values={groupMotion.values}
              className={cn(HIGHLIGHT[surface], innerRadius ? undefined : radius)}
              style={innerRadius}
              testID={testID ? `${testID}-highlight` : undefined}
            />
          ) : null}
          {dividers
            ? frames.slice(0, -1).map((frame, i) => {
                const next = frames[i + 1];
                if (!frame || !next || i >= segments - 1) return null;
                return (
                  <Divider
                    key={i}
                    index={i}
                    frame={frame}
                    next={next}
                    vertical={vertical}
                    className={DIVIDER[surface]}
                    active={groupMotion.active}
                    visible={groupMotion.visible}
                    testID={testID ? `${testID}-divider-${i}` : undefined}
                  />
                );
              })
            : null}
        </View>
        {options.map(renderOption)}
        {groupMenu}
        {surface === 'outline' && !glass ? (
          <View
            pointerEvents="none"
            className={cn('absolute inset-0 border border-border', radius)}
          />
        ) : null}
      </View>
    </GestureDetector>
  );
}
