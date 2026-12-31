// swipeui:tab-bar-core@1.8.0
import {
  cloneElement,
  createContext,
  useContext,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ReactElement, ReactNode, Ref } from 'react';
import { Dimensions, I18nManager, View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { useMotion } from '@/components/swipeui/lib/motion';
import { useOpenHiddenTabBar, useScreenReaderRunning } from '@/components/swipeui/tab-bar/tab-bar-scroll';
import { isDisplayNone, restingIndex } from '@/components/swipeui/tab-bar/use-tab-bar';
import type { TabBarProps } from '@/components/swipeui/tab-bar/use-tab-bar';

/** The longest wait for a bar to say its marker has landed, in milliseconds. */
const LANDING_CAP = 1000;

/** The longest an effect holds for a screen that doesn't come, in milliseconds. */
const SCREEN_CAP = 700;

/** Where a transition starts, in points inside the area the effect fills. */
export type TabTransitionFrom = {
  /** Where the tab landed, from the left edge. */
  x: number;
  /** Where the tab landed, from the top edge. */
  y: number;
  /** The width of the area. */
  width: number;
  /** The height of the area. */
  height: number;
  /** The way the selection moved on screen, whatever the layout direction: 1 right, -1 left. */
  direction: -1 | 1;
};

/**
 * What an effect offers through its `ref`, for `TabTransition` to play it.
 *
 * An effect fills its parent and draws nothing at rest. Its layer takes no touches and is hidden
 * from screen readers. Each run has four steps: cover the whole area, call `apply` once nothing
 * shows through, wait for the promise it returns, then leave.
 *
 * @example
 * void Promise.resolve(apply()).then(leave);
 */
export type TabTransitionEffect = {
  /**
   * Gets ready to play, so mounting never costs a frame at the landing. Called when a tab is
   * picked, also while the last run is still leaving. `run` can follow in the same tick, or not at
   * all if the pick is called off.
   */
  prepare?: () => void;
  /**
   * Plays. Returns false when it can't, without calling `apply`, and the tab then opens at once.
   *
   * `apply` opens the tab that is picked by then, and its promise resolves once that screen is
   * drawn. So a pick that changes before the promise resolves needs nothing from the effect.
   *
   * `run` can be called again:
   * - before the cover is full, or while it holds: return true and carry on, with the `apply` it
   *   already has. `TabTransition` never does this, but other callers can;
   * - while it leaves: cover again from where it is, then call the new `apply`.
   */
  run: (apply: () => void | Promise<void>, from: TabTransitionFrom) => boolean;
};

/** Where a bar's marker landed, in points. Leave out what the bar doesn't know. */
export type TabLandingPlace = {
  /**
   * From the left edge of the screen, whatever the layout direction.
   * @default the middle of the tab's equal share of the width
   */
  x?: number;
  /**
   * Up from the bottom edge of the screen, safe area included.
   * @default 0
   */
  bottom?: number;
};

/**
 * Says that a bar's marker has reached a tab, by the tab's key or by its route's name. The name is
 * the steadier one: a router can give a tab a new key when it's opened for the first time.
 */
export type TabLand = (tabKey: string, place?: TabLandingPlace) => void;

/** What `tabTransitionFrom` works from. */
export type TabTransitionFromInput = {
  /** The picked tab's place among the tabs the bar shows, or -1 when the bar doesn't show it. */
  to: number;
  /** The place of the tab the bar was on. */
  from: number;
  /** How many tabs the bar shows. */
  count: number;
  /** The width of the area the effect fills. */
  width: number;
  /** The height of that area. */
  height: number;
  /** Whether the layout runs right to left. */
  rtl: boolean;
  /** What the bar said about its landing, if it did. */
  place?: TabLandingPlace;
};

/** Where an effect starts and which way the selection went, from what the bar and the screen know. */
export function tabTransitionFrom({
  to,
  from,
  count,
  width,
  height,
  rtl,
  place = {},
}: TabTransitionFromInput): TabTransitionFrom {
  const { x, bottom } = place;
  const share = to < 0 ? 0.5 : (to + 0.5) / count;
  return {
    x: x !== undefined && Number.isFinite(x) ? x : (rtl ? 1 - share : share) * width,
    y: bottom !== undefined && Number.isFinite(bottom) ? height - bottom : height,
    width,
    height,
    direction: to >= from !== rtl ? 1 : -1,
  };
}

type Landing = { report: () => () => void; land: TabLand };

const TabLandingContext = createContext<Landing>({ report: () => () => {}, land: () => {} });

/**
 * For a bar whose marker travels to the picked tab. Call the function it returns when the marker
 * gets there, and the `TabTransition` around the bar starts its effect at that moment. Outside one
 * it does nothing.
 *
 * Say so for every pick, also when the marker jumps or is already on the tab, as after a slide:
 * the effect waits for it, for about a second at most. The function never changes, so a worklet
 * can hold it.
 *
 * @example
 * const land = useTabLanding();
 * // In a worklet, on the frame the marker arrives. Give it the tab's name, not the whole item:
 * scheduleOnRN(land, tabName, { x: markerCentre, bottom: insets.bottom + BAR_HEIGHT });
 */
export function useTabLanding(): TabLand {
  const { report, land } = useContext(TabLandingContext);
  useLayoutEffect(() => report(), [report]);
  return land;
}

export type TabTransitionProps = TabBarProps & {
  /**
   * The effect to play: an element that takes a `ref` with a `TabTransitionEffect`. `null` opens
   * tabs at once, as if this wrapper weren't there. Another kind of element ends the one that is
   * playing, so don't choose it by the open tab.
   */
  effect: ReactElement | null;
  /**
   * When the effect starts: once the bar's marker lands on the tab, or at the press. A bar that
   * doesn't use `useTabLanding` always starts it at the press.
   * @default 'land'
   */
  startOn?: 'land' | 'press';
  /**
   * Draws the effect over the bar too. The bar still takes touches.
   * @default false
   */
  coverBar?: boolean;
  /** Renders the bar. Spread what it receives: `(bar) => <TabBarBasic {...bar} />`. */
  children: (bar: TabBarProps) => ReactNode;
  /** Test ID of the layer the effect draws in. The view that stops touches adds `-blocker`. */
  testID?: string;
};

/** The newest props, for presses, landings and timers to read. */
type Host = {
  navigator: TabBarProps;
  /** Opens tabs at once: Reduce Motion, a screen reader or no effect. */
  off: boolean;
  startOn: 'land' | 'press';
  /** How long to wait for a landing, in milliseconds. */
  patience: number;
};

/** A tab picked on the bar that the navigator hasn't opened yet. */
type Pick = {
  name: string;
  /** What else the bar gave `navigate`, such as the route's params. */
  rest: [params?: object];
  /** The tab that was open. The pick counts only for as long as it still is. */
  from: string | undefined;
  /** Whether the tabs were the screen in front. */
  inFront: boolean;
};

/**
 * - `idle`: no switch is on its way. The last effect may still be leaving.
 * - `waiting`: a tab is picked and the bar's marker is travelling to it.
 * - `covering`: the effect plays and hasn't called `apply` yet.
 * - `holding`: the navigator was asked for the tab, and its screen isn't drawn yet.
 */
type Phase = 'idle' | 'waiting' | 'covering' | 'holding';

// Routes go by name here, never by key: a tab gets a new key when it's opened for the first time.
function openTab({ state }: TabBarProps): string | undefined {
  return state.routes[state.index]?.name;
}

function findTab({ state }: TabBarProps, name: string) {
  return state.routes.find((route) => route.name === name);
}

/** Hands a tab to the navigator, by the function it gave the bar. */
function navigateTo(navigator: TabBarProps, name: string, rest: Pick['rest']) {
  if (navigator.navigation) {
    navigator.navigation.navigate(name, ...rest);
    return;
  }
  const route = findTab(navigator, name);
  if (route) navigator.navigateToTab(route.key);
}

/** Whether the tabs are the screen in front, with nothing opened over them. */
function isInFront({ state, descriptors }: TabBarProps): boolean {
  const open = descriptors[state.routes[state.index]?.key ?? ''] as
    { navigation?: { isFocused?: () => boolean } } | undefined;
  return open?.navigation?.isFocused?.() ?? true;
}

/**
 * The navigator's state and options with the picked tab as the open one. The bar still belongs to
 * the screen that shows, so a tab that hides the bar hides it once it's open, not at the pick.
 */
function withPick({ state, descriptors }: TabBarProps, name: string | null) {
  const index = name === null ? -1 : state.routes.findIndex((route) => route.name === name);
  const key = state.routes[index]?.key;
  const screen = key === undefined ? undefined : descriptors[key];
  if (key === undefined || !screen) return { state, descriptors };
  const { tabBarStyle } = descriptors[state.routes[state.index]?.key ?? '']?.options ?? {};
  return {
    state: { ...state, index },
    descriptors: {
      ...descriptors,
      [key]: { ...screen, options: { ...screen.options, tabBarStyle } },
    },
  };
}

/**
 * One host's switch, from the pick to the new screen. It lives outside React's state because
 * presses, landings, timers and commits all move it, in any order. React reads only two things
 * from it: the tab to show as picked, and whether touches are stopped.
 */
function createTransition() {
  let host: Host | null = null;
  let effect: TabTransitionEffect | null = null;
  let open: string | undefined;
  let phase: Phase = 'idle';
  let pick: Pick | null = null;
  let blocking = false;
  let area: { width: number; height: number } | undefined;
  /** How many bars say when they land. */
  let reporting = 0;
  let runs = 0;
  let release = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  const clear = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  };

  /** Back to rest. The bar shows the navigator's own tab, whether or not the picked one came. */
  const finish = () => {
    clear();
    phase = 'idle';
    pick = null;
    blocking = false;
    release();
    notify();
  };

  /** Two frames for the new screen to be drawn, then rest. */
  const settle = () => {
    clear();
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(finish);
    });
  };

  /**
   * Whether the picked tab can still be opened. Not once it's gone, nor once another screen was
   * opened over the tabs: opening a tab closes that screen, so coming late would undo a link.
   */
  const canOpen = () =>
    host !== null &&
    pick !== null &&
    findTab(host.navigator, pick.name) !== undefined &&
    (!pick.inFront || isInFront(host.navigator));

  /** Asks the navigator for the picked tab, if there still is one, and waits for its screen. */
  const swap = () => {
    clear();
    phase = 'holding';
    if (!canOpen()) pick = null;
    notify();
    if (!host || !pick) {
      settle();
      return;
    }
    timer = setTimeout(finish, SCREEN_CAP);
    navigateTo(host.navigator, pick.name, pick.rest);
  };

  /** Goes on without the effect: it can't play, it went away or it never called `apply`. */
  const giveUp = () => {
    blocking = false;
    notify();
    if (phase === 'covering') swap();
  };

  const startingPoint = ({ state, descriptors }: TabBarProps, place?: TabLandingPlace) => {
    const shown = state.routes.filter(
      (route) => !isDisplayNone(descriptors[route.key]?.options.tabBarItemStyle),
    );
    const { width, height } = area ?? Dimensions.get('window');
    return tabTransitionFrom({
      to: shown.findIndex((route) => route.name === pick?.name),
      from: restingIndex(state, shown),
      count: shown.length,
      width,
      height,
      rtl: I18nManager.isRTL,
      place,
    });
  };

  const start = (place?: TabLandingPlace) => {
    if (!host || !canOpen()) {
      finish();
      return;
    }
    if (host.off || !effect) {
      swap();
      return;
    }
    clear();
    phase = 'covering';
    blocking = true;
    notify();
    const run = ++runs;
    const drawn = new Promise<void>((resolve) => {
      release = resolve;
    });
    const apply = () => {
      if (run === runs && phase === 'covering') swap();
      return drawn;
    };
    // An effect that never calls `apply` can't keep the app covered.
    timer = setTimeout(giveUp, host.patience * 3);
    if (!effect.run(apply, startingPoint(host.navigator, place))) giveUp();
  };

  /** Starts at the landing, or now when the bar won't say when that is. */
  const wait = () => {
    if (!host || !pick) return;
    clear();
    const { navigator, startOn, patience } = host;
    const { options } = navigator.descriptors[findTab(navigator, pick.name)?.key ?? ''] ?? {};
    if (startOn === 'press' || reporting === 0 || isDisplayNone(options?.tabBarItemStyle)) {
      start();
      return;
    }
    phase = 'waiting';
    timer = setTimeout(start, patience);
  };

  const choose = (name: string, rest: Pick['rest']) => {
    if (!host) return;
    const { navigator, off } = host;
    if (!findTab(navigator, name) || (phase === 'idle' && (off || name === open))) {
      navigateTo(navigator, name, rest);
      return;
    }
    const before = pick;
    // The open tab is where we already are, so picking it leaves nothing to open.
    pick = name === open ? null : { name, rest, from: open, inFront: isInFront(navigator) };
    notify();
    if (pick?.name === before?.name) return;
    switch (phase) {
      case 'idle':
        effect?.prepare?.();
        wait();
        break;
      case 'waiting':
        // The effect hasn't started, so going back calls it off.
        if (pick) wait();
        else finish();
        break;
      case 'covering':
        // `apply` opens the tab that is picked by then, if there is one.
        break;
      case 'holding':
        // The cover is still up, so the navigator goes straight on to this one, or back.
        if (pick) swap();
        else navigateTo(navigator, name, rest);
        break;
    }
  };

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** The tab to show as picked, while the tab it was picked from is still open. */
    picked: (from: string | undefined) => (pick && pick.from === from ? pick.name : null),
    isBlocking: () => blocking,

    navigate: (name: string, ...rest: Pick['rest']) => choose(name, rest),
    navigateToTab: (key: string) => {
      const route = host?.navigator.state.routes.find((candidate) => candidate.key === key);
      if (route) choose(route.name, []);
      else host?.navigator.navigateToTab?.(key);
    },

    report: () => {
      reporting += 1;
      return () => {
        reporting -= 1;
      };
    },
    land: (tabKey: string, place?: TabLandingPlace) => {
      if (!host || !pick || phase !== 'waiting') return;
      if (tabKey === pick.name || tabKey === findTab(host.navigator, pick.name)?.key) start(place);
    },

    /** The effect's `ref`. */
    attach: (handle: TabTransitionEffect | null) => {
      effect = handle;
    },
    effect: () => effect,
    measure: ({ nativeEvent }: LayoutChangeEvent) => {
      area = { width: nativeEvent.layout.width, height: nativeEvent.layout.height };
    },

    /** Takes in the newest props, right after React has committed them with the screens. */
    sync: (next: Host) => {
      host = next;
      const now = openTab(next.navigator);
      if (now !== open) {
        // The navigator has moved: to the picked tab, or elsewhere from code or a link. Either
        // way the pick is over.
        open = now;
        pick = null;
        if (phase === 'waiting') finish();
        else if (phase === 'holding') settle();
      }
      if (phase === 'covering' && !effect) giveUp();
    },

    /** Unmounted, or hidden by React: whatever was on its way is dropped. */
    stop: () => {
      host = null;
      finish();
    },
  };
}

