// swipeui:island-core@1.0.0
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { LogBox, Platform, StatusBar, StyleSheet, useWindowDimensions } from 'react-native';
import {
  ReduceMotion,
  useAnimatedReaction,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Screen, ScreenContainer } from 'react-native-screens';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { useTheme } from '@/components/swipeui/lib/theme';
import { alertIsUp, watchAlerts } from '@/components/swipeui/lib/island-alert';
import { ISLAND_BAR, islandBarHint, islandBarPace } from '@/components/swipeui/lib/island-bar';
import type { IslandBarReason, IslandStatusBarControl } from '@/components/swipeui/lib/island-bar';
import { useClaimRoom, useIslandContext, useIslandState, useWornMotion } from '@/components/swipeui/lib/island-context';
import type { IslandValues } from '@/components/swipeui/lib/island-context';
import { islandClearSide, islandCovers } from '@/components/swipeui/lib/island-frame';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';
import { freeIsland, holdIsland } from '@/components/swipeui/lib/island-move';
import { ISLAND_BELOW } from '@/components/swipeui/lib/island-shape';
import { standIn } from '@/components/swipeui/lib/island-stand-in';

/**
 * The status bar fades away and back. iOS fades it where it stands, whichever of its two ways it is asked
 * for. An app that hides or shows it at once asks for neither.
 */
const BAR_FADES = { animated: true, showHideTransition: 'slide' } as const;
/** React Native's bar is asked to show for this long before it is the app's again, so it fades in. */
const BAR_ASKED = 34;
/** The longest the empty screen waits for iOS to say that it is there, in milliseconds. */
const SCREEN_COMES = 120;
/** The same for the one that rings: long enough for a busy phone to have drawn it. */
const BELL_COMES = 1000;
/**
 * For so long after the app has hidden the bar by a screen's option it counts as there. iOS fades that one
 * as slowly, and only begins once the page is mounted, which takes a busy one longer than the island.
 */
const PAGE_HIDES = 700;

type BarEntry = ReturnType<typeof StatusBar.pushStackEntry>;

/** What React Native keeps of each `StatusBar`, which its own types tell differently from version to version. */
type BarSay = { hidden?: { value?: boolean | null; animated?: boolean } | null };

/**
 * Whether the app itself hides the status bar, leaving out the island's own `entry`, and how: it is gone
 * `atOnce`, or it `fades`, as one may that `StatusBar.setHidden` hides, which keeps nothing of how. React
 * Native merges what every `StatusBar` asks for, the last one with a say in it first, and has no way to ask
 * for the answer, so this reads its list. Where there is none, the bar counts as there: to wait for one that
 * isn't costs nothing anyone sees, and not to wait for one that is puts black over the time.
 */
function appHidesBar(entry: unknown): 'atOnce' | 'fades' | undefined {
  const { _propsStack: entries, _defaultProps: rest } = StatusBar as unknown as {
    _propsStack?: readonly BarSay[];
    _defaultProps?: BarSay;
  };
  const last = entries?.filter((own) => own !== entry && own.hidden != null).at(-1);
  if ((last ?? rest)?.hidden?.value !== true) return undefined;
  return last?.hidden?.animated === false ? 'atOnce' : 'fades';
}

/** What the island asks for while the bar is to be away. */
const HIDES = { hidden: true, ...BAR_FADES } as const;

/** The island's own say in the status bar, in React Native's list. */
function createBar() {
  let entry: BarEntry | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let hides = false;
  // The last in the list with a say in it decides, so a page that opens with a bar of its own would bring the
  // clock back under the black. The island's goes behind each new one at once. React Native tells iOS only
  // once, at the end of the tick, so nothing changes on the phone.
  const pushed = standIn(StatusBar, 'pushStackEntry', (passOn) => (own) => {
    const theirs = passOn(own);
    if (entry && hides) {
      StatusBar.popStackEntry(entry);
      entry = passOn(HIDES);
    }
    return theirs;
  });
  const letGo = () => {
    hides = false;
    pushed.leave();
  };
  const forget = () => {
    letGo();
    clearTimeout(timer);
    if (entry) StatusBar.popStackEntry(entry);
    entry = undefined;
  };
  return {
    /** Whether the app has taken it away. Nobody tells when one began to fade, so that counts as there. */
    isGone: () => appHidesBar(entry) === 'atOnce',
    hide: () => {
      forget();
      // The last in the list also says how. Where the app has it gone at once, in this very moment perhaps,
      // the island doesn't wait, so the bar isn't to fade.
      entry = StatusBar.pushStackEntry(appHidesBar(entry) === 'atOnce' ? { hidden: true } : HIDES);
      hides = true;
      pushed.stand();
    },
    /** It is the app's again, and fades in where the app shows it. */
    giveBack: () => {
      if (!entry || appHidesBar(entry)) {
        forget();
        return;
      }
      letGo();
      entry = StatusBar.replaceStackEntry(entry, { hidden: false, ...BAR_FADES });
      timer = setTimeout(forget, BAR_ASKED);
    },
    forget,
  };
}

