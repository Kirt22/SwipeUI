// swipeui:header-large-title-preset@1.1.0
import { useCSSVariable } from 'uniwind';

/**
 * The native-stack options the preset sets. Expo Router's `Stack` and React
 * Navigation's native stack both accept them; nothing is imported from either.
 */
export type HeaderLargeTitleOptions = {
  headerLargeTitle: true;
  headerTintColor?: string;
  headerLargeTitleStyle: { color?: string };
  headerStyle: { backgroundColor?: string };
  headerShadowVisible: false;
  /** Set by `transparent` and `blur`: content scrolls under the header. */
  headerTransparent?: true;
  /** Set by `blur`. iOS only; ignored where the system draws its own scroll-edge material. */
  headerBlurEffect?: 'systemMaterial';
  /** Set when `backTitleVisible` is false. */
  headerBackButtonDisplayMode?: 'minimal';
};

export type LargeTitlePresetColors = {
  /** The title and button colour. */
  foreground?: string;
  /** The header background. */
  surface?: string;
};

export type LargeTitlePresetOptions = {
  /**
   * Removes the header background so content scrolls under it.
   * @default false
   */
  transparent?: boolean;
  /**
   * Blurs content under the header on iOS. It also makes the header transparent.
   * @default false
   */
  blur?: boolean;
  /**
   * Shows the previous screen's title beside the back arrow. Turn it off for an arrow alone.
   * @default true
   */
  backTitleVisible?: boolean;
};

/**
 * Builds large-title options from colours. The native stack owns the
 * collapse and the scroll-edge material.
 *
 * @example
 * <Stack.Screen options={createLargeTitlePreset({ foreground: '#111', surface: '#fff' })} />
 */
export function createLargeTitlePreset(
  colors: LargeTitlePresetColors = {},
  { transparent = false, blur = false, backTitleVisible = true }: LargeTitlePresetOptions = {},
): HeaderLargeTitleOptions {
  const seeThrough = transparent || blur;
  return {
    headerLargeTitle: true,
    headerTintColor: colors.foreground,
    headerLargeTitleStyle: { color: colors.foreground },
    headerStyle: { backgroundColor: seeThrough ? 'transparent' : colors.surface },
    headerShadowVisible: false,
    ...(seeThrough ? { headerTransparent: true as const } : {}),
    ...(blur ? { headerBlurEffect: 'systemMaterial' as const } : {}),
    ...(backTitleVisible ? {} : { headerBackButtonDisplayMode: 'minimal' as const }),
  };
}

/**
 * Large-title options in the active theme's colours. Scrollable content
 * needs `contentInsetAdjustmentBehavior="automatic"`.
 *
 * @example
 * const largeTitle = useLargeTitlePreset({ backTitleVisible: false });
 * <Stack screenOptions={largeTitle} />
 */
export function useLargeTitlePreset(
  options: LargeTitlePresetOptions = {},
): HeaderLargeTitleOptions {
  const foreground = useCSSVariable('--color-foreground');
  const surface = useCSSVariable('--color-surface');
  return createLargeTitlePreset(
    {
      foreground: typeof foreground === 'string' ? foreground : undefined,
      surface: typeof surface === 'string' ? surface : undefined,
    },
    options,
  );
}
