// swipeui:icon-effect@1.0.0
/**
 * The rules a show keeps, without a clock or a view: what a tap halfway does, how one clip runs into
 * the next, and when a haptic falls. Every function here is a worklet over one `IconShow`, which it
 * changes in place.
 *
 * It runs in a browser too: this file, the maths, the paths, the palette and the shapes import nothing
 * from React, React Native or Reanimated.
 */
import { clamp, ease, lerp, seg } from '@/components/swipeui/effects/icon-effect-math';
import type { IconBeat, IconClipName, IconClips, IconPose, IconStage } from '@/components/swipeui/effects/icon-effect-types';

/** What the icon is asked to be. The last three are where the work behind it stands. */
export type IconGoal = 'off' | 'on' | 'busy' | 'done' | 'fail';

/** What the rules need to know of an effect. */
export type IconRules = {
  clips: IconClips;
  /** Pose keys that switch instead of blending. */
  steps: readonly string[];
  /** Milliseconds a clip of length 1 lasts. */
  cycle: number;
};

/** One icon's show. */
export type IconShow = {
  /** What was asked of it last. */
  goal: IconGoal;
  /** The clip that runs; `settle` is a hold that was let go of without a like. Null at rest. */
  clip: IconClipName | 'settle' | null;
  /** How far the clip is, 0 to 1. */
  t: number;
  /** Forward, or back the way it came. */
  way: 1 | -1;
  /** At rest: the icon it rests on. */
  on: boolean;
  /** The pose a clip was cut into, and the stretch of the clip it is left behind in. */
  from: IconPose | null;
  fromT: number;
  share: number;
  /** The next haptic of the clip. */
  beat: number;
  /** Haptics that fell, for the clock to play. */
  beats: IconBeat[];
  /** Whether the icon has landed since it was last turned on, and whether nobody was told yet. */
  landed: boolean;
  landing: boolean;
  /** Whether it is held down, and for how long it has been, or has been let go, in ms. */
  held: boolean;
  wait: number;
  /** How long the work has run, in ms. Below 0: it was running before the icon appeared. */
  work: number;
  /** Plays only the landing. */
  quick: boolean;
  stage: IconStage;
};

/** A clip that is cut into blends over its first 18%, or 170 ms if longer, but never past half. */
const BLEND = { share: 0.18, ms: 170, most: 0.5 };
/** How much faster a clip runs back. */
const BACK = 2;
/**
 * Milliseconds: a hold starts after `after` and is full after `full`. Let go of, it stands still for
 * `grace`, because a button hears that the finger left before it hears that it was a press; then it
 * goes back to the still icon over `settle`.
 */
const HOLD = { after: 150, full: 1200, grace: 80, settle: 240 };
/** Milliseconds behind the real progress: a number that arrives in steps still moves smoothly. */
const FOLLOW = 90;

/** Whether an icon that has reached this goal shows its "on" drawing. */
export function restsOn({ on, busy, done, fail }: IconClips, goal: IconGoal): boolean {
  'worklet';
  if (goal === 'off' || goal === 'busy') return false;
  if (goal === 'fail') return fail?.rest === 'on';
  return (busy && done ? done : on).rest !== 'off';
}

/** Whether going from one goal to another is a show, for an icon at rest. */
export function plays(clips: IconClips, was: IconGoal, goal: IconGoal): boolean {
  'worklet';
  if (was === goal) return false;
  if (goal === 'off') return restsOn(clips, was);
  // `on` and `done` are the same place: a parent that turns `on` after the work changes nothing.
  if (goal === 'on') return was !== 'done';
  if (goal === 'done') return was !== 'on';
  return true;
}

/** An icon at rest, or in the middle of work that was already running when it appeared. */
export function openShow(clips: IconClips, goal: IconGoal, stage: IconStage): IconShow {
  'worklet';
  return {
    goal,
    clip: goal === 'busy' && clips.busy ? 'busy' : null,
    t: 0,
    way: 1,
    on: restsOn(clips, goal),
    from: null,
    fromT: 0,
    share: 0,
    beat: 0,
    beats: [],
    landed: false,
    landing: false,
    held: false,
    wait: 0,
    work: -1,
    quick: false,
    stage: { ...stage },
  };
}

/** Milliseconds a clip lasts. */
export function lengthOf({ clips, cycle }: IconRules, clip: IconClipName | 'settle'): number {
  'worklet';
  if (clip === 'hold') return HOLD.full;
  if (clip === 'settle') return HOLD.settle;
  return Math.max(1, (clips[clip]?.length ?? 0) * cycle);
}

