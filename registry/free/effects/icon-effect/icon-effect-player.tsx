// swipeui:icon-effect@1.0.0
/** One show, in the place of the still icon: mounted when a finger goes down, gone when it ends. */
import { useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { Canvas, REST_EDGES, RestingIcon, drawingOf, iconArt } from '@/components/swipeui/effects/icon-effect-canvas';
import { restsOn } from '@/components/swipeui/effects/icon-effect-machine';
import { IconStageFrame, stageParts } from '@/components/swipeui/effects/icon-effect-parts';
import type {
  IconArt,
  IconBeat,
  IconClip,
  IconColors,
  IconEffectDefinition,
} from '@/components/swipeui/effects/icon-effect-types';
import type { IconDrawing } from '@/components/swipeui/effects/icon-shapes';
import { nextSeed, useIconPlayer } from '@/components/swipeui/effects/use-icon-effect';
import type { IconShowing } from '@/components/swipeui/effects/use-icon-effect';

// ---- Reduce Motion -------------------------------------------------------------------------------

/** Milliseconds one icon takes to fade into the other. */
const FADE = 160;

const fading = stageParts();

/** Two still icons, one fading into the other. */
function CrossFade({ made, colors, line }: IconArt) {
  const drawing = made as IconDrawing;
  return (
    <>
      <fading.Part fade={offShown}>
        <RestingIcon drawing={drawing} on={false} colors={colors} line={line} />
      </fading.Part>
      <fading.Part fade={onShown}>
        <RestingIcon drawing={drawing} on colors={colors} line={line} />
      </fading.Part>
    </>
  );
}

function offShown({ on }: { on?: unknown }) {
  'worklet';
  return 1 - Number(on);
}
function onShown({ on }: { on?: unknown }) {
  'worklet';
  return Number(on);
}

const FADES: Record<'on' | 'off', IconClip> = {
  on: {
    length: 1,
    beats: [[0, 'light']],
    pose: (t) => {
      'worklet';
      return { on: t };
    },
  },
  off: {
    length: 1,
    beats: [[0, 'light']],
    pose: (t) => {
      'worklet';
      return { on: 1 - t };
    },
  },
};

/** What an effect plays under Reduce Motion. It keeps every rule of a show but the show. */
function crossFade(effect: IconEffectDefinition, icon?: string): IconEffectDefinition {
  const { name, tone, mirrors, poster } = effect;
  return {
    name,
    icon: effect.icon,
    tone,
    mirrors,
    poster,
    reach: REST_EDGES,
    steps: [],
    clips: FADES,
    make: () => drawingOf(effect, icon),
    Stage: CrossFade,
  };
}

// ---- The player ----------------------------------------------------------------------------------

export type IconPlayerProps = {
  showing: IconShowing;
  setShowing: Dispatch<SetStateAction<IconShowing>>;
  canvas: { scale: number; mirrored: boolean };
  colors: IconColors;
  icon?: string;
  line: number;
  value?: number;
  cut: 'full' | 'quick';
  progress?: number | SharedValue<number>;
  held: boolean;
  ready: boolean;
  haptics: boolean;
  motion?: MotionOverride;
  onBeat?: (beat: IconBeat) => void;
  onLand?: () => void;
  onRest?: (on: boolean) => void;
};

/** Plays what a change of the icon asks for, at the app's own pace. */
export function IconPlayer({ motion, ...props }: IconPlayerProps) {
  const { reduced, timing } = useMotion('ambient', motion);
  // Turning Reduce Motion on in the middle of a show starts over, as a cross-fade.
  return (
    <RunningIcon
      key={String(reduced)}
      {...props}
      reduced={reduced}
      cycle={reduced ? FADE : timing.duration}
    />
  );
}

function RunningIcon({
  showing,
  setShowing,
  canvas,
  colors,
  icon,
  line,
  value,
  cut,
  progress,
  held,
  ready,
  haptics,
  onBeat,
  onLand,
  onRest,
  reduced,
  cycle,
}: Omit<IconPlayerProps, 'motion'> & { reduced: boolean; cycle: number }) {
  const { effect, was, goal, seed: last } = showing;
  const { impact, notification, selection } = useHaptics(haptics);
  // An undo has the number of the play it undoes. An icon that never played has the next one.
  const [seed] = useState(() => {
    const undo = restsOn(effect.clips, was) && (goal === was || goal === 'off');
    return (undo ? last : undefined) ?? nextSeed(effect);
  });
  // The number is read when the show starts: the one that comes with the change, and no later one.
  const started = goal !== was || goal === 'busy';
  const [shown, setShown] = useState({ value, started });
  if (!shown.started && (started || shown.value !== value)) setShown({ value, started });
  const fade = useMemo(
    () => (reduced ? crossFade(effect, icon) : undefined),
    [reduced, effect, icon],
  );
  const played = fade ?? effect;
  const art = useMemo(
    () => iconArt(played, colors, { icon, line, seed, value: shown.value }),
    [played, colors, icon, line, seed, shown.value],
  );
  const { first, live } = useIconPlayer({
    effect,
    fade,
    art,
    cycle,
    showing,
    setShowing,
    held,
    ready,
    quick: cut === 'quick',
    progress,
    onBeat: (beat) => {
      if (beat === 'selection') selection();
      else if (beat === 'success' || beat === 'error') notification(beat);
      else impact(beat);
      onBeat?.(beat);
    },
    onLand: () => onLand?.(),
    onRest: (on) => onRest?.(on),
  });
  const Stage = played.Stage;
  // A parent that renders again in the middle of a show doesn't draw its art again.
  const stage = useMemo(() => <Stage {...art} />, [Stage, art]);
  return (
    <Canvas box={played.reach} {...canvas}>
      <IconStageFrame first={first} live={live}>
        {stage}
      </IconStageFrame>
    </Canvas>
  );
}
