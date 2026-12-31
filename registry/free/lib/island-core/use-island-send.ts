// swipeui:island-core@1.0.0
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useWindowDimensions } from 'react-native';
import type { View } from 'react-native';
import {
  measure,
  useAnimatedRef,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { AnimatedRef, SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useIslandContext } from '@/components/swipeui/lib/island-context';
import type { IslandFrame } from '@/components/swipeui/lib/island-frame';
import { useIslandMotion } from '@/components/swipeui/lib/island-motion';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';
import { ISLAND_SEND, islandSendFrom, islandSendSeen, islandSendTime } from '@/components/swipeui/lib/island-send-path';
import type { IslandSendPlace, IslandSendSize, IslandSendWay } from '@/components/swipeui/lib/island-send-path';

/** Where it is, as the UI thread knows it. Only that thread changes it, so a busy app can't be wrong. */
export type IslandSendStage = 'here' | 'goes' | 'in' | 'returns';

/** Everything about one thing's way that moves, or that a frame has to know. */
export type IslandSendValues = {
  /** The share of its way: 0 in its place, 1 in the island. */
  go: SharedValue<number>;
  /** How much of it shows in its place while it fades there. */
  here: SharedValue<number>;
  /** Runs from 0 to 1 while it waits for its turn. */
  wait: SharedValue<number>;
  way: SharedValue<IslandSendWay>;
  stage: SharedValue<IslandSendStage>;
  /** The last time it was asked to go or to come back. */
  trip: SharedValue<number>;
};

/** What the UI thread tells JavaScript about a trip. */
export type IslandSendNews =
  /** It has left its place, so the island comes out to take it. */
  | 'left'
  /** The island has it. */
  | 'in'
  /** The same for one that nobody could see go. */
  | 'unseen'
  /** All of it is behind the black, or has faded: its copy has nothing left to do. */
  | 'gone'
  /** It is back in its place. */
  | 'home';

/** Passes the news on. A worklet. */
type Tell = (trip: number, news: IslandSendNews) => void;

/** One trip, as plain values that a worklet can hold. */
export type IslandSendPlan = {
  trip: number;
  delay: number;
  frame: IslandFrame;
  window: IslandSendSize;
  motion: IslandMotion;
  tell: Tell;
};

const NOWHERE: IslandSendPlace = { x: 0, y: 0, width: 0, height: 0 };

/** Where it stands on the screen in this frame, or nothing for one that isn't on it. */
function stands(ref: AnimatedRef<View>): IslandSendPlace | undefined {
  'worklet';
  const box = measure(ref);
  if (!box) return undefined;
  const { pageX, pageY, width, height } = box;
  return { x: pageX + width / 2, y: pageY + height / 2, width, height };
}

/** The island has it. Once for each trip, whoever sees it first. */
export function takeIslandSend(
  { stage, trip }: IslandSendValues,
  swell: () => void,
  tell: IslandSendPlan['tell'],
) {
  'worklet';
  if (stage.get() !== 'goes') return;
  stage.set('in');
  swell();
  tell(trip.get(), 'in');
}

/** Off it goes, from where it is now: its place, or somewhere on the way back to it. */
function setOff(ref: AnimatedRef<View>, values: IslandSendValues, plan: IslandSendPlan) {
  'worklet';
  const { go, here, way, stage } = values;
  const { trip, frame, window, motion, tell } = plan;
  const { body, fade, reduced } = motion;
  const share = go.get();
  const from = share > 0 ? islandSendFrom(way.get(), share) : stands(ref);
  if (!from || !islandSendSeen(from, window)) {
    go.set(1);
    stage.set('in');
    tell(trip, 'unseen');
    return;
  }
  if (reduced) {
    // Nothing travels: it fades where it stands.
    go.set(0);
    here.set(
      withTiming(0, fade, (finished) => {
        'worklet';
        if (!finished) return;
        go.set(1);
        stage.set('in');
        tell(trip, 'in');
        tell(trip, 'gone');
      }),
    );
    return;
  }
  way.set({ from, home: from, at: 0 });
  stage.set('goes');
  tell(trip, 'left');
  const lasts = body.duration * islandSendTime(from, frame, share);
  const { easing, reduceMotion } = fade;
  go.set(
    withTiming(1, { duration: lasts, easing, reduceMotion }, (finished) => {
      'worklet';
      if (finished) tell(trip, 'gone');
    }),
  );
}

/** Sends it to the island, after its delay. */
export function sendToIsland(
  ref: AnimatedRef<View>,
  values: IslandSendValues,
  plan: IslandSendPlan,
) {
  'worklet';
  const { wait, trip } = values;
  const { easing, reduceMotion } = plan.motion.fade;
  trip.set(plan.trip);
  wait.set(0);
  if (!(plan.delay > 0)) {
    setOff(ref, values, plan);
    return;
  }
  wait.set(
    withTiming(1, { duration: plan.delay, easing, reduceMotion }, (finished) => {
      'worklet';
      if (finished) setOff(ref, values, plan);
    }),
  );
}

/** Calls it back: one in the air flies home, and one that has got in fades in at its place. */
export function callFromIsland(
  ref: AnimatedRef<View>,
  values: IslandSendValues,
  plan: IslandSendPlan,
) {
  'worklet';
  const { go, here, wait, way, stage, trip } = values;
  const { tell, motion } = plan;
  trip.set(plan.trip);
  wait.set(0);
  const now = stage.get();
  if (now === 'returns') return;
  if (now === 'goes') {
    const share = go.get();
    const from = islandSendFrom(way.get(), share);
    way.set({ from, home: stands(ref) ?? from, at: share });
    stage.set('returns');
    const { duration, dampingRatio } = motion.body;
    const spring = { duration: duration * ISLAND_SEND.back, dampingRatio };
    go.set(share);
    go.set(
      withSpring(0, spring, (finished) => {
        'worklet';
        if (!finished) return;
        stage.set('here');
        tell(trip.get(), 'home');
      }),
    );
    return;
  }
  if (now === 'in') {
    here.set(0);
    go.set(0);
  }
  stage.set('here');
  here.set(withTiming(1, motion.fade));
  tell(plan.trip, 'home');
}

/** Puts it where it was going, at once: for a screen that goes away in the middle of it. */
export function restIslandSend(values: IslandSendValues, sent: boolean) {
  'worklet';
  const { go, here, wait, stage } = values;
  stage.set(sent ? 'in' : 'here');
  wait.set(0);
  here.set(1);
  go.set(sent ? 1 : 0);
}

export type IslandSendRun = {
  sent: boolean;
  delay: number;
  haptics: boolean;
  motion: MotionOverride | undefined;
  onSent: (() => void) | undefined;
};

/**
 * Something's way into the island and back. The way itself is the UI thread's alone, however busy the app
 * is. JavaScript mounts the copy, brings the island out, and passes on that it is in: once for each time
 * it was sent, also when nothing flew, or when the screen went away in the middle of it.
 */
export function useIslandSend({ sent, delay, haptics, motion: own, onSent }: IslandSendRun) {
  const { frame, motion: shared } = useIslandContext('IslandSend');
  const motion = useIslandMotion(own ?? shared);
  const { width, height } = useWindowDimensions();
  const feedback = useHaptics(haptics);

  const ref = useAnimatedRef<View>();
  // What is sent from the start is simply away.
  const go = useSharedValue(sent ? 1 : 0);
  const here = useSharedValue(1);
  const wait = useSharedValue(0);
  const way = useSharedValue<IslandSendWay>({ from: NOWHERE, home: NOWHERE, at: 0 });
  const stage = useSharedValue<IslandSendStage>(sent ? 'in' : 'here');
  const trip = useSharedValue(0);
  const values = useMemo<IslandSendValues>(
    () => ({ go, here, wait, way, stage, trip }),
    [go, here, wait, way, stage, trip],
  );

  /** `copied`: its copy is there. `out`: the island comes out to take it. */
  const [now, setNow] = useState({ trip: 0, sent, copied: false, out: false });
  if (now.sent !== sent)
    setNow({
      ...now,
      trip: now.trip + 1,
      sent,
      copied: now.copied || (sent && !motion.reduced),
    });

  /** The last trip that was begun, the last that was told of, and whether React has hidden the screen. */
  const past = useRef({ begun: 0, told: 0, hidden: false });
  const clear = () => setNow((before) => ({ ...before, copied: false, out: false }));
  const say = () => {
    if (!now.sent || past.current.told >= now.trip) return;
    past.current.told = now.trip;
    onSent?.();
  };
  const heard = useRef<Tell>(undefined);
  useLayoutEffect(() => {
    heard.current = (which, news) => {
      // It has been called back since, or sent again: this is no news any more.
      if (which !== now.trip) return;
      if (news === 'left') setNow((before) => ({ ...before, out: true }));
      if (news === 'in') feedback.impact('soft');
      if (news !== 'left' && news !== 'home') say();
      // One that has just come home may have been sent again already, and waits for its turn.
      if (news === 'gone' || news === 'unseen' || (news === 'home' && !now.sent)) clear();
    };
  });
  const hear = useCallback<Tell>((which, news) => heard.current?.(which, news), []);
  const tell = useCallback<Tell>(
    (which, news) => {
      'worklet';
      scheduleOnRN(hear, which, news);
    },
    [hear],
  );

  const begin = useEffectEvent(() => {
    const { begun, hidden } = past.current;
    past.current.hidden = false;
    if (begun === now.trip) return;
    past.current.begun = now.trip;
    if (hidden) {
      // It was sent, or called back, while the screen was away: nobody has to see it go.
      scheduleOnUI(restIslandSend, values, now.sent);
      clear();
      say();
      return;
    }
    const window = { width, height };
    const plan: IslandSendPlan = { trip: now.trip, delay, frame, window, motion, tell };
    if (!now.sent) {
      scheduleOnUI(callFromIsland, ref, values, plan);
      return;
    }
    // One frame later the copy's views are there to be moved.
    return requestAnimationFrame(() => scheduleOnUI(sendToIsland, ref, values, plan));
  });
  useEffect(() => {
    const soon = begin();
    return () => {
      if (soon !== undefined) cancelAnimationFrame(soon);
    };
  }, [now.trip]);

  const leave = useEffectEvent(() => {
    past.current.hidden = true;
    scheduleOnUI(restIslandSend, values, now.sent);
    clear();
    say();
  });
  useEffect(() => () => leave(), []);

  return { ref, values, tell, copied: now.copied, out: now.out };
}
