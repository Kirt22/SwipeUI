// swipeui:island-core@1.0.0
import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { AccessibilityActionEvent, AccessibilityActionInfo } from 'react-native';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useTheme } from '@/components/swipeui/lib/theme';
import { islandBarWish } from '@/components/swipeui/lib/island-bar';
import { useIslandContext, useIslandState } from '@/components/swipeui/lib/island-context';
import type { IslandStatusBar } from '@/components/swipeui/lib/island-frame';
import { useIslandMotion } from '@/components/swipeui/lib/island-motion';
import { islandPalette } from '@/components/swipeui/lib/island-palette';
import type { IslandPalette, IslandPaletteOverride } from '@/components/swipeui/lib/island-palette';
import type { IslandRank } from '@/components/swipeui/lib/island-queue';
import { useIslandLook } from '@/components/swipeui/lib/island-scope';
import type { IslandSwipe } from '@/components/swipeui/lib/use-island-pull';

export type IslandShellProps = {
  /** Asks for the island while true. */
  active: boolean;
  /**
   * How much this matters. The island shows the highest rank, and among equals the latest; the others
   * wait and come back. `activity` goes on by itself (a player, a timer), `message` is news (saved,
   * uploading), `action` is what the person is doing now (confirming, recording).
   * @default 'activity'
   */
  rank?: IslandRank;
  /** Content before the island: on its left, and on its right in a right-to-left language. */
  leading?: ReactNode;
  /** Content after the island. */
  trailing?: ReactNode;
  /**
   * The room beside the closed island, each side, in points: up to 52. More than about 20 hides the
   * status bar, unless `statusBar` is `keep`.
   * @default as much as the status bar leaves free, or 0 without `leading` and `trailing`
   */
  side?: number;
  /**
   * What shows closed and open alike, such as a cover that goes from beside the island to its place in
   * the panel. Its origin is the middle of the island's top edge; move it with `useIsland().open`. It
   * takes no touches.
   */
  travel?: ReactNode;
  /**
   * The panel's content, under the island. It is laid out at the panel's full width, and starts below
   * the island by itself. Leave it there: iOS keeps touches on the island itself, so nothing drawn over
   * it can be pressed.
   */
  children?: ReactNode;
  /**
   * The open panel's height in points, the island's own 37 included.
   * @default the height of its content
   */
  panelHeight?: number;
  /** The open panel's width. It never gets nearer than 11 points to the screen's edges. @default 420 */
  panelWidth?: number;
  /** The open panel's corners. @default 44 */
  panelRadius?: number;
  /** Whether the panel is open. Pass it to hold the state yourself. */
  open?: boolean;
  /** Whether the panel starts open, each time the island is asked for. @default false */
  defaultOpen?: boolean;
  /** Called when the person opens or closes the panel. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Opens the panel with a press on the closed island. iOS keeps touches on the island itself. Tap
   * beside it or just below. @default true
   */
  openOnPress?: boolean;
  /**
   * Closes the panel with a press anywhere else, which then does nothing more. With `false` the page
   * under an open panel can still be used, and the panel stays open. @default true
   */
  closeOnOutsidePress?: boolean;
  /** Closes the panel with Android's back button. @default true */
  closeOnBackPress?: boolean;
  /** Closes the panel with a swipe up on it. @default true */
  swipeToClose?: boolean;
  /**
   * Fades the page out behind the open panel, so that none of its buttons looks out at a corner.
   * @default the provider's
   */
  fadeBehind?: boolean;
  /** Called with a press on the closed island, beside it or just below, before the panel opens. */
  onPress?: () => void;
  /**
   * What the island shows now, for something that gives way to the next by itself: a song, an order, one
   * try of an upload. A swipe, a press or an accessibility action that was meant for one is never
   * answered by the next, however late your app hears of it.
   */
  subject?: string;
  /**
   * Called with a swipe on the closed island, which leans after a finger that goes sideways. It starts
   * beside the island or just below, and may cross it. Offer the same in `accessibilityActions`.
   */
  onSwipe?: (direction: IslandSwipe) => void;
  /**
   * Called as a finger comes down on the closed island or the open panel, and as it leaves, whatever it
   * did in between: for something that must not go away under a finger. A panel tells it while
   * `swipeToClose` is on.
   */
  onTouchChange?: (touching: boolean) => void;
  /** Called when this gets the island, and when it loses it to something that matters more. */
  onOwnedChange?: (owned: boolean) => void;
  /** What this may do to the status bar. @default the provider's */
  statusBar?: IslandStatusBar;
  /** An `IslandLine` that runs round the island. */
  line?: ReactNode;
  /**
   * What a screen reader says for the closed island and what stands beside it. An empty text leaves it
   * out, for one that only hangs something from the island. @default 'Island'
   */
  accessibilityLabel?: string;
  /** Further things a screen reader can do on the closed island. */
  accessibilityActions?: readonly AccessibilityActionInfo[];
  /** Called with one of `accessibilityActions`. */
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  /** A light tap as the panel opens and closes by hand. @default true */
  haptics?: boolean;
  /** The feel of the island while it shows this. @default the provider's */
  motion?: MotionOverride;
  /** The island's colours while it shows this. */
  palette?: IslandPaletteOverride;
  testID?: string;
};

/** The colours for the scheme of the place it is called in. The same object while they are the same. */
function useColours(...overrides: (IslandPaletteOverride | undefined)[]): IslandPalette {
  const { resolvedScheme } = useTheme();
  const { body, rim, track, page } = islandPalette(resolvedScheme, ...overrides);
  return useMemo(() => ({ body, rim, track, page }), [body, rim, track, page]);
}

