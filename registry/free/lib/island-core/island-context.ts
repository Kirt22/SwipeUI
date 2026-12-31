// swipeui:island-core@1.0.0
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { PixelRatio, Platform, useWindowDimensions } from 'react-native';
import type { DerivedValue, SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useTheme } from '@/components/swipeui/lib/theme';
import { islandBarWish } from '@/components/swipeui/lib/island-bar';
import type { IslandBarState, IslandStatusBarControl } from '@/components/swipeui/lib/island-bar';
import { phoneModel } from '@/components/swipeui/lib/island-expo';
import { ISLAND, islandFrame, islandPanel, islandPanelWidth, islandRoom } from '@/components/swipeui/lib/island-frame';
import type { IslandFrame, IslandStatusBar } from '@/components/swipeui/lib/island-frame';
import { gulpIsland, useIslandMotion } from '@/components/swipeui/lib/island-motion';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';
import { shakeIsland } from '@/components/swipeui/lib/island-move';
import type { IslandAim } from '@/components/swipeui/lib/island-move';
import { islandPalette } from '@/components/swipeui/lib/island-palette';
import type { IslandPalette, IslandPaletteOverride } from '@/components/swipeui/lib/island-palette';
import type { IslandShape } from '@/components/swipeui/lib/island-shape';
import type { IslandGoal, IslandState, IslandStore } from '@/components/swipeui/lib/island-store';

/** The body's shape as numbers in motion. One set for the whole app, so a hand-over has no seam. */
export type IslandValues = {
  /** 0 hidden, 1 at its resting size. */
  presence: SharedValue<number>;
  /** The room beside the island, each side, in points. */
  side: SharedValue<number>;
  /** The black round the shape that a line lies on, in points. */
  collar: SharedValue<number>;
  /** 0 closed, 1 the open panel. */
  open: SharedValue<number>;
  /** How far the open panel gives to a finger, in points: up is below 0. */
  pull: SharedValue<number>;
  panelWidth: SharedValue<number>;
  panelHeight: SharedValue<number>;
  panelRadius: SharedValue<number>;
  gulp: SharedValue<number>;
  /** How far a finger leans the closed island to one side, in points. */
  lean: SharedValue<number>;
  /** 0 to 1 while it shakes its head, and how. */
  shake: SharedValue<number>;
  shakeBy: SharedValue<{ points: number; times: number }>;
  /** The body's opacity. Only Reduce Motion changes it. */
  veil: SharedValue<number>;
  /** 1 while the status bar makes way for what the island shows, 0 while it stays. */
  yields: SharedValue<number>;
  /**
   * How much of the status bar's place is free, as far as the island can tell: 0 while anything of the bar
   * is there, and from then on up to 1.
   */
  gone: SharedValue<number>;
  barState: SharedValue<IslandBarState>;
  aim: SharedValue<IslandAim>;
  /** How much of its resting size it has: 0 hidden, 1 as large as the hardware or larger. */
  filled: DerivedValue<number>;
  /** The room beside the island its content has: what goes over the status bar's place waits for it. */
  beside: DerivedValue<number>;
  /** How far below the body's top the card begins, while it stands below the status bar. */
  edge: DerivedValue<number>;
  shape: DerivedValue<IslandShape>;
};

export type IslandContextValue = {
  frame: IslandFrame;
  store: IslandStore;
  values: IslandValues;
  /** What can hide the status bar in this build of the app. */
  statusBarControl: IslandStatusBarControl;
  /** The provider's own settings, which a component may override. */
  statusBar: IslandStatusBar;
  fadeBehind: boolean;
  motion: MotionOverride | undefined;
  palette: IslandPaletteOverride | undefined;
};

export const IslandContext = createContext<IslandContextValue | null>(null);

