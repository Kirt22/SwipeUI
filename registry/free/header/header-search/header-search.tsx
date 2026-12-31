// swipeui:header-search@2.5.2
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import MaskedView from '@expo/ui/community/masked-view';
import { BlurView } from 'expo-blur';
import Animated, {
  cancelAnimation,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useCSSVariable, useUniwind } from 'uniwind';
import { GlassSurface, useGlassMaterial } from '@/components/swipeui/glass/glass-surface';
import type { GlassSurfaceProps } from '@/components/swipeui/glass/glass-surface';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { ScrollEdgeFade } from '@/components/swipeui/lib/scroll-edge-fade';
import type { ScrollEdgeStop } from '@/components/swipeui/lib/scroll-edge-fade';
import { MAX_FONT_SIZE_MULTIPLIER } from '@/components/swipeui/lib/tokens';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { SearchIcon } from '@/components/swipeui/ui/search-field';
import { Text } from '@/components/swipeui/ui/text';
import { TextField } from '@/components/swipeui/ui/text-field';
import type { TextFieldProps, TextFieldRef } from '@/components/swipeui/ui/text-field';

const AnimatedBlurView = Animated.createAnimatedComponent(BlurView);

/** Every circle and the search capsule share this height. */
const BAR = 48;
/** The space between the pieces of the row. */
const GAP = 8;
/** Space above and below the row. */
const PAD = 8;
/** The room the close button takes: its circle and the gap before it. */
const CLOSE = BAR + GAP;
/** Where the search glyph sits inside the capsule, so it is centred in the resting circle. */
const ICON_INSET = (BAR - 20) / 2;
/** How far the content scrolls while a revealed title comes in, ending at `revealTitleAt`. */
const REVEAL_SPAN = 16;
/** How far a revealed title rises as it comes in. */
const REVEAL_RISE = 6;

/**
 * The header's height for a given top inset: the row and its padding. Pad
 * scroll content by it when the header floats over the content.
 */
export function headerSearchHeight(insetTop = 0): number {
  return insetTop + PAD * 2 + BAR;
}

/** The built-in wording of the search header. */
export type HeaderSearchMessages = {
  /**
   * The search field's spoken name, and the search button's, when `searchProps.label` isn't set.
   * @default 'Search'
   */
  searchLabel?: string;
  /**
   * The spoken name of the button that closes search.
   * @default 'Close search'
   */
  close?: string;
  /**
   * What pressing the title does, spoken after it when `onTitlePress` is set, such as
   * "Goes back to today".
   * @default none
   */
  titleHint?: string;
};

/** The search field's props. The query and the search itself stay yours. */
export type HeaderSearchFieldProps = Omit<TextFieldProps, 'label'> & {
  /** The field's spoken name. @default messages.searchLabel */
  label?: string;
  /** Called when the keyboard's Search key is pressed, with the query. */
  onSearch?: (query: string) => void;
};

export type HeaderSearchProps = Pick<
  GlassSurfaceProps,
  'material' | 'glassStyle' | 'blurTarget' | 'blurIntensity'