/**
 * Shows something on the island: content beside it, and a panel it opens into. Put it anywhere inside
 * `IslandProvider`. It draws nothing where it stands.
 *
 * Its content is drawn at the root of the app, on black, in the dark scheme. The theme and the feel of
 * the place it stands in come with it; a context of your own doesn't, so read it here and pass it on.
 *
 * @example
 * <IslandShell active={playing} leading={<Cover />} trailing={<Bars />} accessibilityLabel="Player">
 *   <Player />
 * </IslandShell>
 */
export function IslandShell({
  active,
  rank = 'activity',
  leading,
  trailing,
  side,
  travel,
  children,
  panelHeight,
  panelWidth,
  panelRadius,
  open: held,
  defaultOpen = false,
  onOpenChange,
  openOnPress = true,
  closeOnOutsidePress = true,
  closeOnBackPress = true,
  swipeToClose = true,
  fadeBehind,
  onPress,
  subject,
  onSwipe,
  onTouchChange,
  onOwnedChange,
  statusBar,
  line,
  accessibilityLabel = 'Island',
  accessibilityActions,
  onAccessibilityAction,
  haptics = true,
  motion: ownMotion,
  palette: ownPalette,
  testID,
}: IslandShellProps): null {
  const island = useIslandContext('IslandShell');
  const { store } = island;
  const id = useId();
  const feedback = useHaptics(haptics);
  const motion = useIslandMotion(ownMotion ?? island.motion);
  const look = useIslandLook(motion);
  const palette = useColours(ownPalette, island.palette);
  const wish = statusBar ?? island.statusBar;

  const [own, setOwn] = useState(defaultOpen);
  const [asked, setAsked] = useState(0);
  // The next time the island is asked for, the panel starts as it did the first time.
  if (!active && own !== defaultOpen) setOwn(defaultOpen);
  const hasPanel = children !== undefined && children !== null && children !== false;
  const open = (held ?? own) && hasPanel;
  const change = (next: boolean) => {
    if (next === open) return;
    setOwn(next);
    onOpenChange?.(next);
  };

  const opens = openOnPress && hasPanel;
  const press = () => {
    feedback.impact();
    onPress?.();
    if (!opens) return;
    store.askFocus(id);
    change(true);
  };
  const close = () => {
    feedback.selection();
    change(false);
  };
  const swiped = () => {
    setAsked((count) => count + 1);
    close();
  };

  useLayoutEffect(() => {
    if (!active) return;
    store.claim(
      id,
      rank,
      {
        side: side ?? (leading || trailing ? undefined : 0),
        open,
        panelWidth,
        panelHeight,
        panelRadius,
        statusBar: islandBarWish(wish, island.statusBarControl),
        wish,
        closeOnOutsidePress,
        closeOnBackPress,
        fadeBehind: fadeBehind ?? island.fadeBehind,
        look,
        motion,
        palette,
        asked,
      },
      {
        leading,
        trailing,
        travel,
        panel: hasPanel ? children : null,
        line,
        swipeToClose,
        subject,
        label: accessibilityLabel,
        actions: accessibilityActions,
        onAction: onAccessibilityAction,
        onPress: onPress || opens ? press : undefined,
        onSwipe,
        onTouch: onTouchChange,
        onClose: close,
        onSwipeClosed: swiped,
        testID,
      },
    );
  });
  useLayoutEffect(() => {
    if (!active) return;
    return () => store.release(id);
  }, [active, store, id]);

  const owned = useIslandState(store, (state) => state.owner === id);
  const tell = useEffectEvent((now: boolean) => onOwnedChange?.(now));
  useEffect(() => {
    if (!owned) return;
    tell(true);
    return () => tell(false);
  }, [owned]);
  return null;
}

export type IslandLayerProps = {
  /** Keeps the island's body out, so there is something to hang from. */
  active: boolean;
  /**
   * Keeps the children in place without bringing the body out: for something that must be ready before
   * it is needed. They are always there while `active`.
   * @default false
   */
  mounted?: boolean;
  /** Drawn behind the island's black and over the app, in window coordinates. */
  children: ReactNode;
  /**
   * How far down the window it reaches, in points, such as a card's lower edge: the page behind it fades
   * out to just below that. Left out, the page stays as it is, and it does so everywhere with
   * `fadeBehind={false}` on `IslandProvider`.
   */
  fadeTo?: number;
  /** The feel of the children, and of the island while it shows nothing else. @default the provider's */
  motion?: MotionOverride;
  /** The island's colours while it shows nothing else. */
  palette?: IslandPaletteOverride;
};

/**
 * Hangs something from the island: a drop, a card on its way in. Any number at once, whatever the
 * island itself shows. It draws nothing where it stands.
 *
 * The layer covers the window and is laid out from left to right in every language, so `left: 0` is
 * always the window's left edge. Give a box with words in it its own `direction`.
 */
export function IslandLayer({
  active,
  mounted = false,
  children,
  fadeTo,
  motion: ownMotion,
  palette: ownPalette,
}: IslandLayerProps): null {
  const island = useIslandContext('IslandLayer');
  const { store } = island;
  const id = useId();
  const motion = useIslandMotion(ownMotion ?? island.motion);
  const palette = useColours(ownPalette, island.palette);
  const look = useIslandLook(motion);
  const placed = active || mounted;
  useLayoutEffect(() => {
    if (!placed) return;
    store.hang(id, {
      active,
      fadeTo: island.fadeBehind ? fadeTo : undefined,
      node: children,
      look,
      motion,
      palette,
    });
  });
  useLayoutEffect(() => {
    if (!placed) return;
    return () => store.unhang(id);
  }, [placed, store, id]);
  return null;
}
