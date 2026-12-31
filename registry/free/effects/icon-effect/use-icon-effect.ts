// swipeui:icon-effect@1.0.0
/**
 * When a show is on the screen, and the clock that runs it. A resting icon has neither: `useIconShow`
 * says when to put the player in its place, and `useIconPlayer` runs one show, from rest to rest.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import type { FrameInfo, SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { advance, ask, hold, openShow, plays, poseOf, restsOn } from '@/components/swipeui/effects/icon-effect-machine';
import type { IconGoal, IconShow } from '@/components/swipeui/effects/icon-effect-machine';
import { frameOf } from '@/components/swipeui/effects/icon-effect-parts';
import type { IconArt, IconBeat, IconEffectDefinition, IconStage } from '@/components/swipeui/effects/icon-effect-types';

// ---- Which play it is ----------------------------------------------------------------------------

/** The number of each effect's next play, shared by every icon on it: a feed has more than one guest. */
const nextPlay = new Map<string, number>();

/** The number an effect's next play will have. */
export function nextSeed({ name }: IconEffectDefinition): number {
  return nextPlay.get(name) ?? 0;
}

/** Takes a number, so that the next play has another. */
function takeSeed({ name }: IconEffectDefinition, seed: number) {
  nextPlay.set(name, Math.max(nextPlay.get(name) ?? 0, seed + 1));
}

/** Starts every effect at its first play again, for tests. */
export function resetSeeds() {
  nextPlay.clear();
}

// ---- When there is a show ------------------------------------------------------------------------

/** What a resting icon remembers. */
export type IconShowing = {
  effect: IconEffectDefinition;
  /** Where the still icon stands, or stood before the show that runs. */
  was: IconGoal;
  goal: IconGoal;
  /** Whether the player is mounted, in place of the still icon. */
  live: boolean;
  /** Which show it is: each has a player of its own. */
  show: number;
  /** How often something was asked. An end that was reported before the last time is no end. */
  asks: number;
  /** The number of the last play, for its undo. */
  seed?: number;
};

type Asked = {
  on: boolean;
  status?: 'idle' | 'busy' | 'done' | 'error';
  /** Whether the art should wait for a tap that is coming. */
  ready: boolean;
  playOnMount: boolean;
};

const STATUS_GOALS = { busy: 'busy', done: 'done', error: 'fail' } as const;

function goalOf({ clips }: IconEffectDefinition, { on, status }: Asked): IconGoal {
  // An effect without work in it only turns on and off.
  if (clips.busy && status && status !== 'idle') return STATUS_GOALS[status];
  return on ? 'on' : 'off';
}

/** The next state, or the same one when nothing changed. */
function follow(
  last: IconShowing,
  effect: IconEffectDefinition,
  goal: IconGoal,
  ready: boolean,
): IconShowing {
  // By name: a parent may build the same effect anew in each render.
  const other = effect.name !== last.effect.name;
  const asked = goal !== last.goal;
  if (!other && !asked && (last.live || !ready)) return last;
  // Another effect starts from the icon that the one before it was heading for.
  const was = !other ? last.was : asked ? last.goal : goal;
  const running = !other && last.live;
  const live = running || ready || plays(effect.clips, was, goal) || (other && goal === 'busy');
  return {
    effect: running ? last.effect : effect,
    was: live ? was : goal,
    goal,
    live,
    show: live && !running ? last.show + 1 : last.show,
    asks: last.asks + (other || asked ? 1 : 0),
    seed: other ? undefined : last.seed,
  };
}

/**
 * Follows the props of an icon, and says whether a show stands in for the still icon. It is decided
 * during the render that changes `on`, so the new still icon is never drawn before the show.
 */
export function useIconShow(
  effect: IconEffectDefinition,
  asked: Asked,
): [IconShowing, Dispatch<SetStateAction<IconShowing>>] {
  const goal = goalOf(effect, asked);
  const [last, setLast] = useState<IconShowing>(() => {
    const was = asked.playOnMount ? 'off' : goal;
    const live = asked.ready || goal === 'busy' || plays(effect.clips, was, goal);
    return { effect, was, goal, live, show: 0, asks: 0 };
  });
  const now = follow(last, effect, goal, asked.ready);
  if (now !== last) setLast(now);
  return [now, setLast];
}

