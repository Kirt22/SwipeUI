// swipeui:island-core@1.0.0
import type { IslandStatusBar } from '@/components/swipeui/lib/island-frame';

/**
 * iOS's status bar beside the island, as pure functions and numbers: whether this build of the app can
 * hide it, what becomes of a wish where it can't, and how long the bar takes on its way and the island
 * waits for it.
 */

/**
 * The bar's way out and back, in milliseconds. It fades where it stands, and iOS never says how much of it
 * is left, so the island goes by these. They count from the first frame after iOS was asked: what the
 * island shows is mounted before that frame, and that takes a slow phone its time.
 */
export const ISLAND_BAR = {
  /** Nothing of the clock is left by then, whatever hides the bar. Measured on iOS 26. */
  fades: 350,
  /** The black begins to take the bar's room, so softly that it isn't near the clock before `fades`, */
  waits: 255,
  /** and has all of it after this much more. */
  goes: 285,
  /** The way back. iOS only hears of it once the black is out of the bar's place. */
  comes: 300,
} as const;

/**
 * What has become of the bar: it is `there`, or on its way back; it `leaves`, because iOS was asked to hide
 * it; or it is `gone`, so the black may go into its place.
 */
export type IslandBarState = 'there' | 'leaves' | 'gone';

/**
 * How much of the bar's room is the island's at `t`, 0 to 1 of its time. It is soft at both ends, and the
 * same in an app with another feel: the bar has its own pace, too.
 */
export function islandBarPace(t: number): number {
  'worklet';
  const even = t * t * (3 - 2 * t);
  const soft = t * t * t * (t * (6 * t - 15) + 10);
  return (even + soft) / 2;
}

/**
 * A closed island that is to go past the clock and the signal bars doesn't stand still while they fade. It
 * widens slowly up to them, and goes on from that speed once they have gone.
 */
export const ISLAND_BREATH = {
  /** How long it would take up to them, in milliseconds: a little longer than they are there. */
  lasts: 400,
} as const;

/** How far it is on that way at `t`, 0 to 1 of its time: faster and faster. */
export function islandBreath(t: number): number {
  'worklet';
  return t * t;
}

/** Its speed where it is `at`, in points a second, on the way from `from` up to `to`. */
export function islandBreathSpeed(from: number, to: number, at: number): number {
  'worklet';
  const way = Math.max(to - from, 0) * Math.max(Math.min(at, to) - from, 0);
  return (2000 * Math.sqrt(way)) / ISLAND_BREATH.lasts;
}

/**
 * What can hide the status bar in this build of the app. `screen` is an empty screen of
 * react-native-screens, which iOS asks about the bar; `app` is React Native's `StatusBar`; and with
 * `none` the bar stays, whatever a component asks for.
 */
export type IslandStatusBarControl = 'screen' | 'app' | 'none';

/** What that is worked out from. */
export type IslandBarBuild = {
  /** Whether the app runs in Expo Go. */
  expoGo: boolean;
  /** Whether it is a development build with expo-dev-client, where iOS asks no screen about the bar. */
  launcher: boolean;
  /** Whether each screen of this build says for itself if the bar shows. */
  screens: boolean;
  /** What the app says itself. */
  asked?: IslandStatusBarControl;
};

/**
 * Whether the screens of this build have the bar and expo-dev-client's launcher keeps iOS from asking them.
 * Then neither an empty screen nor a page's own `statusBarHidden` hides it.
 */
export function islandBarCutOff({
  launcher,
  screens,
  asked,
}: Pick<IslandBarBuild, 'launcher' | 'screens' | 'asked'>): boolean {
  return launcher && (screens || asked === 'screen');
}

/**
 * Whether and how this build can hide the status bar. Expo Go can't, whatever the app says: its own
 * Info.plist keeps the bar out of every app's hands. Anywhere else the app's word counts, and without
 * one the bar stays, because an empty screen in a build that isn't made for it is an error. In a development
 * build with expo-dev-client an empty screen does nothing, so the bar stays there too; `app` works.
 */
export function islandBarControl({
  expoGo,
  launcher,
  screens,
  asked,
}: IslandBarBuild): IslandStatusBarControl {
  if (expoGo) return 'none';
  const control = asked ?? (screens ? 'screen' : 'none');
  return launcher && control === 'screen' ? 'none' : control;
}

/** What the island does to the status bar in this build. Where nothing can hide it, it stays. */
export function islandBarWish(
  asked: IslandStatusBar,
  control: IslandStatusBarControl,
): IslandStatusBar {
  return control === 'none' ? 'keep' : asked;
}

/** Why the bar stays: in Expo Go, for expo-dev-client's launcher, or for want of a line of config. */
export type IslandBarReason = 'expoGo' | 'launcher' | 'config';

/** What a developer is told, once, when the island would have hidden the bar and this build can't. */
export function islandBarHint(reason: IslandBarReason): string {
  if (reason === 'launcher')
    return "SwipeUI Island: a development build with expo-dev-client can't hide the status bar, so the island opens below it here. A release build of your app hides it.";
  if (reason === 'expoGo')
    return "SwipeUI Island: Expo Go can't hide the status bar, so the island opens below it here. A build of your app can hide it.";
  return [
    "SwipeUI Island: this build can't hide the status bar, so the island opens below it.",
    'To let the bar make way, add this to app.json and build the app again:',
    '"ios": { "infoPlist": { "UIViewControllerBasedStatusBarAppearance": true } }',
    'In an app without Expo\'s config, set that key to YES in Info.plist and pass statusBarControl="screen" to IslandProvider.',
    'If the bar is to stay, pass statusBar="keep".',
  ].join('\n');
}
