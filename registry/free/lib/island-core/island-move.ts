// swipeui:island-core@1.0.0
import { ReduceMotion, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import type { SharedValue, WithSpringConfig } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { islandBreath, islandBreathSpeed, ISLAND_BREATH } from '@/components/swipeui/lib/island-bar';
import type { IslandValues } from '@/components/swipeui/lib/island-context';
import { ISLAND } from '@/components/swipeui/lib/island-frame';
import { ISLAND_SPRINGS } from '@/components/swipeui/lib/island-motion';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';

/** Where each part of the body is heading. It is read and written on the UI thread, always whole. */
export type IslandAim = {
  /** 1 while the body is out, 0 while it is hidden. */
  presence: number;
  side: number;
  /** The black round the shape that a line lies on. */
  collar: number;
  /** 1 for the open panel, 0 for the closed shape. */
  open: number;
  /** The panel's size and corners. Only an open panel changes them. */
  width: number;
  height: number;
  radius: number;
  /** 1 where the status bar makes way for it, 0 where it stays. */
  yields: number;
  /** Whether it is over the status bar's place, so the bar has to be gone before it shows. */
  over?: boolean;
  /** The room beside the island while the status bar is there. Left out, there is no bar beside it. */
  clear?: number;
  /** Where the room beside the island was as it began to wait for the status bar, while it waits. */
  waits?: number;
  /** With Reduce Motion the body changes its shape only once it has faded out. Until then it is late. */
  late?: boolean;
};

export const ISLAND_AT_REST: IslandAim = {
  presence: 0,
  side: 0,
  collar: 0,
  open: 0,
  width: 0,
  height: 0,
  radius: 0,
  yields: 0,
};

/** The share of the fade that content taking over waits, so the two are never read at once. */
const TAKE_OVER = 0.5;
/** A wide or open body is nearly closed after this share of its spring. Then it may go. */
const ISLAND_CLOSING = 0.25;

/**
 * The closed island is to go past the clock and the signal bars, and they are there. It stays where it is,
 * and from the moment they begin to fade it widens up to them, slowly, and waits for `freeIsland`.
 */
export function holdIsland({ side, aim, barState }: IslandValues) {
  'worklet';
  const own = aim.get();
  const { clear = 0 } = own;
  const waits = Math.min(side.get(), clear);
  aim.set({ ...own, waits });
  side.set(waits);
  if (barState.get() !== 'leaves') return;
  side.set(withTiming(clear, { duration: ISLAND_BREATH.lasts, easing: islandBreath }));
}

/** The clock and the signal bars have gone, and what has waited for that goes on. */
export function freeIsland(
  { side, veil, aim, gone, barState }: IslandValues,
  motion: IslandMotion,
) {
  'worklet';
  barState.set('gone');
  const own = { ...aim.get() };
  const { waits, clear = 0 } = own;
  if (waits === undefined) return;
  delete own.waits;
  aim.set(own);
  if (motion.reduced) {
    gone.set(1);
    veil.set(withTiming(1, motion.fade));
    return;
  }
  // It keeps the speed it has. A spring takes one only from a value that stands still.
  const now = side.get();
  const velocity = islandBreathSpeed(waits, clear, now);
  side.set(now);
  side.set(withSpring(own.side, { ...motion.body, velocity }));
}

/**
 * Sends the body to a new shape, from wherever it is. It runs on the UI thread, where every value is
 * what the screen shows. `home` is called once the body is back where it came from.
 */
export function moveIsland(
  values: IslandValues,
  next: IslandAim,
  motion: IslandMotion,
  home: () => void,
) {
  'worklet';
  const { presence, side, collar, open, pull, gulp, veil, yields } = values;
  const { panelWidth, panelHeight, panelRadius } = values;
  const { body, shut, fade, reduced } = motion;
  // The bar may still be on its way back, and it is asked away again only a moment later. What moves now
  // keeps off it from its first frame. The black is out of its place by then, so nothing jumps.
  if (values.barState.get() === 'there') values.gone.set(0);
  const before = values.aim.get();
  // A closed island keeps the last panel's size, so it closes from the size it had.
  const to =
    next.open > 0
      ? next
      : { ...next, width: before.width, height: before.height, radius: before.radius };
  values.aim.set(to);

  if (reduced) {
    const arrive = () => {
      'worklet';
      values.aim.set(to);
      presence.set(to.presence);
      side.set(to.side);
      collar.set(to.collar);
      open.set(to.open);
      panelWidth.set(to.width);
      panelHeight.set(to.height);
      panelRadius.set(to.radius);
      yields.set(to.yields);
      pull.set(0);
      gulp.set(0);
    };
    // Nothing travels, so it doesn't follow the bar out: it fades in, whole, once the bar has gone.
    const appear = () => {
      'worklet';
      arrive();
      if (!to.over) {
        veil.set(withTiming(1, fade));
        return;
      }
      values.aim.set({ ...to, waits: to.side });
      if (values.barState.get() === 'gone') freeIsland(values, motion);
    };
    values.aim.set({ ...to, late: true });
    if (to.presence === 0) {
      veil.set(
        withTiming(0, fade, (finished) => {
          'worklet';
          if (!finished) return;
          arrive();
          scheduleOnRN(home);
        }),
      );
      return;
    }
    if (presence.get() === 0) {
      veil.set(0);
      appear();
      return;
    }
    const same =
      before.presence === to.presence &&
      before.side === to.side &&
      before.collar === to.collar &&
      before.open === to.open &&
      before.width === to.width &&
      before.height === to.height &&
      before.radius === to.radius &&
      before.yields === to.yields;
    if (same) {
      values.aim.set({ ...before, over: to.over });
      return;
    }
    veil.set(
      withTiming(0, fade, (finished) => {
        'worklet';
        if (finished) appear();
      }),
    );
    return;
  }

  // Content without motion may have been cut short in its fade, and then the body isn't where it was sent.
  const late = before.late === true;
  const go = (
    value: SharedValue<number>,
    from: number,
    target: number,
    spring: WithSpringConfig,
  ) => {
    'worklet';
    if (from !== target || (late && value.get() !== target)) value.set(withSpring(target, spring));
  };
  if (veil.get() !== 1) veil.set(withTiming(1, fade));
  if (to.open > 0 && (late || before.open === 0) && open.get() < 0.01) {
    // Nothing of the panel shows yet, so it may take its size at once.
    panelWidth.set(to.width);
    panelHeight.set(to.height);
    panelRadius.set(to.radius);
  } else {
    go(panelWidth, before.width, to.width, body);
    go(panelHeight, before.height, to.height, body);
    go(panelRadius, before.radius, to.radius, body);
  }
  // Before anything shows there is no way to go from the one form to the other.
  if (presence.get() === 0 && side.get() === 0 && open.get() === 0) yields.set(to.yields);
  else go(yields, before.yields, to.yields, to.yields > 0 ? body : shut);
  const { clear = Infinity } = to;
  const { waits } = before;
  const there = values.barState.get() !== 'gone';
  if (to.side > clear && there && (to.open === 0 || waits !== undefined)) {
    // The clock and the signal bars are still there. A panel goes round them, and a closed island waits.
    if (waits !== undefined && before.clear === clear && side.get() <= clear)
      values.aim.set({ ...to, waits });
    else holdIsland(values);
  } else if (waits !== undefined) {
    side.set(withSpring(to.side, body));
  } else {
    // On its way out past the clock and the signal bars, it is turned round before it has got to them. They
    // come back at once, so it goes out no further.
    const least = clear + ISLAND.clearHair;
    if (before.side > least && to.side <= clear && side.get() <= least) side.set(side.get());
    go(side, before.side, to.side, body);
  }
  go(collar, before.collar, to.collar, body);
  go(open, before.open, to.open, to.open > 0 ? body : shut);
  if (to.presence > 0) {
    go(presence, before.presence, to.presence, body);
    return;
  }
  // It leaves once its last swell has died away and it is nearly closed: before that, the black would
  // draw in under what still shows of it.
  const wide = before.open > 0 || before.side > 0 || before.collar > 0;
  const wait = Math.max(
    gulp.get() === 0 ? 0 : motion.gulpRest,
    wide ? body.duration * ISLAND_CLOSING : 0,
  );
  presence.set(
    withDelay(
      wait,
      withSpring(0, body, (finished) => {
        'worklet';
        if (finished) scheduleOnRN(home);
      }),
    ),
  );
}

/** Puts the body back at once, for a layer that goes away with something still on it. */
export function restIsland(values: IslandValues) {
  'worklet';
  const { presence, side, collar, open, pull, gulp, lean, shake, yields, veil, aim } = values;
  for (const value of [presence, side, collar, open, pull, gulp, lean, shake, yields]) value.set(0);
  veil.set(1);
  aim.set(ISLAND_AT_REST);
}

/**
 * Shows a claim's content, or hides it. Content that takes over from another waits until that one has
 * half gone; with Reduce Motion, until the body has faded out and changed its shape.
 */
export function showIsland(
  seen: SharedValue<number>,
  shown: boolean,
  values: IslandValues,
  motion: IslandMotion,
  gone?: () => void,
) {
  'worklet';
  const { fade, reduced } = motion;
  if (!shown) {
    seen.set(
      withTiming(0, fade, (finished) => {
        'worklet';
        if (finished && gone) scheduleOnRN(gone);
      }),
    );
    return;
  }
  const taking = values.aim.get().presence === 1;
  const wait = taking ? fade.duration * (reduced ? 1 : TAKE_OVER) : 0;
  seen.set(withDelay(wait, withTiming(1, fade), ReduceMotion.Never));
}

/** Makes the island say no: from side to side, `times` there and back. Runs on either thread. */
export function shakeIsland(
  { shake, shakeBy }: IslandValues,
  points: number,
  times: number,
  motion: IslandMotion,
) {
  'worklet';
  if (motion.reduced) return;
  const { shake: once, shakeMore } = ISLAND_SPRINGS;
  const duration = motion.body.duration * (once + shakeMore * times);
  // The fade's pace is an even one, and the swing dies away by itself.
  const { easing } = motion.fade;
  shakeBy.set({ points, times });
  shake.set(0);
  shake.set(withTiming(1, { duration, easing }));
}