type Transition = ReturnType<typeof createTransition>;

/** Stops touches on the screens while an effect covers them. The bar sits above it. */
function Blocker({ transition, testID }: { transition: Transition; testID?: string }) {
  const blocking = useSyncExternalStore(transition.subscribe, transition.isBlocking);
  return (
    <View
      testID={testID && `${testID}-blocker`}
      collapsable={false}
      pointerEvents={blocking ? 'auto' : 'none'}
      onStartShouldSetResponder={() => true}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // The corner draws nothing. On Android it gives the view a background, and without one
      // gesture handlers on the screen underneath would still get the touch.
      className="absolute inset-0 rounded-full"
    />
  );
}

/**
 * Plays a full-screen effect between two tabs. Wrap any bar with it, in Expo Router or React
 * Navigation.
 *
 * The bar moves to the picked tab at once. When its marker lands the effect covers the screen, the
 * navigator switches underneath, and the effect leaves once the new screen is drawn. Changing your
 * mind on the way goes to the tab picked last. A change from code or a link shows at once, without
 * the effect, and so does every tab with Reduce Motion or a screen reader running.
 *
 * The navigator's `tabBarPosition` has to be `bottom` (its default) or `right`. At `top` or `left`
 * it draws the screens after the bar, so they would hide the effect.
 *
 * @example
 * <Tabs
 *   tabBar={(props) => (
 *     <TabTransition {...props} effect={<MyEffect />}>
 *       {(bar) => <TabBarBasic {...bar} />}
 *     </TabTransition>
 *   )}
 * />
 */
