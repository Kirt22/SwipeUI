// swipeui:native-tabs-preset@1.4.1
import { Platform } from 'react-native';
import type { ColorValue, StyleProp, TextStyle } from 'react-native';
import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import { useCSSVariable } from 'uniwind';
import { readsOn } from '@/components/swipeui/lib/reads-on';

/** An icon for `NativeTabs.Trigger.Icon`: SF Symbols on iOS, Material Symbols on Android. */
export type NativeTabIcon = {
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
};

function icon(sf: SFSymbol, selected: SFSymbol, md: AndroidSymbol): NativeTabIcon {
  return { sf: { default: sf, selected }, md };
}

/**
 * Matched icons for common destinations. iOS switches to the filled symbol
 * when the tab is selected, as Apple's own apps do.
 */
export const NATIVE_TAB_ICONS = {
  home: icon('house', 'house.fill', 'home'),
  search: icon('magnifyingglass', 'magnifyingglass', 'search'),
  explore: icon('safari', 'safari.fill', 'explore'),
  library: icon('books.vertical', 'books.vertical.fill', 'library_books'),
  inbox: icon('tray', 'tray.fill', 'inbox'),
  messages: icon('bubble.left', 'bubble.left.fill', 'chat'),
  notifications: icon('bell', 'bell.fill', 'notifications'),
  favorites: icon('heart', 'heart.fill', 'favorite'),
  saved: icon('bookmark', 'bookmark.fill', 'bookmark'),
  cart: icon('cart', 'cart.fill', 'shopping_cart'),
  calendar: icon('calendar', 'calendar', 'calendar_today'),
  create: icon('plus.circle', 'plus.circle.fill', 'add_circle'),
  profile: icon('person', 'person.fill', 'person'),
  account: icon('person.crop.circle', 'person.crop.circle.fill', 'account_circle'),
  settings: icon('gearshape', 'gearshape.fill', 'settings'),
} as const satisfies Record<string, NativeTabIcon>;

export type NativeTabIconName = keyof typeof NATIVE_TAB_ICONS;

/**
 * The icon props for a destination, to spread on `NativeTabs.Trigger.Icon`.
 *
 * @example
 * <NativeTabs.Trigger name="index">
 *   <NativeTabs.Trigger.Icon {...nativeTabIcon('home')} />
 *   <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
 * </NativeTabs.Trigger>
 */
export function nativeTabIcon(name: NativeTabIconName): NativeTabIcon {
  return NATIVE_TAB_ICONS[name];
}

/** The `NativeTabs` props the preset sets. Spread your own after it to override any of them. */
type NativeLabelStyle = StyleProp<
  Pick<TextStyle, 'fontFamily' | 'fontSize' | 'fontStyle' | 'fontWeight' | 'color'>
>;
export type NativeTabsTheme = {
  tintColor: ColorValue;
  iconColor: ColorValue | { default?: ColorValue; selected?: ColorValue };
  labelStyle: NativeLabelStyle | { default?: NativeLabelStyle; selected?: NativeLabelStyle };
  badgeBackgroundColor: ColorValue;
  badgeTextColor: ColorValue;
  indicatorColor: ColorValue;
  rippleColor: ColorValue;
  backgroundColor: ColorValue;
};

/** Token values the theme is built from, as colour strings. */
export type NativeTabsColors = {
  active: string;
  inactive: string;
  surface: string;
  accent: string;
  /** Text and icons on `accent`. Android's selected icon takes it when `active` is too faint there. */
  onAccent?: string;
  badge: string;
  badgeText: string;
};

const VARIABLES = [
  '--color-tab-active',
  '--color-tab-inactive',
  '--color-surface',
  '--color-accent',
  '--color-destructive',
  '--color-destructive-foreground',
  '--color-accent-foreground',
] as const;

/** Android draws the selected icon on the `accent` pill, where a bright accent can hide `active`. */
function selectedIcon({ active, accent, onAccent, surface }: NativeTabsColors) {
  const swap = Platform.OS === 'android' && onAccent && !readsOn(active, accent, 3, surface);
  return swap ? onAccent : active;
}

/** Builds the `NativeTabs` props from token colours. */
export function nativeTabsTheme(colors: NativeTabsColors): NativeTabsTheme {
  return {
    tintColor: colors.active,
    iconColor: { default: colors.inactive, selected: selectedIcon(colors) },
    labelStyle: {
      default: { color: colors.inactive },
      selected: { color: colors.active, fontWeight: '600' },
    },
    badgeBackgroundColor: colors.badge,
    badgeTextColor: colors.badgeText,
    // Android's Material 3 bar: the pill behind the selected icon, and the press ripple.
    indicatorColor: colors.accent,
    rippleColor: colors.accent,
    // Drawn on Android and on iOS 18 and earlier; iOS 26 draws Liquid Glass and ignores it.
    backgroundColor: colors.surface,
  };
}

/**
 * SwipeUI's tokens as `NativeTabs` props: `tab-active` and `tab-inactive`
 * for icons and labels, `destructive` badges, `surface` behind the bar and
 * an `accent` indicator on Android, whose icon turns to `accent-foreground`
 * when `tab-active` is under 3:1 on it. It follows the theme, so light and dark
 * both match the rest of the app.
 *
 * @example
 * // app/(tabs)/_layout.tsx, with NativeTabs from expo-router/native-tabs
 * const theme = useNativeTabsTheme();
 * <NativeTabs {...theme} minimizeBehavior="onScrollDown">
 *   <NativeTabs.Trigger name="index">
 *     <NativeTabs.Trigger.Icon {...nativeTabIcon('home')} />
 *     <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
 *     <NativeTabs.Trigger.Badge>3</NativeTabs.Trigger.Badge>
 *   </NativeTabs.Trigger>
 * </NativeTabs>
 */
export function useNativeTabsTheme(): NativeTabsTheme {
  const [active, inactive, surface, accent, badge, badgeText, onAccent] = useCSSVariable([
    ...VARIABLES,
  ]);
  const value = (color: string | number | undefined) => String(color ?? '');
  return nativeTabsTheme({
    active: value(active),
    inactive: value(inactive),
    surface: value(surface),
    accent: value(accent),
    onAccent: value(onAccent),
    badge: value(badge),
    badgeText: value(badgeText),
  });
}

/** SDK 58 search trigger props. SDK 57 uses expo-router/unstable-native-tabs. Automatic activation needs iOS 26.1+. */
export const NATIVE_SEARCH_TAB_OPTIONS = { role: 'search' } as const;
/** Spread on NativeTabs to request system scroll minimization; system support varies by platform. */
export const NATIVE_TABS_SCROLL_OPTIONS = {
  minimizeBehavior: 'onScrollDown',
} as const;
/**
 * Native accessory composition (SDK 58):
 * <NativeTabs.BottomAccessory><Player /></NativeTabs.BottomAccessory>
 * In Player, map NativeTabs.BottomAccessory.usePlacement() to BottomAccessory.placement.
 * Keep playback state above BottomAccessory: the OS may render regular and inline placements independently.
 * On custom JS bars, place BottomAccessory above reserved tab-bar clearance instead.
 */
