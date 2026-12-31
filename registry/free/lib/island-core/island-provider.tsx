// swipeui:island-core@1.0.0
import { useMemo, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { touchedApp } from '@/components/swipeui/lib/island-alert';
import { islandBarControl, islandBarCutOff } from '@/components/swipeui/lib/island-bar';
import type { IslandBarState, IslandStatusBarControl } from '@/components/swipeui/lib/island-bar';
import { IslandContext, useOwnIslandFrame } from '@/components/swipeui/lib/island-context';
import type { IslandContextValue, IslandValues } from '@/components/swipeui/lib/island-context';
import { hasDevLauncher, inExpoGo, screensOwnBar } from '@/components/swipeui/lib/island-expo';
import { ISLAND, islandClearSide } from '@/components/swipeui/lib/island-frame';
import type { IslandFrame, IslandStatusBar } from '@/components/swipeui/lib/island-frame';
import { ISLAND_AT_REST } from '@/components/swipeui/lib/island-move';
import type { IslandAim } from '@/components/swipeui/lib/island-move';
import { IslandOverSheets } from '@/components/swipeui/lib/island-over-sheets';
import type { IslandPaletteOverride } from '@/components/swipeui/lib/island-palette';
import { islandFill, islandHeld, islandPast, islandShake, islandShape, mix } from '@/components/swipeui/lib/island-shape';
import { IslandStage } from '@/components/swipeui/lib/island-stage';
import { IslandBar, useAlertBar } from '@/components/swipeui/lib/island-status-bar';
import { createIslandStore } from '@/components/swipeui/lib/island-store';

export { useIsland, useIslandFrame, useIslandPalette, useIslandRoom } from '@/components/swipeui/lib/island-context';
export type { IslandApi } from '@/components/swipeui/lib/island-context';

export type IslandProviderProps = {
  /** The app: its navigator and everything in it. */
  children: ReactNode;
  /**
   * Keeps a black pill behind the iPhone's island at all times. Screen recordings and screenshots
   * don't show the real one. It does nothing on a phone without an island.
   * @default false
   */
  keepPill?: boolean;
  /**
   * What the island may do to the status bar, unless a component says otherwise. `auto` hides it while
   * the island would touch it, `keep` never does, `hide` does for as long as the island shows. Where
   * this build of your app can't hide it, the bar stays with all three.
   * @default 'auto'
   */
  statusBar?: IslandStatusBar;
  /**
   * What can hide iOS's status bar in this build of your app. Left out, it is read from your Expo
   * config. In an app without one, go by the key `UIViewControllerBasedStatusBarAppearance` in
   * Info.plist: `screen` where it is `YES`, and `app` where it is `NO`, which only works in an app built
   * with Xcode 26 or older. With `none` the bar stays. Expo Go can't hide it, whatever you pass.
   * Nor can a development build with expo-dev-client, except with `app`. A release build hides it.
   *
   * With `screen`, iOS asks an empty screen of the island's while the bar is away, and not your page. So a
   * page that you lock with the navigator's `orientation` can turn meanwhile in an app that allows it, and
   * its `autoHideHomeIndicator` doesn't count: give what shows over such a page `statusBar="keep"`.
   * @default 'screen' where your Expo config sets that key to `true`, otherwise 'none'
   */
  statusBarControl?: IslandStatusBarControl;
  /**
   * Whether your app hides the status bar itself now, by a screen's own `statusBarHidden`. The island
   * then leaves the bar alone and has its room. It can't read what a screen asks for: unsaid, the clock
   * shows for a moment each time the island opens. What React Native's `StatusBar` hides it sees by itself.
   * @default false
   */
  statusBarHidden?: boolean;
  /**
   * Your own place for the island, for a phone this library doesn't know yet. Give any part of it;
   * `{ kind: 'pill' }` alone uses the drawn pill on every phone.
   */
  frame?: Partial<IslandFrame>;
  /**
   * Keeps the island above iOS's own sheets and full-screen pages too. It lies under them otherwise. What
   * it doesn't cover can still be used, and a sheet doesn't fade out behind what opens over it. Over a
   * full-screen page the status bar is that page's own, and the island can't hide it there: give what it
   * shows over one `statusBar="keep"`. On Android it does nothing.
   * @default false
   */
  overSheets?: boolean;
  /**
   * Wraps the island's layer while it has something to show, in place of `overSheets`: for an overlay of
   * your own. Define it outside your component: a new one on each render mounts the layer again.
   */
  container?: ComponentType<{ children: ReactNode }>;
  /**
   * Fades the page out behind what opens from the island, so that none of its buttons looks out at a
   * corner: behind a panel, and behind a card that hangs from the island. The page is still there for a
   * finger. A page on another background than the theme's gives it as `page` in `palette`.
   * @default true
   */
  fadeBehind?: boolean;
  /** Colours for the island, for both schemes or for `light` and `dark` apart. */
  palette?: IslandPaletteOverride;
  /** The feel of everything the island does, unless a component has its own. */
  motion?: MotionOverride;
};

/** The hidden shape the island grows out of on an iPhone. */
const SEED = { width: ISLAND.seedWidth, height: ISLAND.seedHeight };
/** How far above the window's edge the pill waits, so none of it shows. */
const ABOVE = 12;
/** Not every version of React Native has this one in its types. It takes no touch from anything. */
const listens = { onTouchStartCapture: touchedApp };

/**
 * Lets the components inside it use the iPhone's island. Put it once at the root of the app, inside
 * `SafeAreaProvider` and your theme, and outside the navigator, so the island is above every screen.
 * It draws nothing until a component asks for it.
 *
 * @example
 * <SafeAreaProvider>
 *   <ThemeProvider>
 *     <IslandProvider>
 *       <App />
 *     </IslandProvider>
 *   </ThemeProvider>
 * </SafeAreaProvider>
 */
export function IslandProvider({
  children,
  keepPill = false,
  statusBar = 'auto',
  statusBarControl: asked,
  statusBarHidden = false,
  frame: place,
  overSheets = false,
  container = overSheets && Platform.OS === 'ios' ? IslandOverSheets : undefined,
  fadeBehind = true,
  palette,
  motion,
}: IslandProviderProps) {
  const frame = useOwnIslandFrame(place);
  const [store] = useState(createIslandStore);
  const kept = keepPill && frame.kind === 'island';
  const values = useIslandValues(frame, kept);
  const [build] = useState(() => ({
    expoGo: inExpoGo(),
    launcher: hasDevLauncher(),
    screens: screensOwnBar(),
  }));
  // Behind expo-dev-client's launcher iOS hears no screen, neither the island's nor one of the app's.
  const cutOff = islandBarCutOff({ ...build, asked });
  // A bar that the app has hidden is nobody's to hide, and its room is free wherever iOS does as it is told.
  const free = statusBarHidden && !build.expoGo && !cutOff;
  const control = free ? 'app' : islandBarControl({ ...build, asked });
  // An app that hides the bar by a screen's option is in a build whose screens have it, too.
  const alert = useAlertBar(Platform.OS === 'ios' && (free || control === 'screen'), values);
  const statusBarControl = alert ? 'none' : control;
  const context = useMemo<IslandContextValue>(
    () => ({ frame, store, values, statusBarControl, statusBar, fadeBehind, motion, palette }),
    [frame, store, values, statusBarControl, statusBar, fadeBehind, motion, palette],
  );
  return (
    <IslandContext.Provider value={context}>
      <View style={styles.app} {...listens}>
        {children}
        <IslandStage keepPill={kept} container={container} />
      </View>
      <IslandBar
        control={control}
        free={free}
        alert={alert}
        quiet={asked === 'none'}
        reason={build.expoGo ? 'expoGo' : cutOff ? 'launcher' : 'config'}
      />
    </IslandContext.Provider>
  );
}

/** The one set of numbers every shape of the island comes from. */
function useIslandValues(frame: IslandFrame, kept: boolean): IslandValues {
  const presence = useSharedValue(kept ? 1 : 0);
  const side = useSharedValue(0);
  const collar = useSharedValue(0);
  const open = useSharedValue(0);
  const pull = useSharedValue(0);
  const panelWidth = useSharedValue(0);
  const panelHeight = useSharedValue(0);
  const panelRadius = useSharedValue(0);
  const gulp = useSharedValue(0);
  const lean = useSharedValue(0);
  const shake = useSharedValue(0);
  const shakeBy = useSharedValue({ points: 0, times: 0 });
  const veil = useSharedValue(1);
  const yields = useSharedValue(0);
  const gone = useSharedValue(0);
  const barState = useSharedValue<IslandBarState>('there');
  const aim = useSharedValue<IslandAim>(ISLAND_AT_REST);

  const { kind, x, y, width, height } = frame;
  const clear = islandClearSide(useWindowDimensions().width);
  const filled = useDerivedValue(() =>
    islandFill(presence.get(), side.get(), open.get(), collar.get()),
  );
  const beside = useDerivedValue(() => {
    const cleared = Math.min(yields.get(), gone.get());
    const wanted = side.get();
    if (kind !== 'island') return wanted;
    return islandHeld(wanted, clear - collar.get(), islandPast(cleared));
  });
  const shape = useDerivedValue(() => {
    const { points, times } = shakeBy.get();
    const cleared = Math.min(yields.get(), gone.get());
    const island = kind === 'island';
    return islandShape({
      rest: {
        centre: x + width / 2,
        top: island ? y : mix(-(height + ABOVE), y, presence.get()),
        width,
        height,
      },
      aside: lean.get() + islandShake(shake.get(), points, times),
      bar: island ? { clear, cleared } : undefined,
      seed: island ? SEED : undefined,
      presence: island ? filled.get() : 1,
      side: side.get(),
      open: open.get(),
      panel: {
        width: panelWidth.get(),
        height: Math.max(panelHeight.get() + pull.get(), height),
        radius: panelRadius.get(),
      },
      gulp: gulp.get(),
      collar: collar.get(),
    });
  });
  const edge = useDerivedValue(() => shape.get().neck?.edge ?? 0);

  return useMemo(
    () => ({
      presence,
      side,
      collar,
      open,
      pull,
      panelWidth,
      panelHeight,
      panelRadius,
      gulp,
      lean,
      shake,
      shakeBy,
      veil,
      yields,
      gone,
      barState,
      aim,
      filled,
      beside,
      edge,
      shape,
    }),
    [
      presence,
      side,
      collar,
      open,
      pull,
      panelWidth,
      panelHeight,
      panelRadius,
      gulp,
      lean,
      shake,
      shakeBy,
      veil,
      yields,
      gone,
      barState,
      aim,
      filled,
      beside,
      edge,
      shape,
    ],
  );
}

const styles = StyleSheet.create({ app: { flex: 1 } });