> & {
  /**
   * The title, centred in the bar. It fades away while searching and, unless `fadeTitleOnScroll` is
   * off, once the content scrolls. With `revealTitleOnScroll` it comes in as the content scrolls instead.
   */
  title?: string;
  /**
   * Makes the title a button, such as one that goes back to today on a day's page. Name what it
   * does with `messages.titleHint`. Without it the title is a plain heading.
   * @default undefined
   */
  onTitlePress?: () => void;
  /** Before everything else, such as a back or menu button. Use `HeaderSearchButton` for a glass circle that matches. */
  leading?: ReactNode;
  /**
   * Shows the glass search button. Turn it off for a plain title bar, such as a detail page, and put
   * your own button in `trailing`.
   * @default true
   */
  search?: boolean;
  /** The trailing button when `search` is off, such as a theme or share button. Use `HeaderSearchButton`. */
  trailing?: ReactNode;
  /**
   * Fades the title as the content scrolls under the bar. Turn it off to keep the title, as in a settings screen.
   * @default true
   */
  fadeTitleOnScroll?: boolean;
  /**
   * Keeps the title out of the bar at rest and brings it in as the content scrolls, the way a large
   * title hands over to the bar: put the page's own large title at the top of the content, and the
   * bar's title fades in with a short rise once that title has scrolled under the bar, and leaves
   * again on the way back. While it is out, the title is hidden from screen readers and takes no
   * press. Needs `scrollY`; without it the title shows as usual. `fadeTitleOnScroll` is ignored
   * while it is on.
   * @default false
   */
  revealTitleOnScroll?: boolean;
  /**
   * With `revealTitleOnScroll`, the scroll offset in points at which the title is fully in, usually
   * where the page's large title has passed under the bar. The title comes in over the 16 points
   * before it.
   * @default collapseDistance
   */
  revealTitleAt?: number;
  /** The field: its placeholder, value and callbacks. */
  searchProps?: HeaderSearchFieldProps;
  /** Controlled searching state: `true` while the search button is open as a field. */
  active?: boolean;
  /**
   * Opens as a field.
   * @default false
   */
  defaultActive?: boolean;
  /** Called when search opens or closes. Show suggestions or results while it's `true`. */
  onActiveChange?: (active: boolean) => void;
  /**
   * Moves the leading button out of the way while searching, so the field takes the row.
   * @default true
   */
  hideLeadingWhileActive?: boolean;
  /**
   * Clears the query when the close button is pressed.
   * @default true
   */
  clearOnClose?: boolean;
  /**
   * Closes search when the field loses focus with nothing typed.
   * @default true
   */
  closeOnEmptyBlur?: boolean;
  /** The content's vertical scroll offset, from `useHeaderScroll()`. Scrolling collapses the header. */
  scrollY?: SharedValue<number>;
  /**
   * How far the content scrolls before the header is fully collapsed.
   * @default 44
   */
  collapseDistance?: number;
  /**
   * What the header shows behind its buttons: `blur` is solid at rest and blurs the content once it
   * scrolls under; `glass` is a translucent blur from the start; `solid` is the background; `clear`
   * is nothing at rest, so a photo or a tint runs up behind the bar, then a soft blur as the content
   * scrolls: `blurIntensity` strong at the top of the screen and gone by the header's foot, with no
   * line, under a wash of the page's background that keeps the clock easy to read. Reduce
   * Transparency, and Android without a `blurTarget`, use the solid background (with `clear`, only
   * once the content scrolls).
   * @default 'blur'
   */
  backdrop?: 'blur' | 'glass' | 'solid' | 'clear';
  /**
   * With `backdrop="clear"`, the solid colour that comes in as the content scrolls where the blur
   * isn't available, such as the tint the page opens on.
   * @default the background token
   */
  backdropColor?: string;
  /**
   * Extra space above the row, usually the top safe-area inset.
   * @default 0
   */
  insetTop?: number;
  /**
   * Plays a light tap when search opens and closes.
   * @default true
   */
  haptics?: boolean;
  /** Replaces the built-in wording. */
  messages?: HeaderSearchMessages;
  /** Local motion feel or spring override. @default the app feel */
  motion?: MotionOverride;
  /** Classes merged over the header. */
  className?: string;
  /** Style escape hatch for the header. Position it absolutely over the content so the blur has something to show. */
  style?: StyleProp<ViewStyle>;
  /** The header gets `testID`, the search button `${testID}-open`, the field `${testID}-field`, the close button `${testID}-close` and a pressable title `${testID}-title`. */
  testID?: string;
};

export type HeaderSearchButtonProps = Pick<
  GlassSurfaceProps,
  'material' | 'glassStyle' | 'blurTarget' | 'blurIntensity'
> & {
  /** The icon, drawn in the middle of the circle. */
  icon: ReactNode;
  /** The spoken name. */
  accessibilityLabel: string;
  onPress?: () => void;
  /**
   * Plays a light tap on press.
   * @default true
   */
  haptics?: boolean;
  disabled?: boolean;
  /** Local motion feel or spring override. @default the app feel */
  motion?: MotionOverride;
  testID?: string;
};