/** What a line round the island needs to know about the claim it belongs to. */
export type IslandSpanValue = {
  /** The largest shape the claim takes, without the black round a line. */
  width: number;
  height: number;
  /** Whether the status bar stays beside it, so a line has to be a thin one. */
  slim: boolean;
  /** The colour of the part of a line still to come. */
  track: string;
  /** Asks for black round the shape. `key` tells two lines apart; 0 points takes it back. */
  collar: (key: string, points: number) => void;
};

export const IslandSpan = createContext<IslandSpanValue | null>(null);

/** The room a claim's own panel leaves at its top, for what the claim shows. */
export const IslandInset = createContext<number | null>(null);

/** The island's context, or an error that says what is missing. */
export function useIslandContext(caller: string): IslandContextValue {
  const context = useContext(IslandContext);
  if (!context)
    throw new Error(`${caller} needs IslandProvider: put it once at the root of the app.`);
  return context;
}

/** One share of what is on the island. Draws again only when that share changes. */
export function useIslandState<T>(store: IslandStore, select: (state: IslandState) => T): T {
  return useSyncExternalStore(store.subscribe, () => select(store.read()));
}

/** The motion of what the island shows, or of what hangs from it. */
export function useWornMotion({ store, motion }: IslandContextValue): IslandMotion {
  const shared = useIslandMotion(motion);
  return useIslandState(store, (state) => state.worn?.motion) ?? shared;
}

/**
 * The top inset, held still while the status bar is hidden: hiding it must not move the island. The
 * largest one seen since the window last changed its size is the one with the bar showing.
 */
function useSteadyInset(insetTop: number, width: number, height: number): number {
  const [held, setHeld] = useState({ insetTop, width, height });
  const sameWindow = held.width === width && held.height === height;
  const steady =
    sameWindow && held.insetTop >= ISLAND.minInset ? Math.max(held.insetTop, insetTop) : insetTop;
  if (!sameWindow || steady !== held.insetTop) setHeld({ insetTop: steady, width, height });
  return steady;
}

/** Works out the island's place from the window, with the app's own numbers over it. */
export function useOwnIslandFrame(place?: Partial<IslandFrame>): IslandFrame {
  const window = useWindowDimensions();
  const insetTop = useSteadyInset(useSafeAreaInsets().top, window.width, window.height);
  const [model] = useState(phoneModel);
  const own = islandFrame({
    width: window.width,
    height: window.height,
    insetTop,
    os: Platform.OS,
    kind: place?.kind,
    model,
  });
  const kind = own.kind;
  const width = place?.width ?? own.width;
  const height = place?.height ?? own.height;
  const x = place?.x ?? (window.width - width) / 2;
  const y = place?.y ?? own.y;
  return useMemo(() => ({ kind, x, y, width, height }), [kind, x, y, width, height]);
}

/**
 * Where the island is on this phone, or the pill that stands in for it. Inside `IslandProvider` it is
 * the provider's own place for it; without one it is worked out from the window.
 */
export function useIslandFrame(): IslandFrame {
  const context = useContext(IslandContext);
  const own = useOwnIslandFrame();
  return context?.frame ?? own;
}

/**
 * The room a closed island gives its content, each side, for the `side` and the `statusBar` a component
 * asks it for. `slim` says that the status bar stays: an icon, or two figures, is all that fits then.
 * `collar` is the black round a line, which takes its part of a slim island's room.
 */
export function useIslandRoom(
  side: number,
  statusBar?: IslandStatusBar,
  collar = 0,
): { side: number; slim: boolean } {
  const island = useIslandContext('useIslandRoom');
  const { width: windowWidth } = useWindowDimensions();
  const { kind } = island.frame;
  const own = islandBarWish(statusBar ?? island.statusBar, island.statusBarControl);
  const room = islandRoom({ kind, windowWidth, statusBar: own, side, open: false, collar });
  return { side: room.side, slim: kind === 'island' && own === 'keep' };
}

/**
 * The room a claim gets beside the island, each side, and whether the status bar hides for it: for what
 * the claim does to the bar here, or for another `statusBar`.
 */
