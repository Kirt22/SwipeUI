// swipeui:island-progress@1.0.0
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  useAnimatedReaction,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue, WithTimingConfig } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';
import { useIslandNews } from '@/components/swipeui/lib/use-island-news';
import {
  ISLAND_PROGRESS,
  PROGRESS_DAMPING,
  PROGRESS_TIMES,
  progressShare,
  wholeParts,
} from '@/components/swipeui/island/island-progress-geometry';

/** `idle` shows nothing, `busy` the line, `success` closes it, `error` stops it in red. */
export type IslandProgressStatus = 'idle' | 'busy' | 'success' | 'error';

/** How far the work is, 0 to 1. A shared value is read on the UI thread. */
export type IslandProgressValue = number | SharedValue<number>;

/** The fewest milliseconds between two numbers beside the island: faster, and nobody reads them. */
const PACE = 240;

/** What the drawing is made of. Every value is a share, so one spring moves everything together. */
export type ProgressValues = {
  /** How much of the line is drawn. */
  drawn: SharedValue<number>;
  /** Where it starts, in turns. Only an arc that travels leaves 0. */
  turn: SharedValue<number>;
  /** The arc may stand anywhere: it has to go to the top before a line can begin there. */
  astray: SharedValue<boolean>;
  /** How far the second colour has run over the closed line. */
  sweep: SharedValue<number>;
  /** 0 the icon, 1 the check. */
  done: SharedValue<number>;
  /** 0 the icon, 1 what stands for a failure. */
  failed: SharedValue<number>;
  /** The icon's nod, and the share it nodded at last. */
  lift: SharedValue<number>;
  nudged: SharedValue<number>;
  /** The line is on its way to its end, whatever still comes in. */
  closing: SharedValue<boolean>;
};

/** The times in milliseconds and the eases, as plain values a worklet can hold. */
type Moves = {
  glide: number;
  close: number;
  sweep: number;
  check: number;
  turn: number;
  nudge: number;
  settle: number;
  even: WithTimingConfig['easing'];
  soft: WithTimingConfig['easing'];
  fade: IslandMotion['fade'];
  body: IslandMotion['body'];
  reduced: boolean;
};

/** Brings an arc that travels back to where a line begins, the way it was going. */
function park({ turn, astray }: ProgressValues, { glide, soft }: Moves) {
  'worklet';
  if (!astray.get()) return;
  astray.set(false);
  turn.set(withTiming(Math.ceil(turn.get()), { duration: glide, easing: soft }));
}

function glideTo(values: ProgressValues, share: number, moves: Moves) {
  'worklet';
  const { drawn, lift, nudged, closing } = values;
  if (closing.get()) return;
  park(values, moves);
  if (moves.reduced) {
    drawn.set(share);
    return;
  }
  drawn.set(withSpring(share, { duration: moves.glide, dampingRatio: PROGRESS_DAMPING.line }));
  if (Math.abs(share - nudged.get()) < ISLAND_PROGRESS.nudgeEvery) return;
  if (Math.abs(lift.get()) > 0.02) return;
  nudged.set(share);
  lift.set(
    withSequence(
      withTiming(1, { duration: moves.nudge, easing: moves.soft }),
      withSpring(0, { duration: moves.settle, dampingRatio: PROGRESS_DAMPING.nod }),
    ),
  );
}

/** The same for a value as the app gives it. */
function follow(values: ProgressValues, value: IslandProgressValue, moves: Moves) {
  'worklet';
  const share = progressShare(typeof value === 'object' ? value.get() : value);
  if (share !== undefined) glideTo(values, share, moves);
}

/** Sends an arc round, for as long as nobody knows how far the work is. */
function travel({ drawn, turn, astray, closing }: ProgressValues, moves: Moves) {
  'worklet';
  if (closing.get()) return;
  const { arc } = ISLAND_PROGRESS;
  if (moves.reduced) {
    drawn.set(arc);
    return;
  }
  drawn.set(withSpring(arc, { duration: moves.glide, dampingRatio: PROGRESS_DAMPING.line }));
  astray.set(true);
  const now = turn.get() - Math.floor(turn.get());
  turn.set(now);
  turn.set(withRepeat(withTiming(now + 1, { duration: moves.turn, easing: moves.even }), -1));
}