/**
 * What there is of the island's among the app's screens: nothing, so the app's own page answers for the bar;
 * the empty screen, which `comes` and then `asks` for the bar to go; or the bell, which `rings`.
 */
type BarTurn = 'page' | 'comes' | 'asks' | 'rings';

/**
 * Whose turn it is to answer for the bar. iOS asks the last screen of the app, and only when a screen comes
 * or changes what it says. So the empty one is there while the bar is to be `away`, and it asks for that
 * only once it has appeared: iOS fades the bar for a screen that changes what it says, and takes it away in
 * one frame for one that comes asking. A bar that is away `already` doesn't show that.
 *
 * The bar comes back as the page under it has it, in that page's colour. So the empty screen goes at once,
 * and because iOS asks nobody when one goes, the bell has it ask.
 */
function useBarScreen(away: boolean, already: boolean) {
  const [turn, setTurn] = useState<BarTurn>('page');
  const empty = turn === 'comes' || turn === 'asks';
  if (away && !empty) setTurn(already ? 'asks' : 'comes');
  // A page that hides the bar itself finds it away, and there is nothing to ask.
  if (!away && empty) setTurn(already && turn === 'asks' ? 'page' : 'rings');
  const [says] = useState(() => ({
    appeared: () => setTurn((now) => (now === 'comes' ? 'asks' : now)),
    rang: () => setTurn((now) => (now === 'rings' ? 'page' : now)),
  }));
  useEffect(() => {
    if (turn !== 'comes' && turn !== 'rings') return;
    const timer =
      turn === 'comes'
        ? setTimeout(says.appeared, SCREEN_COMES)
        : setTimeout(says.rang, BELL_COMES);
    return () => clearTimeout(timer);
  }, [turn, says]);
  return { turn, asks: away && turn === 'asks', ...says };
}

