// swipeui:settings-core@2.0.0
import type { ReactNode } from 'react';
import { I18nManager, View } from 'react-native';
import type { ScrollViewProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import type { GlassMaterial } from '@/components/swipeui/glass/glass-surface';
import {
  HeaderSearch,
  HeaderSearchButton,
  headerSearchHeight,
} from '@/components/swipeui/header/header-search';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useTheme } from '@/components/swipeui/lib/theme';
import { IconMorph } from '@/components/swipeui/ui/icon-morph';

/** How the header's glass buttons draw. Every Settings screen takes these. */
export type SettingsGlassProps = {
  /**
   * The buttons' material: Liquid Glass where supported (`auto`), or force `glass`, `blur` or the
   * solid `opaque` surface. Reduce Transparency always draws the solid surface.
   * @default 'auto'
   */
  material?: GlassMaterial | 'auto';
  /** Native glass style. @default 'regular' */
  glassStyle?: 'regular' | 'clear';
};

/** The words on the header's buttons. */
export type SettingsHeaderMessages = {
  /** @default 'Back' */
  back: string;
  /** @default 'Close' */
  close: string;
  /** @default 'Switch to dark appearance' */
  toDark: string;
  /** @default 'Switch to light appearance' */
  toLight: string;
};

export const SETTINGS_HEADER_MESSAGES: SettingsHeaderMessages = {
  back: 'Back',
  close: 'Close',
  toDark: 'Switch to dark appearance',
  toLight: 'Switch to light appearance',
};

const GLYPHS = {
  back: ['m15 5-7 7 7 7'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
} as const;

/** The Back chevron or the Close cross, in the foreground colour. Back mirrors in right-to-left. */
export function SettingsHeaderGlyph({ name }: { name: keyof typeof GLYPHS }) {
  const color = useCSSVariable('--color-foreground');
  const mirror = name === 'back' && I18nManager.isRTL;
  return (
    <View
      accessible={false}
      style={mirror ? { transform: [{ scaleX: -1 }] } : undefined}
      className="size-5 items-center justify-center"
    >
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        {GLYPHS[name].map((d) => (
          <Path
            key={d}
            d={d}
            stroke={typeof color === 'string' ? color : 'transparent'}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </Svg>
    </View>
  );
}

/** A 48-point glass Back or Close button that matches the search button. */
export function SettingsHeaderButton({
  kind,
  onPress,
  accessibilityLabel,
  haptics = true,
  motion,
  testID,
  ...glass
}: SettingsGlassProps & {
  kind: 'back' | 'close';
  onPress: () => void;
  accessibilityLabel: string;
  haptics?: boolean;
  motion?: MotionOverride;
  testID?: string;
}) {
  return (
    <HeaderSearchButton
      {...glass}
      icon={<SettingsHeaderGlyph name={kind} />}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      haptics={haptics}
      motion={motion}
      testID={testID}
    />
  );
}

/**
 * A 48-point glass button that flips the whole app between Light and Dark; its sun morphs into a
 * moon. Detail pages show it where the main screen shows search.
 */
export function SettingsThemeButton({
  haptics = true,
  motion,
  messages,
  testID,
  ...glass
}: SettingsGlassProps & {
  haptics?: boolean;
  motion?: MotionOverride;
  messages?: Partial<SettingsHeaderMessages>;
  testID?: string;
}) {
  const { resolvedScheme, setScheme } = useTheme();
  const words = { ...SETTINGS_HEADER_MESSAGES, ...messages };
  const dark = resolvedScheme === 'dark';
  return (
    <HeaderSearchButton
      {...glass}
      icon={<IconMorph name="sun-moon" state={dark} size={22} motion={motion} />}
      accessibilityLabel={dark ? words.toLight : words.toDark}
      onPress={() => setScheme(dark ? 'light' : 'dark')}
      haptics={haptics}
      motion={motion}
      testID={testID}
    />
  );
}

/** The search wiring the main screen hands its header. */
export type SettingsHeaderSearch = {
  value: string;
  onValueChange: (value: string) => void;
  /** The field's placeholder and spoken name. */
  label: string;
  onActiveChange?: (active: boolean) => void;
};

/**
 * A Settings screen's frame: Header search floating over the scrolling content, which slides under
 * its blur. The title stays put as the content scrolls.
 */
export function SettingsScreenFrame({
  title,
  leading,
  trailing,
  search,
  glass,
  haptics,
  motion,
  messages,
  scrollViewProps,
  renderScroll,
  className,
  style,
  overlay,
  children,
  testID,
}: {
  title: string;
  leading?: ReactNode;
  /** Shown when `search` is not set. */
  trailing?: ReactNode;
  search?: SettingsHeaderSearch;
  glass: SettingsGlassProps;
  haptics: boolean;
  motion?: MotionOverride;
  messages?: { close?: string };
  scrollViewProps?: ScrollViewProps;
  /** Swap in another scroll view (such as a keyboard-aware form one); it receives the props to spread. */
  renderScroll?: (props: {
    onScroll: (offset: number) => void;
    contentContainerStyle: ViewStyle;
    children: ReactNode;
  }) => ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  /** Drawn above everything, such as a dialog. */
  overlay?: ReactNode;
  children: ReactNode;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });
  const contentContainerStyle: ViewStyle = {
    paddingTop: headerSearchHeight(insets.top) + 8,
    paddingBottom: insets.bottom + 24,
  };
  return (
    <View className={cn('flex-1 bg-background', className)} style={style} testID={testID}>
      {renderScroll ? (
        renderScroll({
          onScroll: (offset) => scrollY.set(offset),
          contentContainerStyle,
          children,
        })
      ) : (
        <Animated.ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          {...scrollViewProps}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={contentContainerStyle}
          testID={testID ? `${testID}-scroll` : undefined}
        >
          {children}
        </Animated.ScrollView>
      )}
      <HeaderSearch
        {...glass}
        title={title}
        leading={leading}
        search={search !== undefined}
        trailing={trailing}
        fadeTitleOnScroll={false}
        backdrop="glass"
        searchProps={
          search
            ? {
                value: search.value,
                onValueChange: search.onValueChange,
                placeholder: search.label,
                label: search.label,
              }
            : undefined
        }
        onActiveChange={search?.onActiveChange}
        insetTop={insets.top}
        scrollY={scrollY}
        haptics={haptics}
        motion={motion}
        messages={messages?.close ? { close: messages.close } : undefined}
        style={{ position: 'absolute', top: 0, left: 0, right: 0 }}
        testID={testID ? `${testID}-header` : undefined}
      />
      {overlay}
    </View>
  );
}