/** A glass circle as tall as the search button, for the header's leading button. */
export function HeaderSearchButton({
  icon,
  accessibilityLabel,
  onPress,
  haptics = true,
  disabled,
  motion,
  testID,
  ...glass
}: HeaderSearchButtonProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      haptics={haptics}
      disabled={disabled}
      motion={motion}
      testID={testID}
      className="rounded-full"
      style={{ width: BAR, height: BAR }}
    >
      <GlassSurface
        {...glass}
        pointerEvents="none"
        className="flex-1 items-center justify-center rounded-full"
      >
        {icon}
      </GlassSurface>
    </Pressable>
  );
}

/** A plain cross: two rounded bars in the foreground colour. */
function CrossGlyph() {
  const color = useCSSVariable('--color-foreground');
  const bar = {
    position: 'absolute' as const,
    width: 16,
    height: 2,
    borderRadius: 1,
    backgroundColor: typeof color === 'string' ? color : undefined,
  };
  return (
    <View accessible={false} className="size-5 items-center justify-center">
      <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

/** Clamps a progress that may overshoot with a springy feel to 0…1. */
function clamp(value: number): number {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

/** How far a revealed title is in at a scroll offset: 0 out, 1 fully in at `at`. */
function revealAmount(offset: number, at: number): number {
  'worklet';
  return clamp((offset - (at - REVEAL_SPAN)) / REVEAL_SPAN);
}

/**
 * The leading slot. It narrows to nothing while its button shrinks into its own
 * centre, so the field flows into the room it leaves. Glass never fades: the
 * button leaves by scale alone.
 */
function Leading({
  children,
  progress,
  enabled,
  active,
  onMeasure,
}: {
  children: ReactNode;
  progress: SharedValue<number>;
  enabled: boolean;
  active: boolean;
  onMeasure: (width: number) => void;
}) {
  const [natural, setNatural] = useState(0);
  const slot = useAnimatedStyle(() => {
    const p = enabled ? clamp(progress.get()) : 0;
    return natural > 0 ? { width: natural * (1 - p) } : {};
  });
  const pop = useAnimatedStyle(() => {
    const p = enabled ? clamp(progress.get()) : 0;
    return { transform: [{ scale: Math.max(0.001, 1 - p) }] };
  });
  const gone = enabled && active;
  return (
    <Animated.View
      className="items-center justify-center"
      style={slot}
      pointerEvents={gone ? 'none' : 'box-none'}
      accessibilityElementsHidden={gone}
      importantForAccessibility={gone ? 'no-hide-descendants' : 'auto'}
    >
      <Animated.View
        className="flex-row items-center pe-2"
        style={pop}
        onLayout={(event) => {
          setNatural(event.nativeEvent.layout.width);
          onMeasure(event.nativeEvent.layout.width);
        }}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

/**
 * A fade down the header's height: nothing up to `from`, then growing softly to all of it at `to`.
 * Both count up from the header's foot (0) to the top of the screen (1). It is flat at both ends, so
 * neither end shows as a line.
 */
function softStops(from: number, to: number): ScrollEdgeStop[] {
  const steps = 12;
  const eased = Array.from({ length: steps + 1 }, (_, index) => {
    const t = 1 - index / steps;
    return { at: 1 - (from + (to - from) * t), opacity: t * t * t * (t * (t * 6 - 15) + 10) };
  });
  return [{ at: 0, opacity: 1 }, ...eased, { at: 1, opacity: 0 }];
}

/**
 * A clear header's blur, as four thin layers: each one's part of `blurIntensity`, and where up the
 * header it fades in. A blur lays a tint over what it blurs, so a layer that simply ended would end
 * in a line. Each fades out through a mask instead, and overlaps the next, stronger one, so the blur
 * deepens toward the top of the screen with no step on the way.
 */
const SOFT_LAYERS = [
  { part: 0.25, stops: softStops(0, 0.3) },
  { part: 0.4, stops: softStops(0.06, 0.46) },
  { part: 0.6, stops: softStops(0.18, 0.64) },
  { part: 0.9, stops: softStops(0.36, 0.86) },
];
/** The wash of the page's colour over the blur, growing all the way up. */
const WASH = softStops(0, 1);

/**
 * One thin layer of a clear header's blur. It comes in by its intensity, never by opacity, which
 * would break the effect on iOS.
 */
function SoftLayer({
  collapse,
  intensity,
  stops,
  height,
  tint,
  target,
  id,
}: {
  collapse: SharedValue<number>;
  intensity: number;
  stops: readonly ScrollEdgeStop[];
  height: number;
  tint: 'light' | 'dark';
  target: HeaderSearchProps['blurTarget'];
  id: string;
}) {
  const blurProps = useAnimatedProps(() => ({ intensity: intensity * collapse.get() }));
  return (
    <MaskedView
      style={StyleSheet.absoluteFill}
      // A mask reads only how opaque the fade is, not its colour.
      maskElement={<ScrollEdgeFade edge="top" height={height} stops={stops} id={id} />}
    >
      <AnimatedBlurView
        tint={tint}
        blurTarget={target}
        blurMethod="dimezisBlurViewSdk31Plus"
        animatedProps={blurProps}
        style={StyleSheet.absoluteFill}
      />
    </MaskedView>
  );
}

/**
 * A clear header's backdrop: nothing at rest, then a blur that deepens from nothing at the header's
 * foot to all of it at the top of the screen, under a wash of the page's colour. The blur's own tint
 * is grey: without the wash a photo turns muddy under it and a black page turns grey. Where there is
 * no blur a solid colour comes in instead.
 */
function ClearBackdrop({
  collapse,
  blur,
  target,
  intensity,
  height,
  color,
}: {
  collapse: SharedValue<number>;
  blur: boolean;
  target: HeaderSearchProps['blurTarget'];
  intensity: number;
  height: number;
  color?: string;
}) {
  const { theme } = useUniwind();
  const scheme = theme === 'dark' || String(theme).endsWith('-dark') ? 'dark' : 'light';
  const id = `headerClear${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // Over a blur, as much of the page's colour at the top as there is blur; without one, all of it.
  const cover = blur ? clamp(intensity / 100) : 1;
  const shown = useAnimatedStyle(() => ({ opacity: cover * collapse.get() }));
  return (
    <View pointerEvents="none" className="absolute inset-0">
      {blur ? (
        <>
          {SOFT_LAYERS.map(({ part, stops }, index) => (
            <SoftLayer
              key={part}
              collapse={collapse}
              intensity={intensity * part}
              stops={stops}
              height={height}
              tint={scheme}
              target={target}
              id={`${id}${index}`}
            />
          ))}
          <Animated.View className="absolute inset-0" style={shown}>
            <ScrollEdgeFade edge="top" height={height} stops={WASH} id={`${id}Wash`} />
          </Animated.View>
        </>
      ) : (
        <Animated.View
          className={cn('absolute inset-0', color === undefined && 'bg-background')}
          style={[color === undefined ? undefined : { backgroundColor: color }, shown]}
        />
      )}
    </View>
  );
}

/**
 * What sits behind the row: solid at rest and a blur of the content once it scrolls under, or with
 * `glass` a translucent blur all along (a still blur costs nothing per frame).
 */
function Backdrop({
  collapse,
  blur,
  glass,
  intensity,
}: {
  collapse: SharedValue<number>;
  blur: boolean;
  glass: boolean;
  intensity: number;
}) {
  const { theme } = useUniwind();
  const scheme = theme === 'dark' || String(theme).endsWith('-dark') ? 'dark' : 'light';
  // Blur fades by its intensity, never by opacity, which would break the effect on iOS.
  const blurProps = useAnimatedProps(() => ({ intensity: intensity * collapse.get() }));
  const solid = useAnimatedStyle(() => ({ opacity: blur ? 1 - collapse.get() : 1 }));
  const hairline = useAnimatedStyle(() => ({ opacity: collapse.get() }));
  if (blur && glass)
    return (
      <View pointerEvents="none" className="absolute inset-0">
        <BlurView
          tint={scheme}
          intensity={intensity}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
        />
        <View className="absolute inset-0 bg-background/45" />
        <Animated.View className="absolute inset-x-0 bottom-0 h-px bg-border" style={hairline} />
      </View>
    );
  return (
    <View pointerEvents="none" className="absolute inset-0">
      {blur ? (
        <AnimatedBlurView
          tint={scheme}
          animatedProps={blurProps}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
        />
      ) : null}
      <Animated.View className="absolute inset-0 bg-background" style={solid} />
      <Animated.View className="absolute inset-x-0 bottom-0 h-px bg-border" style={hairline} />
    </View>
  );
}

/**
 * A top bar with a centred title and a glass search button on the trailing
 * side. Tap the button and it stretches across the bar into a live field:
 * the title fades, the leading button shrinks away, the keyboard comes up and
 * a round close button takes the trailing corner. Close puts everything back.
 * As the content scrolls, the title fades and the bar turns into a blur of
 * what is under it, keeping its buttons; scrolling back to the top brings the
 * title back. With `revealTitleOnScroll` the title works the other way round:
 * out at rest, in once the page's own large title has scrolled under the bar.
 * The morph runs on the UI thread with the morph spring, and
 * Reduce Motion makes it instant.
 *
 * @example
 * const header = useHeaderScroll();
 * <View className="flex-1">
 *   <Animated.ScrollView showsVerticalScrollIndicator={false} onScroll={header.onScroll} contentContainerStyle={{ paddingTop: headerSearchHeight(insets.top) }}>{content}</Animated.ScrollView>
 *   <HeaderSearch
 *     title="Library"
 *     insetTop={insets.top}
 *     scrollY={header.scrollY}
 *     leading={<HeaderSearchButton icon={<BackIcon />} accessibilityLabel="Back" onPress={goBack} />}
 *     searchProps={{ placeholder: 'Search library', value: query, onValueChange: setQuery }}
 *     style={{ position: 'absolute', top: 0, left: 0, right: 0 }}
 *   />
 * </View>
 */
export function HeaderSearch({
  title,
  onTitlePress,
  leading,
  search = true,
  trailing,
  fadeTitleOnScroll = true,
  revealTitleOnScroll = false,
  revealTitleAt,
  searchProps,
  active: activeProp,
  defaultActive = false,
  onActiveChange,
  hideLeadingWhileActive = true,
  clearOnClose = true,
  closeOnEmptyBlur = true,
  scrollY,
  collapseDistance = 44,
  backdrop = 'blur',
  backdropColor,
  insetTop = 0,
  haptics = true,
  messages,
  material,
  glassStyle,
  blurTarget,
  blurIntensity = 60,
  motion: motionOverride,
  className,
  style,
  testID,
}: HeaderSearchProps) {
  const glass = { material, glassStyle, blurTarget, blurIntensity };
  const motion = useMotion('morph', motionOverride);
  const input = useRef<TextFieldRef>(null);
  const backdropMaterial = useGlassMaterial('blur', blurTarget !== undefined);
  const [active, setActive] = useControllableState({
    value: activeProp,
    defaultValue: defaultActive,
    onChange: onActiveChange,
  });
  const [query, setQuery] = useControllableState({
    value: searchProps?.value,
    defaultValue: searchProps?.defaultValue ?? '',
    onChange: searchProps?.onValueChange,
  });
  const [rowWidth, setRowWidth] = useState(0);
  const [leadingWidth, setLeadingWidth] = useState(0);
  const disabled = Boolean(searchProps?.disabled || searchProps?.editable === false);

  const progress = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    const target = active ? 1 : 0;
    progress.set(motion.reduced ? target : withSpring(target, motion.spring));
    return () => cancelAnimation(progress);
  }, [active, motion.reduced, motion.spring, progress]);

  useEffect(() => {
    if (!active) {
      input.current?.blur();
      return;
    }
    // Wait a frame so the field is laid out before the keyboard asks for it.
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [active]);

  const close = () => {
    if (clearOnClose) setQuery('');
    Keyboard.dismiss();
    setActive(false);
  };

  const fallback = useSharedValue(0);
  const scroll = scrollY ?? fallback;
  const collapse = useDerivedValue(() => clamp(scroll.get() / Math.max(1, collapseDistance)));

  // A revealed title is out at rest and comes in over the last few points before `revealTitleAt`.
  const reveal = revealTitleOnScroll && scrollY !== undefined;
  const revealAt = revealTitleAt ?? collapseDistance;
  const rise = motion.reduced ? 0 : REVEAL_RISE;
  // While it is out it leaves the accessibility tree and takes no press. Only crossing the edge
  // re-renders; the fade itself runs on the UI thread.
  const [titleOutState, setTitleOut] = useState(
    () => reveal && revealAmount(scroll.get(), revealAt) <= 0,
  );
  useAnimatedReaction(
    () => reveal && revealAmount(scroll.get(), revealAt) <= 0,
    (next, previous) => {
      if (next !== previous) scheduleOnRN(setTitleOut, next);
    },
    [reveal, revealAt],
  );
  const titleOut = reveal && titleOutState;

  // The open field spans the row, less the close button and any leading button that stays.
  const open = Math.max(
    BAR,
    rowWidth - CLOSE - (hideLeadingWhileActive || leading === undefined ? 0 : leadingWidth),
  );
  const capsule = useAnimatedStyle(() => ({
    width: rowWidth > 0 ? BAR + (open - BAR) * clamp(progress.get()) : BAR,
  }));
  const field = useAnimatedStyle(() => ({ opacity: clamp((progress.get() - 0.35) / 0.65) }));
  const closeSlot = useAnimatedStyle(() => ({ width: clamp(progress.get()) * CLOSE }));
  const closePop = useAnimatedStyle(() => ({
    transform: [{ scale: Math.max(0.001, clamp(progress.get())) }],
  }));
  const titleStyle = useAnimatedStyle(() => {
    if (reveal) {
      const shown = revealAmount(scroll.get(), revealAt);
      const searching = clamp(progress.get());
      return {
        opacity: shown * (1 - searching),
        transform: [{ translateY: rise * (1 - shown) }, { scale: 1 - 0.06 * searching }],
      };
    }
    const hidden = Math.max(fadeTitleOnScroll ? collapse.get() : 0, clamp(progress.get()));
    return { opacity: 1 - hidden, transform: [{ scale: 1 - 0.06 * hidden }] };
  });

  const { label, onSearch, onFocus, onBlur, onSubmitEditing, placeholder, ...fieldProps } =
    searchProps ?? {};
  const name = label ?? messages?.searchLabel ?? 'Search';
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  const titleAlone = title !== undefined && leading === undefined && trailing === undefined;

  return (
    <View
      // A clear header has no edge of its own, so its buttons' shadows run past its foot.
      className={cn(backdrop !== 'clear' && 'overflow-hidden', className)}
      style={[{ paddingTop: insetTop }, style]}
      testID={testID}
    >
      {backdrop === 'clear' ? (
        <ClearBackdrop
          collapse={collapse}
          blur={backdropMaterial === 'blur'}
          target={blurTarget}
          intensity={blurIntensity}
          height={headerSearchHeight(insetTop)}
          color={backdropColor}
        />
      ) : (
        <Backdrop
          collapse={collapse}
          blur={backdrop !== 'solid' && backdropMaterial === 'blur'}
          glass={backdrop === 'glass'}
          intensity={blurIntensity}
        />
      )}
      <View
        className="flex-row items-center px-4"
        style={{ paddingVertical: PAD }}
        onLayout={(event) => setRowWidth(event.nativeEvent.layout.width - 32)}
      >
        {title !== undefined ? (
          <Animated.View
            pointerEvents={onTitlePress && !active && !titleOut ? 'box-none' : 'none'}
            accessibilityElementsHidden={active || titleOut}
            importantForAccessibility={active || titleOut ? 'no-hide-descendants' : 'auto'}
            className="absolute inset-y-0 items-center justify-center"
            // Clear of the circles on both sides, so a long title never runs under them.
            style={[{ left: 16 + CLOSE, right: 16 + CLOSE }, titleStyle]}
          >
            {onTitlePress ? (
              // A pressable title keeps the heading's look; the press shows as the shared squeeze.
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={title}
                accessibilityHint={messages?.titleHint}
                disabled={active || titleOut}
                haptics={haptics}
                motion={motionOverride}
                onPress={onTitlePress}
                testID={part('title')}
                className="max-w-full justify-center rounded-full px-3"
                style={{ minHeight: BAR }}
              >
                <Text
                  variant="headline"
                  numberOfLines={1}
                  maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER.tabLabel}
                  className="font-semibold"
                >
                  {title}
                </Text>
              </Pressable>
            ) : (
              <Text
                variant="headline"
                accessibilityRole="header"
                numberOfLines={1}
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER.tabLabel}
                className="font-semibold"
              >
                {title}
              </Text>
            )}
          </Animated.View>
        ) : null}
        {leading !== undefined ? (
          <Leading
            progress={progress}
            enabled={hideLeadingWhileActive}
            active={active}
            onMeasure={setLeadingWidth}
          >
            {leading}
          </Leading>
        ) : null}
        {search ? (
          <>
            <View className="min-w-0 flex-1 items-end">
              <Animated.View style={[{ height: BAR }, capsule]}>
                <GlassSurface {...glass} className="flex-1 justify-center rounded-full">
                  <View
                    pointerEvents="none"
                    className="absolute"
                    style={{ left: ICON_INSET, top: ICON_INSET }}
                  >
                    <SearchIcon />
                  </View>
                  <Animated.View
                    className="flex-1 justify-center"
                    style={[{ paddingLeft: ICON_INSET + 22, paddingRight: 8 }, field]}
                    pointerEvents={active ? 'auto' : 'none'}
                    accessibilityElementsHidden={!active}
                    importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
                  >
                    <TextField
                      {...fieldProps}
                      ref={input}
                      label={name}
                      labelPlacement="hidden"
                      // The glass capsule is the field: no fill, border or ring of its own, focused or not.
                      // Underline with no border is the one appearance that never draws a surface.
                      appearance="underline"
                      shape="pill"
                      focusRing="none"
                      controlClassName="border-0 bg-transparent px-0"
                      placeholder={placeholder ?? name}
                      clearButton="never"
                      value={query}
                      onValueChange={setQuery}
                      returnKeyType="search"
                      testID={part('field')}
                      onFocus={(event) => {
                        if (!active) setActive(true);
                        onFocus?.(event);
                      }}
                      onBlur={(event) => {
                        if (closeOnEmptyBlur && query.trim() === '') setActive(false);
                        onBlur?.(event);
                      }}
                      onSubmitEditing={(event) => {
                        onSubmitEditing?.(event);
                        if (!event.isDefaultPrevented?.()) onSearch?.(query);
                      }}
                    />
                  </Animated.View>
                </GlassSurface>
                {active ? null : (
                  // At rest the circle is one button that opens search.
                  <Pressable
                    accessibilityLabel={query ? `${name}, ${query}` : name}
                    accessibilityState={{ expanded: false }}
                    disabled={disabled}
                    haptics={haptics}
                    motion={motionOverride}
                    testID={part('open')}
                    className="absolute inset-0 rounded-full"
                    onPress={() => setActive(true)}
                  />
                )}
              </Animated.View>
            </View>
            <Animated.View
              className="items-center justify-center"
              style={closeSlot}
              pointerEvents={active ? 'box-none' : 'none'}
              accessibilityElementsHidden={!active}
              importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
            >
              <Animated.View className="ps-2" style={closePop}>
                <HeaderSearchButton
                  {...glass}
                  icon={<CrossGlyph />}
                  accessibilityLabel={messages?.close ?? 'Close search'}
                  haptics={haptics}
                  motion={motionOverride}
                  testID={part('close')}
                  onPress={close}
                />
              </Animated.View>
            </Animated.View>
          </>
        ) : (
          // The row spans the centred title: it passes touches through, so a pressable title
          // takes its press and only the trailing slot's own controls are hit.
          <View
            pointerEvents="box-none"
            className="min-w-0 flex-1 flex-row items-center justify-end"
            // The title lies over the row, so on its own it needs the height a button would give.
            style={titleAlone ? { minHeight: BAR } : undefined}
          >
            {trailing !== undefined ? (
              <View className="flex-row items-center ps-2">{trailing}</View>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}