/** The still icon is back, or a fresh player for the next show if a finger is still down. */
function atRest(last: IconShowing, asks: number, seed: number, ready: boolean): IconShowing {
  if (last.asks !== asks || !last.live) return last;
  return { ...last, was: last.goal, live: ready, show: last.show + (ready ? 1 : 0), seed };
}

// ---- The clock -----------------------------------------------------------------------------------

/** Milliseconds the art waits for a tap once the finger has left: longer than a hold takes to settle. */
const LINGER = 400;
/** The longest and the first step of the clock, in ms: a frame that comes late never skips ahead. */
const STEP = { most: 50, first: 1000 / 60 };

export type IconPlayerOptions = {
  effect: IconEffectDefinition;
  /** What it plays in place of the effect: the cross-fade of Reduce Motion. */
  fade?: IconEffectDefinition;
  /** The art, with the number of this play. */
  art: IconArt;
  /** Milliseconds a clip of length 1 lasts. */
  cycle: number;
  /** What the resting icon knows. */
  showing: IconShowing;
  setShowing: Dispatch<SetStateAction<IconShowing>>;
  held: boolean;
  ready: boolean;
  quick: boolean;
  progress?: number | SharedValue<number>;
  onBeat: (beat: IconBeat) => void;
  onLand: () => void;
  onRest: (on: boolean) => void;
};

/** A show, and the last time something was asked of it. */
type Run = IconShow & { asks: number };

/** Tells the JS thread of the haptics that fell, and that the show has landed. */
function report(show: Run, onBeat: (beat: IconBeat) => void, onLand: () => void) {
  'worklet';
  for (const beat of show.beats) scheduleOnRN(onBeat, beat);
  show.beats.length = 0;
  if (show.landing) scheduleOnRN(onLand);
  show.landing = false;
}