/** Holds an arc still, wherever it is, and ends the icon's nod, while nobody sees them. */
function rest({ turn, astray, lift, closing }: ProgressValues) {
  'worklet';
  lift.set(0);
  // A line that has closed is not sent anywhere any more, so it begins at the top from here on.
  astray.set(!closing.get());
  turn.set(closing.get() ? Math.ceil(turn.get()) : turn.get());
}

function closeLine(values: ProgressValues, moves: Moves) {
  'worklet';
  park(values, moves);
  values.closing.set(true);
  values.drawn.set(
    moves.reduced ? 1 : withTiming(1, { duration: moves.close, easing: moves.soft }),
  );
}

/** The line is closed: the other colour runs over it, and the check draws itself. */
function land({ sweep, done }: ProgressValues, moves: Moves) {
  'worklet';
  if (moves.reduced) {
    done.set(withTiming(1, moves.fade));
    return;
  }
  sweep.set(withTiming(1, { duration: moves.sweep, easing: moves.soft }));
  done.set(withTiming(1, { duration: moves.check, easing: moves.even }));
}

function fail(
  values: ProgressValues,
  on: boolean,
  value: IslandProgressValue | undefined,
  moves: Moves,
) {
  'worklet';
  const { drawn, failed } = values;
  failed.set(
    moves.reduced ? withTiming(on ? 1 : 0, moves.fade) : withSpring(on ? 1 : 0, moves.body),
  );
  if (!on) return;
  // It stops at its share, also when nothing was drawn before. When nobody knew how far it was, the
  // whole line says that it stopped.
  const share = progressShare(typeof value === 'object' ? value.get() : value) ?? 1;
  park(values, moves);
  drawn.set(
    moves.reduced
      ? share
      : withSpring(share, { duration: moves.glide, dampingRatio: PROGRESS_DAMPING.line }),
  );
}

/** The number beside the island follows at its own pace, and always ends on the last one. */
export function usePaced<T>(next: T): T {
  const [shown, setShown] = useState({ value: next, at: 0 });
  useEffect(() => {
    if (Object.is(shown.value, next)) return;
    const wait = Math.max(shown.at + PACE - Date.now(), 0);
    const timer = setTimeout(() => setShown({ value: next, at: Date.now() }), wait);
    return () => clearTimeout(timer);
  }, [next, shown]);
  return shown.value;
}

export type IslandProgressRun = {
  status: IslandProgressStatus;
  value: IslandProgressValue | undefined;
  /** The parts a number counts in: 100, or the steps. */
  parts: number;
  /** Whether it is on the island now, and not behind something that matters more. */
  owned: boolean;
  /** How long it stays once it is done. 0 is until the status changes. */
  doneFor: number;
  motion: IslandMotion;
  /** The `number` role's duration, 0 with Reduce Motion. */
  pace: { duration: number; easing: WithTimingConfig['easing'] };
  /** Called once as the line closes, when it is on the island. */
  onLand: () => void;
  /** Called for each failure, when it is on the island. */
  onFail: () => void;
};