/** What no screen reader finds and no finger meets. */
const UNSEEN = {
  pointerEvents: 'none',
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/**
 * An empty screen at the end of the app's own. In a build whose screens say if the status bar shows, iOS
 * asks the last one, so this one is there only while the bar is to be away. It has no size, takes no
 * touches and shows nothing.
 */
function BarScreen({ hidden, onAppear }: { hidden: boolean; onAppear: () => void }) {
  const { resolvedScheme } = useTheme();
  return (
    <ScreenContainer enabled {...UNSEEN} style={styles.nothing}>
      <Screen
        enabled
        activityState={2}
        statusBarHidden={hidden}
        statusBarAnimation={BAR_FADES.showHideTransition}
        onAppear={onAppear}
        // Left to iOS the clock would take the phone's scheme on its way out, not the app's. Over a page with
        // a colour of its own it still changes as it begins to fade, and that is lost in the fade.
        statusBarStyle={resolvedScheme === 'dark' ? 'light' : 'dark'}
        style={styles.nothing}
      />
    </ScreenContainer>
  );
}

/**
 * The bell: iOS asks about the bar as it comes, and whoever is the last screen then answers. It stands in no
 * container itself, so that is never this one.
 *
 * It has to be new each time. A change to one that is there already may reach iOS before the empty screen
 * has gone, because React Native brings the changes of one go before what goes in it.
 */
function BarBell({ onAppear }: { onAppear: () => void }) {
  return (
    <Screen enabled {...UNSEEN} statusBarStyle="auto" onAppear={onAppear} style={styles.nothing} />
  );
}

const told = new Set<string>();
/** Tells a developer once why the bar stays. */
function hint(reason: IslandBarReason) {
  const words = islandBarHint(reason);
  if (!__DEV__ || told.has(words)) return;
  told.add(words);
  // Expo Go and a development build are nobody's mistake, so it is only said. The other one is a line of
  // config away.
  if (reason === 'config') console.warn(words);
  else console.info(words);
}

let asked = false;
/**
 * In a build whose screens have the bar, React Native says each time that its own `StatusBar` does
 * nothing there. The island asks both ways, because an app that passes `screen` itself may run in a build
 * from before its key was set.
 */
function askQuietly(control: IslandStatusBarControl) {
  if (!__DEV__ || asked || control !== 'screen') return;
  asked = true;
  LogBox.ignoreLogs(['RCTStatusBarManager is a no-op']);
}

/** The wait is in two parts, and this is the first. In one it would end a frame earlier every other time. */
const BAR_STANDS = 100;

/**
 * Follows the bar out and back, as far as the island can tell: iOS has just been asked to hide it, or to
 * show it. It runs with Reduce Motion, too.
 */
function followBar(values: IslandValues, motion: IslandMotion, away: boolean) {
  'worklet';
  const { gone, barState, aim } = values;
  const { waits, goes, comes } = ISLAND_BAR;
  const to = (value: number, duration: number) => {
    'worklet';
    return withTiming(value, {
      duration,
      easing: islandBarPace,
      reduceMotion: ReduceMotion.Never,
    });
  };
  barState.set(away ? 'leaves' : 'there');
  if (!away) {
    gone.set(to(0, comes));
    return;
  }
  if (aim.get().waits !== undefined && !motion.reduced) holdIsland(values);
  // On its way back the bar counts as there at once: what opens now keeps off it from its first frame. The
  // black was out of its place before it was given back, so nothing jumps.
  gone.set(0);
  // The time counts from the next frame that is drawn.
  const rises = withDelay(waits - BAR_STANDS, to(1, goes), ReduceMotion.Never);
  gone.set(withDelay(1, withSequence(to(0, BAR_STANDS), rises), ReduceMotion.Never));
}

/** An alert has brought the bar back from one frame to the next, and the black makes room as fast. */
function returnBar({ gone, barState }: IslandValues) {
  'worklet';
  barState.set('there');
  gone.set(0);
}

const nobody = () => () => undefined;

/**
 * Whether an alert has the status bar now. `watches` is for a build whose screens have the bar: in any
 * other an alert leaves it as it is.
 */
export function useAlertBar(watches: boolean, values: IslandValues): boolean {
  useLayoutEffect(() => {
    if (!watches) return;
    // What the island shows is laid out for it a moment later, and that would be too late for the black.
    return watchAlerts(() => {
      if (alertIsUp()) scheduleOnUI(returnBar, values);
    });
  }, [watches, values]);
  return useSyncExternalStore(watches ? watchAlerts : nobody, () => watches && alertIsUp());
}

/** Whether the app has hidden the bar by a screen's option a moment ago, so that iOS is still at it. */
function useJustHidden(free: boolean) {
  const just = useRef(false);
  const before = useRef(free);
  useLayoutEffect(() => {
    if (free === before.current) return;
    before.current = free;
    just.current = free;
    if (!free) return;
    const timer = setTimeout(() => {
      just.current = false;
    }, PAGE_HIDES);
    return () => clearTimeout(timer);
  }, [free]);
  return just;
}

/**
 * Whether the provider is on the screen. React's `<Activity>` hides one with all that is in it and keeps
 * what it drew last, so an empty screen that has the bar away would answer for the page that shows instead.
 */
function useOnScreen() {
  const [hidden, setHidden] = useState(false);
  const [says] = useState(() => ({ here: () => setHidden(false), gone: () => setHidden(true) }));
  useLayoutEffect(() => {
    says.here();
    return says.gone;
  }, [says]);
  return !hidden;
}

/** There is no bar to wait for. */
function skipBar(values: IslandValues, motion: IslandMotion) {
  'worklet';
  values.gone.set(1);
  freeIsland(values, motion);
}

/**
 * The status bar is the app's own except while the island is over it. It stands outside the island's
 * layer: only a screen in the app's own window is asked about the bar.
 */
export function IslandBar({
  control,
  free,
  alert,
  quiet,
  reason,
}: {
  /** What can hide the bar in this build, an alert or not. */
  control: IslandStatusBarControl;
  /** The app has hidden the bar itself, so there is nothing to do. */
  free: boolean;
  /** An alert has the bar. Asked to hide it all along, iOS would take it away in one frame afterwards. */
  alert: boolean;
  /** The app knows that this build can't hide it. */
  quiet: boolean;
  /** Why this build can't hide it, where it can't. */
  reason: IslandBarReason;
}) {
  const context = useIslandContext('IslandBar');
  const { frame, store, values } = context;
  const { width: windowWidth } = useWindowDimensions();
  const goal = useIslandState(store, ({ owner, entries }) =>
    owner === null ? undefined : entries.get(owner)?.goal,
  );
  const collar = useIslandState(store, ({ owner, entries }) =>
    owner === null ? 0 : (entries.get(owner)?.collar ?? 0),
  );
  const { hidden } = useClaimRoom(context, goal, collar);
  // And whether it would have, in a build that can hide it.
  const { hidden: wished } = useClaimRoom(context, goal, collar, goal?.wish);

  // Only the iPhone's own island is up where the bar is.
  const { kind, width: restWidth } = frame;
  const over = kind === 'island';
  const { shape, aim, gone, barState } = values;
  const motion = useWornMotion(context);
  useAnimatedReaction(
    () => gone.get() >= ISLAND_BELOW.passed,
    (past, before) => {
      // Asked away again on its way back it is there, although its place was the island's a moment ago.
      const rises = past && before === false;
      if (rises && barState.get() === 'leaves') freeIsland(values, motion);
    },
  );
  const clearSide = islandClearSide(windowWidth);
  const [covered, setCovered] = useState(false);
  useAnimatedReaction(
    // It counts as over it from when it is sent there. What it did a frame ago is all that React knows, and
    // the bar would come back for an island that has only just got to it.
    () => over && (aim.get().over === true || islandCovers(shape.get(), restWidth, clearSide)),
    (now, before) => {
      if (now !== before) scheduleOnRN(setCovered, now);
    },
  );

  // It comes back once the black has left its place, however the island got there.
  const [away, setAway] = useState(false);
  const onScreen = useOnScreen();
  const goes = onScreen && (hidden || (away && covered));
  if (goes !== away) setAway(goes);
  // Hidden by the app, it is away. When the app lets go of it while the island has its place, as a page does
  // that is left, the island takes it over as it is, and nothing waits or gives way.
  const [had, setHad] = useState(free);
  const already = free || (had && goes);
  if (already !== had) setHad(already);
  const [bar] = useState(createBar);
  const screen = useBarScreen(goes && control === 'screen', already);
  const asks = !alert && (control === 'screen' ? screen.asks : goes);
  // Where the app hides it from now on, nothing is to bring it back for a moment.
  const letGo = useEffectEvent(() => (free ? bar.forget() : bar.giveBack()));
  useLayoutEffect(() => {
    if (!asks || free) return;
    askQuietly(control);
    bar.hide();
    return () => letGo();
  }, [asks, bar, control, free]);
  useLayoutEffect(() => () => bar.forget(), [bar]);

  const just = useJustHidden(free);
  // React Native only knows of its own way to hide it. The app says so for the other.
  const isGone = useEffectEvent(() => (free ? !just.current : control === 'app' && bar.isGone()));
  // What the island wears may change while the bar is on its way, and that begins nothing anew. Nor does a
  // page that comes meanwhile and hides the bar as well.
  const skip = useEffectEvent(() => scheduleOnUI(skipBar, values, motion));
  const follow = useEffectEvent((hide: boolean) => scheduleOnUI(followBar, values, motion, hide));
  useLayoutEffect(() => {
    if (!asks) return;
    if (isGone()) skip();
    else follow(true);
    return () => follow(false);
  }, [asks]);
  // An alert is no reason to say it: this goes by the build alone.
  const missed = !quiet && control === 'none' && Platform.OS === 'ios' && wished;
  useEffect(() => {
    if (missed) hint(reason);
  }, [missed, reason]);
  if (screen.turn === 'page') return null;
  if (screen.turn === 'rings') return <BarBell onAppear={screen.rang} />;
  return <BarScreen hidden={asks} onAppear={screen.appeared} />;
}

const styles = StyleSheet.create({ nothing: { position: 'absolute', width: 0, height: 0 } });