function blend(from: IconPose, to: IconPose, amount: number, steps: readonly string[]): IconPose {
  'worklet';
  const out: IconPose = {};
  for (const key in to) {
    const a = from[key];
    const b = to[key] ?? 0;
    if (steps.includes(key)) out[key] = b;
    else if (typeof a === 'number' && typeof b === 'number') out[key] = lerp(a, b, amount);
    else if (typeof a === 'object' && typeof b === 'object')
      out[key] = b.map((value, i) => lerp(a[i] ?? value, value, amount));
    else out[key] = b;
  }
  return out;
}

/** Where everything is now: in the clip's own pose, or on the way to it from where it was cut. */
export function poseOf(show: IconShow, { clips, steps }: IconRules): IconPose {
  'worklet';
  const { clip, t, from, fromT, share, stage } = show;
  if (!clip) return (show.on ? clips.off : clips.on).pose(0, stage);
  if (clip === 'settle') {
    const still = clips.on.pose(0, stage);
    return from ? blend(from, still, ease.out(t), steps) : still;
  }
  const pose = (clips[clip] ?? clips.on).pose(t, stage);
  return from ? blend(from, pose, seg(t, fromT, fromT + share), steps) : pose;
}

/** Lets the haptics up to now fall. */
function fire(show: IconShow, clips: IconClips) {
  'worklet';
  if (!show.clip || show.clip === 'settle' || show.way < 0) return;
  const beats = clips[show.clip]?.beats ?? [];
  for (let next = beats[show.beat]; next && next[0] <= show.t; next = beats[show.beat]) {
    show.beats.push(next[1]);
    show.beat++;
  }
}

/** Notes the moment a show lands: at its `land`, or when the work behind it is done. */
function noteLanding(show: IconShow, { on, busy, done }: IconClips) {
  'worklet';
  const { clip, way, t, landed } = show;
  if (landed || way < 0 || clip !== (busy && done ? 'done' : 'on')) return;
  if (t < ((clip === 'done' ? done : on)?.land ?? 0)) return;
  show.landed = true;
  show.landing = true;
}

/** Starts a clip at `at`, blending from what is on screen unless the two already meet. */
function begin(
  show: IconShow,
  rules: IconRules,
  clip: IconClipName | 'settle',
  at: number,
  meets: boolean,
) {
  'worklet';
  const { ms, share, most } = BLEND;
  show.from = meets ? null : poseOf(show, rules);
  show.fromT = at;
  show.share = Math.min(most, Math.max(share, ms / lengthOf(rules, clip))) * (1 - at);
  show.clip = clip;
  show.t = at;
  show.way = 1;
  show.wait = 0;
  show.stage.time = 0;
  const beats = clip === 'settle' ? [] : (rules.clips[clip]?.beats ?? []);
  show.beat = beats.filter(([when]) => when < at).length;
  if (clip === 'on') show.landed = false;
  fire(show, rules.clips);
  noteLanding(show, rules.clips);
}

function rest(show: IconShow, on: boolean) {
  'worklet';
  show.clip = null;
  show.from = null;
  show.t = 0;
  show.way = 1;
  show.on = on;
}

/** Turns a clip round, if it hasn't passed its point of no return. One that was cut has no way back. */
function turnRound(show: IconShow, clips: IconClips): boolean {
  'worklet';
  const { clip, way, t, from } = show;
  if (!clip || clip === 'settle' || from) return false;
  if (way > 0 && t >= (clips[clip]?.turn ?? 0)) return false;
  show.way = way > 0 ? -1 : 1;
  show.beats.push('selection');
  return true;
}

/** Turns the icon on, from wherever it is. */
function turnOn(show: IconShow, rules: IconRules) {
  'worklet';
  const { clip } = show;
  const { land } = rules.clips.on;
  const quick = !clip && show.quick && !rules.clips.busy && land;
  begin(show, rules, 'on', quick ? land : 0, !clip && !show.on && !quick);
  // Only a hold has power; the pose it was cut from has been taken with the work it showed.
  if (clip !== 'hold' && clip !== 'settle') show.stage.power = 0;
  show.stage.progress = 0;
  show.work = 0;
}

