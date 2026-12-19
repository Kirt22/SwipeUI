// swipeui:season@1.4.0
import { useEffect, useState } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Snowfall } from '@/components/swipeui/effects/snowfall';
import { useMotion } from '@/components/swipeui/lib/motion';
import { useTheme } from '@/components/swipeui/lib/theme';
import { useSeasonSnowfall } from '@/components/swipeui/lib/season';
import type { SeasonSettings } from '@/components/swipeui/lib/season';
import { SEASON_PALETTE, SEASON_SNOWFALL } from '@/components/swipeui/lib/season-palette';

export type SeasonOverlayProps = {
  /**
   * Runs the snow. Set false while something covers the app, such as a full-screen video; the
   * flakes rest where they are until it returns. Off screen and in the background the snow
   * pauses by itself.
   * @default true
   */
  active?: boolean;
  /** Test ID on the snow's root; the layer that fades it takes the same ID ending in `-fade`. */
  testID?: string;
};

/**
 * The season's falling snow over the whole app. Mount it once, directly under `SeasonProvider`
 * and after your navigator, so it lies over every screen: it fills its parent, takes no touches
 * and is hidden from screen readers.
 *
 * It follows the provider, or the screen in front when that screen's `SeasonScope` has `focused`:
 * nothing falls with `season="none"` or `snowfall={false}`, `snowfallDensity` sets how many flakes
 * fall, and `palette` and `motion` reach the snow. The snow fades in when it comes and fades out
 * before it goes, so moving between a snowy screen and a plain one never cuts it off. Inside a
 * `SeasonScope` it follows that scope instead. Under Reduce Motion it draws nothing.
 */
export function SeasonOverlay({ active = true, testID }: SeasonOverlayProps) {
  const settings = useSeasonSnowfall();
  const { resolvedScheme } = useTheme();
  const showing = settings.season !== 'none' && settings.snowfall;
  // What the snow is drawn with: the latest settings while it shows, the last ones while it fades
  // out, and nothing once it has gone.
  const [drawn, setDrawn] = useState<SeasonSettings | null>(showing ? settings : null);
  if (showing && drawn !== settings) setDrawn(settings);
  // The worklet below takes plain values only: the motion object's CSS easing can't be copied to
  // the UI thread.
  const { timing, exit } = useMotion('overlay', (drawn ?? settings).motion);
  const opacity = useSharedValue(0);
  useEffect(() => {
    if (showing) {
      opacity.set(withTiming(1, timing));
      return;
    }
    opacity.set(
      withTiming(0, exit, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(setDrawn, null);
      }),
    );
  }, [showing, opacity, timing, exit]);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  if (!drawn) return null;
  const { snowfallDensity, palette, motion } = drawn;
  const colors = palette
    ? { ...SEASON_PALETTE[resolvedScheme], ...palette }
    : SEASON_PALETTE[resolvedScheme];
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute inset-0"
      style={fade}
      testID={testID ? `${testID}-fade` : undefined}
    >
      <Snowfall
        intensity={snowfallDensity}
        active={active}
        motion={motion}
        palette={{ flake: colors.flake, rim: colors.flakeEdge, ...SEASON_SNOWFALL }}
        testID={testID}
      />
    </Animated.View>
  );
}