export function TabTransition({
  effect,
  startOn = 'land',
  coverBar = false,
  children,
  testID,
  ...navigator
}: TabTransitionProps) {
  const { reduced, spring } = useMotion('select', navigator.motion);
  const screenReader = useScreenReaderRunning();
  const [transition] = useState(createTransition);

  useLayoutEffect(() => transition.stop, [transition]);
  useLayoutEffect(() => {
    transition.sync({
      navigator,
      off: !effect || reduced || screenReader,
      startOn,
      // Follows a slower feel, and slow motion in development.
      patience: Math.max(LANDING_CAP, spring.duration * 3),
    });
  });

  // The pick counts only for the tab it was made from, so a change from elsewhere shows at once.
  const from = openTab(navigator);
  // The bar shows a pick before its screen opens, so the bar alone would miss that change.
  useOpenHiddenTabBar(from);
  const picked = useSyncExternalStore(transition.subscribe, () => transition.picked(from));
  const shown = withPick(navigator, picked);
  const bar: TabBarProps = navigator.navigation
    ? {
        ...navigator,
        ...shown,
        navigation: { ...navigator.navigation, navigate: transition.navigate },
      }
    : { ...navigator, ...shown, navigateToTab: transition.navigateToTab };

  const element = effect as ReactElement<{ ref?: Ref<TabTransitionEffect> }> | null;
  // The same element between picks, so moving the bar never renders the effect.
  const player = useMemo(
    () => element && cloneElement(element, { ref: transition.attach }),
    [element, transition],
  );
  // An effect that came with a ref of its own keeps it.
  useImperativeHandle(element?.props.ref, () => transition.effect() as TabTransitionEffect);
  const layer = player && (
    <View
      testID={testID}
      onLayout={transition.measure}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute inset-0"
    >
      {player}
    </View>
  );

  return (
    <>
      {player && <Blocker transition={transition} testID={testID} />}
      {coverBar ? null : layer}
      <TabLandingContext.Provider value={transition}>{children(bar)}</TabLandingContext.Provider>
      {coverBar ? layer : null}
    </>
  );
}