/** Asks something of the icon. The same goal twice is one goal. */
export function ask(show: IconShow, rules: IconRules, goal: IconGoal) {
  'worklet';
  const { clips } = rules;
  const { goal: was, clip, way } = show;
  if (goal === was) return;
  show.goal = goal;
  if (!clip) {
    if (!plays(clips, was, goal)) return;
    if (goal === 'off') begin(show, rules, 'off', 0, show.on);
    else if (goal === 'fail' && clips.fail) begin(show, rules, 'fail', 0, false);
    else turnOn(show, rules);
    return;
  }
  // Heading back to where the goal is: the same way again. Setting off, work that has already ended
  // waits for the end of the clip.
  const back = way < 0;
  if (goal === 'off') {
    if (clip === 'off') {
      if (back) turnRound(show, clips);
    } else if (clip === 'on') {
      if (!back && !turnRound(show, clips)) begin(show, rules, 'off', 0, false);
    } else if (clip !== 'fail' && !(clip === 'done' && clips.done?.rest === 'off'))
      begin(show, rules, 'off', 0, false);
  } else if (clip === 'on') {
    if (back) turnRound(show, clips);
  } else if (clip === 'off') {
    if (goal === 'fail') {
      if (back) turnRound(show, clips);
    } else if (goal === 'busy' || !(back || turnRound(show, clips))) turnOn(show, rules);
  } else if (goal === 'fail') {
    if (clips.fail && clip !== 'fail') begin(show, rules, 'fail', 0, false);
  } else if (clip === 'busy') {
    if (goal === 'done' && clips.done) begin(show, rules, 'done', 0, false);
  } else if (clip !== 'done' || goal === 'busy') turnOn(show, rules);
}

/** Holds the icon down, or lets go of it. Only an effect with a `hold` clip hears it. */
export function hold(show: IconShow, { clips }: IconRules, held: boolean) {
  'worklet';
  if (!clips.hold || held === show.held) return;
  show.held = held;
  show.wait = 0;
}

/** Work goes on: what is known of it, or a guess that never says it is finished. */
function work(show: IconShow, rules: IconRules, ms: number, progress: number | undefined) {
  'worklet';
  const { stage } = show;
  const joins = show.work < 0;
  show.work = Math.max(0, show.work) + ms;
  if (show.goal !== 'busy') {
    // Nobody reports any work: one loop of it stands for all of it.
    stage.progress = Math.min(1, stage.progress + ms / lengthOf(rules, 'busy'));
    if (stage.progress < 1 - 1e-6) return;
    if (rules.clips.done) begin(show, rules, 'done', 0, false);
    else rest(show, restsOn(rules.clips, show.goal));
    return;
  }
  const known = progress === undefined ? undefined : clamp(progress);
  const target = known ?? (0.9 * show.work) / (show.work + 2 * rules.cycle);
  stage.progress += (target - stage.progress) * (joins ? 1 : 1 - Math.exp(-ms / FOLLOW));
}

/** Moves the show on. `progress` is the real work's, where it is known. */
export function advance(show: IconShow, rules: IconRules, ms: number, progress?: number) {
  'worklet';
  const { clips } = rules;
  if (!show.clip && show.held && show.goal === 'off' && !show.on) {
    show.wait += ms;
    if (show.wait >= HOLD.after) begin(show, rules, 'hold', 0, true);
    return;
  }
  const { clip, way, stage } = show;
  if (!clip) return;
  stage.time += ms / 1000;
  if (clip === 'hold' && !show.held) {
    show.wait += ms;
    if (show.wait >= HOLD.grace) begin(show, rules, 'settle', 0, false);
    return;
  }
  show.t += (way * ms * (way < 0 ? BACK : 1)) / lengthOf(rules, clip);
  fire(show, clips);
  noteLanding(show, clips);
  if (way < 0) {
    if (show.t > 0) return;
    rest(show, clip === 'off');
    // An undo that was taken back is on again, and has no landing of its own.
    show.landing = clip === 'off';
    return;
  }
  if (show.from && clip !== 'settle' && show.t >= show.fromT + show.share) show.from = null;
  if (clip === 'hold') {
    show.t = Math.min(1, show.t);
    stage.power = show.t;
    return;
  }
  if (clip === 'busy') {
    show.t %= 1;
    work(show, rules, ms, progress);
    return;
  }
  if (show.t < 1) return;
  if (clip === 'settle') rest(show, false);
  else if (clip === 'on' && show.goal === 'done' && clips.done)
    begin(show, rules, 'done', 0, false);
  else if (clip === 'on' && show.goal === 'fail' && clips.fail)
    begin(show, rules, 'fail', 0, false);
  else if (clip === 'on' && clips.busy) begin(show, rules, 'busy', 0, true);
  else rest(show, clip !== 'off' && restsOn(clips, show.goal));
}