/** One piece of work, from its start until it has gone home. */
export function useProgressRun({
  status,
  value,
  parts,
  owned,
  doneFor,
  motion,
  pace,
  onLand,
  onFail,
}: IslandProgressRun) {
  const drawn = useSharedValue(0);
  const turn = useSharedValue(0);
  const astray = useSharedValue(false);
  const sweep = useSharedValue(0);
  const done = useSharedValue(0);
  const failed = useSharedValue(0);
  const lift = useSharedValue(0);
  const nudged = useSharedValue(0);
  const closing = useSharedValue(false);
  const values = useMemo<ProgressValues>(
    () => ({ drawn, turn, astray, sweep, done, failed, lift, nudged, closing }),
    [drawn, turn, astray, sweep, done, failed, lift, nudged, closing],
  );
  const { duration, easing: soft } = pace;
  const { fade, body, reduced } = motion;
  const moves = useMemo<Moves>(() => {
    const times = PROGRESS_TIMES;
    return {
      glide: duration * times.glide,
      close: duration * times.close,
      sweep: duration * times.sweep,
      check: duration * times.check,
      turn: duration * times.turn,
      nudge: duration * times.nudge,
      settle: duration * times.settle,
      even: fade.easing,
      soft,
      fade,
      body,
      reduced,
    };
  }, [duration, soft, fade, body, reduced]);

  // The share as the app gives it: a plain number, or one that is read on the UI thread.
  const shared = typeof value === 'object' ? value : undefined;
  const given = typeof value === 'object' ? undefined : progressShare(value);
  const [read, setRead] = useState<number>();
  const busy = status === 'busy';
  const follows = shared !== undefined && busy;
  useAnimatedReaction(
    () => (follows && shared ? (progressShare(shared.get()) ?? -1) : null),
    (now, before) => {
      if (now === null || now === before) return;
      if (now >= 0) glideTo(values, now, moves);
      const known = before === null || before < 0 ? -1 : wholeParts(before, parts);
      if (now < 0 || wholeParts(now, parts) !== known) scheduleOnRN(setRead, now);
    },
  );
  const share = shared ? (read === undefined || read < 0 ? undefined : read) : given;

  // A shared value is not unknown until it has been read.
  const unknown = busy && (shared ? read !== undefined && read < 0 : given === undefined);
  useEffect(() => {
    if (unknown && owned) scheduleOnUI(travel, values, moves);
    else if (unknown) scheduleOnUI(rest, values);
    else if (busy) scheduleOnUI(follow, values, shared ?? given ?? 0, moves);
  }, [busy, unknown, given, shared, owned, values, moves]);
  // A screen that hides stops everything where it is. Shown again, it goes on from there.
  useEffect(() => () => scheduleOnUI(rest, values), [values]);

  const error = status === 'error';
  useEffect(() => {
    scheduleOnUI(fail, values, error, value, moves);
    // Only the failure itself, and its end, are news here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  const [told, setTold] = useState(false);
  if (told !== (error && (told || owned))) setTold(!told);
  useIslandNews(told, onFail);

  const success = status === 'success';
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!success || closed) return;
    scheduleOnUI(closeLine, values, moves);
    const timer = setTimeout(() => setClosed(true), moves.close);
    return () => clearTimeout(timer);
  }, [success, closed, values, moves]);

  // It is seen landing: behind something else it waits, closed, for its turn.
  const [landed, setLanded] = useState(false);
  const [swept, setSwept] = useState(false);
  if (closed && owned && !landed) setLanded(true);
  useIslandNews(landed, onLand);
  useEffect(() => {
    if (!landed) return;
    scheduleOnUI(land, values, moves);
    const timer = setTimeout(() => setSwept(true), moves.sweep);
    return () => clearTimeout(timer);
    // Once for each piece of work: another feel half way changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed]);

  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!landed || !owned || !(doneFor > 0)) return;
    const timer = setTimeout(() => setAway(true), doneFor);
    return () => clearTimeout(timer);
  }, [landed, owned, doneFor]);

  // Put away by hand, it comes back only with something new to say.
  const [putAway, setPutAway] = useState<IslandProgressStatus>();
  if (putAway !== undefined && putAway !== status) setPutAway(undefined);
  const hide = useCallback(() => setPutAway(status), [status]);
  // Each status is another subject for a finger, the second failure too.
  const [tries, setTries] = useState({ status, count: 0 });
  if (tries.status !== status) setTries({ status, count: tries.count + 1 });
  return {
    values,
    /** How far it is, or `undefined` when nobody knows. */
    share,
    active: !away && putAway !== status,
    closed,
    swept,
    hide,
    /** What a finger on the island is after. */
    subject: String(tries.count),
  };
}
