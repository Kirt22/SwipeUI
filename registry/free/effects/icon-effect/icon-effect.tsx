// swipeui:icon-effect@1.0.0
import { useMemo } from 'react';
import type { ComponentType } from 'react';
import { I18nManager, View, processColor } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useTheme } from '@/components/swipeui/lib/theme';
import { shades } from '@/components/swipeui/effects/icon-effect-math';
import {
  Canvas,
  REST_EDGES,
  RestingIcon,
  drawingOf,
  iconArt,
  iconFrame,
} from '@/components/swipeui/effects/icon-effect-canvas';
import { restsOn } from '@/components/swipeui/effects/icon-effect-machine';
import { ICON_OFF, ICON_TONES } from '@/components/swipeui/effects/icon-effect-palette';
import type { Hex } from '@/components/swipeui/effects/icon-effect-palette';
import { IconStageFrame } from '@/components/swipeui/effects/icon-effect-parts';
import { IconPlayer } from '@/components/swipeui/effects/icon-effect-player';
import type {
  IconArt,
  IconBeat,
  IconColors,
  IconEdges,
  IconEffectDefinition,
  IconEffectSpec,
  IconPose,
} from '@/components/swipeui/effects/icon-effect-types';
import { useIconShow } from '@/components/swipeui/effects/use-icon-effect';

/** Where the work behind an icon stands. */
export type IconEffectStatus = 'idle' | 'busy' | 'done' | 'error';

export type IconEffectProps = {
  /**
   * The effect it plays, such as `gulp`. Build one that takes options once, in the module or with
   * `useMemo`. `IconEffect` puts up with a new object of the same name in every render; the `Icon` of
   * such an effect can't, because it is a new component each time.
   */
  effect: IconEffectDefinition;
  /**
   * Whether the icon is on. A change plays the show; the first value never does. In a list that
   * reuses its rows, give the icon a `key` for each item (`key={post.id}`): a row that is handed
   * another post's like would play it as a new one.
   * @default false
   */
  on?: boolean;
  /** Width and height of the icon in points. A show draws outside it. @default 24 */
  size?: number;
  /**
   * Your own icon: one closed path in a 24 by 24 box. Only a universal effect plays on it; the
   * others keep the icon they were made for.
   * @default the effect's icon
   */
  icon?: string;
  /** The colour while it is on; every shade of the show comes from it. @default the effect's tone */
  color?: string;
  /** The outline's colour while it is off. @default the muted foreground token */
  offColor?: string;
  /** The outline's stroke width, in the 24-unit box. @default 2 */
  strokeWidth?: number;
  /**
   * The number an effect shows: the bag's count for Toss, the day count for Strike. Others ignore it.
   * It is read when a show starts, so change it together with `on`.
   * @default undefined, the effect's own
   */
  value?: number;
  /** `quick` skips the build-up and plays the landing. @default 'full' */
  cut?: 'full' | 'quick';
  /**
   * The work behind the icon, for a send or a download. Without it, a change of `on` plays the
   * whole show, with one loop of work in the middle.
   * @default undefined
   */
  status?: IconEffectStatus;
  /** How far the work is, 0 to 1: a number, or a shared value to follow. @default undefined */
  progress?: number | SharedValue<number>;
  /**
   * Gets the show ready, for the moment a finger goes down. Letting go without a change of `on` takes
   * it away again, and nothing is seen of it.
   * @default false
   */
  primed?: boolean;
  /**
   * Whether it is held down, for an effect that charges: set it when the finger goes down, and the
   * charge starts by itself after a moment. A change of `on` lets it go off; letting go without one
   * settles it back. The two may come in either order, up to 80 ms apart.
   * @default false
   */
  held?: boolean;
  /** Plays the show when it mounts already on. @default false */
  playOnMount?: boolean;
  /** Plays the show's haptic beats. @default true */
  haptics?: boolean;
  /** The feel its speed comes from. @default the app's feel (`smooth` without a provider) */
  motion?: MotionOverride;
  /** Runs at each beat of a show, with the kind of haptic it is. */
  onBeat?: (beat: IconBeat) => void;
  /**
   * Runs once each time the icon turns on, at the moment its show lands: the time to roll a count or
   * change a label. Work lands when it is done. An undo doesn't land; `on` tells you that at once.
   */
  onLand?: () => void;
  /**
   * Runs when a show ends, with the icon it ended on. A send ends on its "off" icon, ready for the
   * next one.
   */
  onRest?: (on: boolean) => void;
  /** Spoken name. Label the button round it instead when it has one. @default none (decorative) */
  accessibilityLabel?: string;
  /** Classes on the frame. */
  className?: string;
  /** Style escape hatch for the frame. */
  style?: StyleProp<ViewStyle>;
  /** Test ID on the frame. */
  testID?: string;
};