export function useClaimRoom(
  { frame }: IslandContextValue,
  goal: IslandGoal | undefined,
  collar: number,
  statusBar = goal?.statusBar,
): { side: number; hidden: boolean } {
  const { width: windowWidth } = useWindowDimensions();
  if (!goal || !statusBar) return { side: 0, hidden: false };
  const { side, open, panelWidth } = goal;
  const reach = (islandPanelWidth(windowWidth, frame.width, panelWidth) - frame.width) / 2;
  return islandRoom({ kind: frame.kind, windowWidth, statusBar, side, open, reach, collar });
}

/**
 * The width of the thin line round the island: two pixels on an iPhone, and whole pixels on any other
 * phone, so it is as wide on one side as on the other.
 */
export const ISLAND_RIM = PixelRatio.roundToNearestPixel(2 / 3);

const DENSITY = PixelRatio.get();
/**
 * The nearest whole pixel, in points. React Native rounds what it lays out, but never a `transform`,
 * and words that come to rest between two pixels are blurred.
 */
export function islandPixel(points: number): number {
  'worklet';
  return Math.round(points * DENSITY) / DENSITY;
}

/**
 * The colours the island has now: those of what it shows, or of what hangs from it. Draw anything that
 * runs into the black in these.
 */
export function useIslandPalette(): IslandPalette {
  const { store, palette } = useIslandContext('useIslandPalette');
  const { resolvedScheme } = useTheme();
  const worn = useIslandState(store, (state) => state.worn?.palette);
  return worn ?? islandPalette(resolvedScheme, palette);
}

export type IslandApi = {
  frame: IslandFrame;
  /**
   * The room an open panel's content leaves at the top, in points. The hardware covers that much of it,
   * and where the status bar stays the content begins in the card below the bar.
   */
  inset: number;
  /** The black shape now, for worklets: read it with `.get()` in the worklet's own body. */
  shape: DerivedValue<IslandShape>;
  /** How open the panel is: 0 closed, 1 open. A spring takes it a little past both. */
  open: DerivedValue<number>;
  /** The room beside the island now, each side, in points. */
  side: DerivedValue<number>;
  /** Makes the island swell, as when something goes in. 1 is a full swell. Runs on either thread. */
  gulp: (strength?: number) => void;
  /** Makes the island say no: `points` to each side, `times` there and back. Runs on either thread. */
  shake: (points?: number, times?: number) => void;
  /** Reduce Motion, or the `none` feel: nothing may travel. */
  reduced: boolean;
};

/**
 * What a component built on the island needs. `motion` is that component's own prop, so its feel
 * reaches the swell.
 *
 * `inset` is right by itself in what `IslandShell` shows. A component that needs it outside, to work out
 * its panel's height, passes the same `statusBar` and `panelWidth` here as it does to its shell.
 */
export function useIsland(
  motion?: MotionOverride,
  panel?: { statusBar?: IslandStatusBar; panelWidth?: number },
): IslandApi {
  const island = useIslandContext('useIsland');
  const { frame, values, motion: shared } = island;
  const resolved = useIslandMotion(motion ?? shared);
  const { shape, open, beside: side, gulp: swell } = values;
  const gulp = useCallback(
    (strength?: number) => {
      'worklet';
      gulpIsland(swell, strength ?? 1, resolved);
    },
    [swell, resolved],
  );
  const shake = useCallback(
    (points?: number, times?: number) => {
      'worklet';
      shakeIsland(values, points ?? 4, times ?? 2, resolved);
    },
    [values, resolved],
  );
  const { reduced } = resolved;
  const { width: windowWidth } = useWindowDimensions();
  const statusBar = islandBarWish(panel?.statusBar ?? island.statusBar, island.statusBarControl);
  const width = panel?.panelWidth;
  const own = islandPanel({ frame, windowWidth, statusBar, width, measured: 0 }).inset;
  const inset = useContext(IslandInset) ?? own;
  return useMemo(
    () => ({ frame, inset, shape, open, side, gulp, shake, reduced }),
    [frame, inset, shape, open, side, gulp, shake, reduced],
  );
}