/** Runs one show on the UI thread. Gives the frame its parts are first drawn with, and the live one. */
export function useIconPlayer(options: IconPlayerOptions) {
  const { effect, fade, art, cycle, showing, setShowing, held, ready, quick, progress } = options;
  const { asks } = showing;
  const { clips, steps, share } = fade ?? effect;
  const rules = useMemo(() => ({ clips, steps, cycle }), [clips, steps, cycle]);
  // A cross-fade knows two icons and nothing of the work between them.
  const plain = (goal: IconGoal) => (restsOn(effect.clips, goal) ? 'on' : 'off');
  const was = fade ? plain(showing.was) : showing.was;
  const goal = fade ? plain(showing.goal) : showing.goal;

  // It opens on the still icon as a pose, so that taking the icon's place changes nothing.
  const [opening] = useState(() => {
    const known = typeof progress === 'number' ? progress : 0;
    const stage: IconStage = { ...art, progress: known, power: 0, time: 0 };
    const waiting = showing.goal === showing.was;
    const run: Run = { ...openShow(clips, was, stage), asks: waiting ? asks : asks - 1 };
    // The UI thread has a copy of the run from here on; what this thread knows of it stays as it was.
    const first = frameOf(poseOf(run, rules), stage, share);
    return { run, first, asks: run.asks, idle: run.clip === null };
  });
  const { first } = opening;
  const run = useSharedValue(opening.run);
  const live = useSharedValue(first);

  const given = typeof progress === 'number' ? progress : undefined;
  const steady = useSharedValue(given);
  const work = typeof progress === 'object' ? progress : steady;
  useEffect(() => steady.set(given), [steady, given]);

  // The JS thread hears of a show at its beats, when it lands and when it ends, and of nothing in between.
  const latest = useRef<IconPlayerOptions | null>(null);
  useLayoutEffect(() => {
    latest.current = options;
  });
  useLayoutEffect(
    () => () => {
      latest.current = null;
    },
    [],
  );
  const onBeat = useCallback((beat: IconBeat) => latest.current?.onBeat(beat), []);
  const onLand = useCallback(() => {
    const now = latest.current;
    // Undone while the news was on its way: whoever listens has put its count back already.
    if (now?.showing.goal === 'on' || now?.showing.goal === 'done') now.onLand();
  }, []);
  const onEnd = useCallback((ended: number) => {
    const now = latest.current;
    // Something else was asked while the news of this end was on its way.
    if (now?.showing.asks !== ended) return;
    now.setShowing((last) => atRest(last, ended, now.art.seed, now.ready));
    if (now.showing.goal !== 'busy') now.onRest(restsOn(now.effect.clips, now.showing.goal));
  }, []);
  // Reduce Motion had nothing to fade: work began, or the icon ends as it was, like a message that is
  // sent. What the show would have told is told all the same, or its button would wait for ever.
  const onStill = useCallback(
    (asked: number) => {
      const now = latest.current;
      if (now?.showing.asks === asked) {
        const { effect: shown, showing: last } = now;
        if (plays(shown.clips, last.was, last.goal)) {
          now.onBeat('light');
          onLand();
        }
      }
      onEnd(asked);
    },
    [onLand, onEnd],
  );

  const clock = useFrameCallback(
    useCallback(
      ({ timeSincePreviousFrame }: FrameInfo) => {
        'worklet';
        const now = run.get();
        const before = now.clip;
        if (!before && !now.held) return;
        const ms = Math.min(STEP.most, timeSincePreviousFrame ?? STEP.first);
        advance(now, rules, ms, work.get());
        if (!before && !now.clip) return;
        live.set(frameOf(poseOf(now, rules), now.stage, share));
        report(now, onBeat, onLand);
        if (!now.clip && before !== 'settle') scheduleOnRN(onEnd, now.asks);
      },
      [run, live, rules, share, work, onBeat, onLand, onEnd],
    ),
    false,
  );

  // New colours in the middle of a show reach the parts that are moving, and a new number reaches the
  // show before it starts.
  const drawn = useRef(art);
  useEffect(() => {
    if (drawn.current === art) return;
    drawn.current = art;
    scheduleOnUI(() => {
      'worklet';
      const now = run.get();
      Object.assign(now.stage, art);
      live.set(frameOf(poseOf(now, rules), now.stage, share));
    });
  }, [art, run, live, rules, share]);

  const tell = useCallback(
    (next: IconGoal, down: boolean, landing: boolean, id: number) => {
      'worklet';
      const now = run.get();
      const asked = id !== now.asks;
      now.asks = id;
      now.quick = landing;
      ask(now, rules, next);
      hold(now, rules, down);
      report(now, onBeat, onLand);
      if (asked && !now.clip) scheduleOnRN(onStill, id);
    },
    [run, rules, onBeat, onLand, onStill],
  );
  // A finger that only rests on an effect that doesn't charge starts no clock.
  const charging = held && clips.hold !== undefined;
  useEffect(() => {
    scheduleOnUI(tell, goal, charging, quick, asks);
    if (goal !== was || goal === 'busy' || charging) clock.setActive(true);
  }, [tell, clock, was, goal, charging, quick, asks]);

  // A number is taken when its play starts. Until then another icon may have the same one.
  const { seed } = art;
  const taken = goal !== was ? goal !== 'off' : charging;
  useEffect(() => {
    if (taken) takeSeed(effect, seed);
  }, [effect, taken, seed]);

  // Got ready for a tap that never came. The still icon waits a moment, for a button that says that
  // the finger has left before it says that it was a press.
  const unused = !ready && opening.idle && asks === opening.asks;
  useEffect(() => {
    if (!unused) return;
    const timer = setTimeout(() => setShowing((last) => atRest(last, asks, seed, false)), LINGER);
    return () => clearTimeout(timer);
  }, [unused, setShowing, asks, seed]);

  return { first, live };
}