/** Props of an effect's own `Icon`: the same drawing, with the effect filled in. */
export type IconEffectIconProps = Omit<IconEffectProps, 'effect'>;

/** An effect that is ready to use: `gulp.Icon` in a button, or `gulp` in `IconEffect`. */
export type PlayableIconEffect = IconEffectDefinition & {
  /** The icon, playing this effect. */
  Icon: ComponentType<IconEffectIconProps>;
};

/** A colour the maths can read. A transparent, unknown or platform colour can't be. */
function toHex(color: unknown, fallback: Hex): Hex {
  const value = typeof color === 'string' ? processColor(color) : null;
  if (typeof value !== 'number') return fallback;
  return `#${((value >>> 0) & 0xffffff).toString(16).padStart(6, '0')}`;
}

function useIconColors(effect: IconEffectDefinition, color?: string, offColor?: string) {
  const { resolvedScheme } = useTheme();
  const muted = useCSSVariable('--color-muted-foreground');
  return useMemo((): IconColors => {
    const on = toHex(color, ICON_TONES[effect.tone][resolvedScheme]);
    const off = toHex(offColor, toHex(muted, ICON_OFF[resolvedScheme]));
    return { on, off, ...shades(on) };
  }, [effect.tone, color, offColor, muted, resolvedScheme]);
}

/**
 * Makes an effect from its clips and its art, with an `Icon` of its own: a button takes
 * `effect={gulp}` and draws `gulp.Icon`, and never depends on the engine.
 */
export function defineIconEffect<Pose extends IconPose, Made = undefined, Shared = undefined>(
  spec: IconEffectSpec<Pose, Made, Shared>,
): PlayableIconEffect {
  // The engine passes each effect its own poses and nobody else's, so it needs no type for them.
  const Stage = spec.Stage as ComponentType<IconArt>;
  const effect: IconEffectDefinition = { ...spec, steps: spec.steps ?? [], Stage };
  function Icon(props: IconEffectIconProps) {
    return <IconEffect {...props} effect={effect} />;
  }
  return { ...effect, Icon };
}

// ---- Drawing -------------------------------------------------------------------------------------

/** An unlabelled icon is decoration; a labelled one is a picture with that name. */
function spoken(label?: string) {
  return label
    ? ({ accessible: true, accessibilityRole: 'image', accessibilityLabel: label } as const)
    : ({
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      } as const);
}

/** An icon that plays its effect when it turns on or off. Put it inside your own button. */
export function IconEffect({
  effect,
  on = false,
  size = 24,
  icon,
  color,
  offColor,
  strokeWidth = 2,
  value,
  cut = 'full',
  status,
  progress,
  primed = false,
  held = false,
  playOnMount = false,
  haptics = true,
  motion,
  onBeat,
  onLand,
  onRest,
  accessibilityLabel,
  className,
  style,
  testID,
}: IconEffectProps) {
  const colors = useIconColors(effect, color, offColor);
  const ready = primed || held;
  // A running show keeps the effect it began with, should a parent build a new one in each render.
  const [showing, setShowing] = useIconShow(effect, { on, status, ready, playOnMount });
  const canvas = { scale: size / 24, mirrored: effect.mirrors === true && I18nManager.isRTL };
  return (
    <View
      {...spoken(accessibilityLabel)}
      className={cn('shrink-0', className)}
      // A drawing: the touch belongs to the button round it, whatever is swapped under the finger.
      pointerEvents="none"
      // The canvas is placed from the left, whichever way the app reads. A show is drawn over what
      // stands beside the icon, and the order is fixed: changing it would end the touch on iOS.
      style={[{ width: size, height: size, direction: 'ltr', zIndex: 1 }, style]}
      testID={testID}
    >
      {showing.live ? (
        <IconPlayer
          key={showing.show}
          showing={showing}
          setShowing={setShowing}
          canvas={canvas}
          colors={colors}
          icon={icon}
          line={strokeWidth}
          value={value}
          cut={cut}
          progress={progress}
          held={held}
          ready={ready}
          haptics={haptics}
          motion={motion}
          onBeat={onBeat}
          onLand={onLand}
          onRest={onRest}
        />
      ) : (
        <Canvas box={REST_EDGES} {...canvas}>
          <RestingIcon
            drawing={drawingOf(effect, icon)}
            on={restsOn(effect.clips, showing.goal)}
            colors={colors}
            line={strokeWidth}
          />
        </Canvas>
      )}
    </View>
  );
}

// ---- A still picture -----------------------------------------------------------------------------

/** The largest a poster is drawn, in points to the unit: past it a small icon looks blown up. */
const POSTER_SCALE = 3.1;
/** What a poster shows of a show that depends on them: work well under way, and a long hold. */
const POSTER_WORK = { progress: 0.6, power: 0.85 };
/** Seconds in one ambient cycle, for what moves by the clock. */
const POSTER_CYCLE = 1.8;

export type IconEffectPosterProps = {
  /** The effect to show. */
  effect: IconEffectDefinition;
  /** Width of the picture in points. */
  width: number;
  /** Height of the picture in points. The drawing fits inside both, in the middle. */
  height: number;
  /** Your own icon: one closed 24 by 24 path, for a universal effect. @default the effect's icon */
  icon?: string;
  /** The "on" colour. @default the effect's tone */
  color?: string;
  /** The "off" colour. @default the muted foreground token */
  offColor?: string;
  /** Which play it shows, for an effect that changes from one to the next. @default 0, the first */
  seed?: number;
  /** The number an effect shows, such as Toss's count. @default undefined, the effect's own */
  value?: number;
  /** Spoken name. @default none (decorative) */
  accessibilityLabel?: string;
  /** Style escape hatch for the frame. */
  style?: StyleProp<ViewStyle>;
  /** Test ID on the frame. */
  testID?: string;
};

/** An effect resting on its best moment: one still drawing, with nothing animated in it. */
export function IconEffectPoster({
  effect,
  width,
  height,
  icon,
  color,
  offColor,
  seed = 0,
  value,
  accessibilityLabel,
  style,
  testID,
}: IconEffectPosterProps) {
  const colors = useIconColors(effect, color, offColor);
  const { box } = effect.poster;
  const [left, top, right, bottom] = box;
  // A unit more on every side, so that a soft edge is never cut.
  const room: IconEdges = [left - 1, top - 1, right + 1, bottom + 1];
  const scale = Math.min(width / (right - left), height / (bottom - top), POSTER_SCALE);
  const mirrored = effect.mirrors === true && I18nManager.isRTL;
  const art = useMemo(
    () => iconArt(effect, colors, { icon, seed, value }),
    [effect, colors, icon, seed, value],
  );
  const first = useMemo(() => {
    const { clip, at } = effect.poster;
    const time = at * (effect.clips[clip]?.length ?? 0) * POSTER_CYCLE;
    return iconFrame(effect, clip, at, { ...art, ...POSTER_WORK, time });
  }, [effect, art]);
  const Stage = effect.Stage;
  return (
    <View
      {...spoken(accessibilityLabel)}
      style={[{ width, height, direction: 'ltr' }, style]}
      testID={testID}
    >
      {/* The icon's own corner, placed so that the box is in the middle. */}
      <View
        style={{
          position: 'absolute',
          left: width / 2 - ((mirrored ? 48 - left - right : left + right) / 2) * scale,
          top: height / 2 - ((top + bottom) / 2) * scale,
        }}
      >
        <Canvas box={room} scale={scale} mirrored={mirrored}>
          <IconStageFrame first={first}>
            <Stage {...art} />
          </IconStageFrame>
        </Canvas>
      </View>
    </View>
  );
}
