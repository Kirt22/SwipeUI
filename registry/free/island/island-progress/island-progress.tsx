// swipeui:island-progress@1.0.0
import { useState } from 'react';
import type { ReactElement } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { FeedbackGlyph } from '@/components/swipeui/lib/feedback-core';
import { useIslandContext } from '@/components/swipeui/lib/island-context';
import { IslandDigits } from '@/components/swipeui/lib/island-digits';
import type { IslandStatusBar } from '@/components/swipeui/lib/island-frame';
import { IslandLine, ISLAND_LINE } from '@/components/swipeui/lib/island-line';
import { useIslandMotion } from '@/components/swipeui/lib/island-motion';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';
import { islandPalette } from '@/components/swipeui/lib/island-palette';
import { useIsland, useIslandRoom } from '@/components/swipeui/lib/island-provider';
import { ramp } from '@/components/swipeui/lib/island-shape';
import { IslandShell } from '@/components/swipeui/lib/island-shell';
import { useIslandNews } from '@/components/swipeui/lib/use-island-news';
import { islandType, ISLAND_TYPE_CLASS } from '@/components/swipeui/lib/island-type';
import { useIslandTint } from '@/components/swipeui/lib/use-island-tint';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useTheme } from '@/components/swipeui/lib/theme';
import { textScale } from '@/components/swipeui/lib/tokens';
import {
  checkPath,
  ISLAND_PROGRESS,
  PROGRESS_FORMAT,
  progressCheck,
  progressFailed,
  progressIcon,
  progressWords,
  ringDash,
  ringPath,
} from '@/components/swipeui/island/island-progress-geometry';
import type { ProgressFormat } from '@/components/swipeui/island/island-progress-geometry';
import { islandProgressColours } from '@/components/swipeui/island/island-progress-palette';
import type { IslandProgressPaletteOverride, ProgressInk } from '@/components/swipeui/island/island-progress-palette';
import { usePaced, useProgressRun } from '@/components/swipeui/island/use-island-progress';
import type {
  IslandProgressStatus,
  IslandProgressValue,
  ProgressValues,
} from '@/components/swipeui/island/use-island-progress';

export type {
  IslandProgressColours,
  IslandProgressPaletteOverride,
} from '@/components/swipeui/island/island-progress-palette';
export type { IslandProgressStatus, IslandProgressValue } from '@/components/swipeui/island/use-island-progress';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Every word on the island, and what a screen reader hears. */
export type IslandProgressLabels = ProgressFormat & {
  /** On the right once the work is done. @default 'Done' */
  done: string;
  /** After a failure, when `onRetry` is there. @default 'Retry' */
  retry: string;
  /** After a failure, when nothing can be pressed. @default 'Failed' */
  failed: string;
  /** Only heard: the action that puts the island away. @default 'Hide' */
  hide: string;
};

export const ISLAND_PROGRESS_LABELS: IslandProgressLabels = {
  ...PROGRESS_FORMAT,
  done: 'Done',
  retry: 'Retry',
  failed: 'Failed',
  hide: 'Hide',
};

/** An icon of your own is drawn at `size`, in `color`. */
export type IslandProgressIcon =
  'upload' | 'download' | ReactElement | ((props: { size: number; color: string }) => ReactElement);

export type IslandProgressProps = {
  /**
   * What is going on. `idle` shows nothing. `busy` brings the island out, `success` closes the line and
   * takes it back into the island, `error` stops it in red until the status changes.
   */
  status: IslandProgressStatus;
  /**
   * How far the work is, from 0 to 1: a number, or a shared value. Leave it out while you don't know,
   * and an arc travels round instead. A number that can't be read, such as 0 of 0, counts as unknown.
   */
  value?: IslandProgressValue;
  /**
   * `ring`: a small ring beside the island. `line`: a line round the island, and the percentage.
   * `steps`: the same line in parts, and how many are done.
   * @default 'ring'
   */
  variant?: 'ring' | 'line' | 'steps';
  /** How many steps there are, for `steps`: 2 to 12. `value` is the share that is done. @default 4 */
  steps?: number;
  /** What the work is: an arrow up, an arrow down, or an icon of your own. @default 'upload' */
  icon?: IslandProgressIcon;
  /** Shows the number. In `ring` it takes the icon's place. @default true, and false for `ring` */
  showPercent?: boolean;
  /** What a screen reader calls the work, such as "Uploading 12 photos". @default 'Progress' */
  label?: string;
  /** How long the check stays, in milliseconds. 0 keeps it until the status changes. @default 1250 */
  doneFor?: number;
  /** Called with a press beside the island, or just below, after a failure. Without it nothing says Retry. */
  onRetry?: () => void;
  /** Called with a press beside the island, or just below, except when a failure has `onRetry` to call. */
  onPress?: () => void;
  /** A swipe up puts the island away until the status changes. The work goes on. @default true */
  swipeToHide?: boolean;
  /** Says out loud that the work has begun, is done or has failed, for screen readers. @default true */
  announce?: boolean;
  /** A tap for a press, and one that tells success from failure. @default true */
  haptics?: boolean;
  /**
   * What the island may do to the status bar. `keep` leaves it alone, and the content is drawn small
   * enough for the room there is.
   * @default the provider's, which is `auto`
   */
  statusBar?: IslandStatusBar;
  /** The words, for another language or another tone. */
  labels?: Partial<IslandProgressLabels>;
  /** Colours for both schemes, or for `light` and `dark` apart. */
  palette?: IslandProgressPaletteOverride;
  /** The feel of the island while it shows this. @default the provider's */
  motion?: MotionOverride;
  /** The closed island's touch area. The icon, the number and the ring add `-leading` and `-trailing`. */
  testID?: string;
};

/**
 * Shows how far some work is on the iPhone's Dynamic Island: an upload, a download, the steps of a
 * sign-up. Put it anywhere inside `IslandProvider`. It draws nothing where it stands.
 *
 * The clock and the signal bars are away for as long as it shows, which can be minutes: `statusBar="keep"`
 * leaves them there.
 *
 * @example
 * <IslandProgress status={status} value={sent / total} label="Uploading 12 photos" onRetry={upload} />
 */
export function IslandProgress(props: IslandProgressProps) {
  const { status } = props;
  // Each piece of work is drawn afresh, so a new one never starts from the last one's check. One that
  // was already done when the app came to this screen is no news.
  const [run, setRun] = useState({ id: 0, status, live: status === 'busy' || status === 'error' });
  if (run.status !== status) {
    const goesOn = run.status === 'busy' || run.status === 'error';
    setRun({ id: goesOn ? run.id : run.id + 1, status, live: status !== 'idle' });
  }
  return run.live && status !== 'idle' ? <Run key={run.id} {...props} /> : null;
}

/** One piece of work on the island. */
function Run({
  status,
  value,
  variant = 'ring',
  steps: asked = 4,
  icon = 'upload',
  showPercent = variant !== 'ring',
  label = 'Progress',
  doneFor = 1250,
  onRetry,
  onPress,
  swipeToHide = true,
  announce = true,
  haptics = true,
  statusBar,
  labels: ownLabels,
  palette,
  motion: ownMotion,
  testID,
}: IslandProgressProps) {
  const island = useIslandContext('IslandProgress');
  const feel = ownMotion ?? island.motion;
  const motion = useIslandMotion(feel);
  const { timing: pace } = useMotion('number', feel);
  const { gulp, shake } = useIsland(feel);
  const feedback = useHaptics(haptics);
  const labels = { ...ISLAND_PROGRESS_LABELS, ...ownLabels };
  const { resolvedScheme } = useTheme();
  const { track } = islandPalette(resolvedScheme, palette, island.palette);
  const colours = islandProgressColours(resolvedScheme, palette);

  const { maxSteps } = ISLAND_PROGRESS;
  const steps = variant === 'steps' ? Math.min(Math.max(Math.round(asked), 2), maxSteps) : 0;
  const [owned, setOwned] = useState(false);
  const { values, share, active, closed, swept, hide, subject } = useProgressRun({
    status,
    value,
    parts: steps || 100,
    owned,
    doneFor,
    motion,
    pace,
    onLand: () => {
      gulp(ISLAND_PROGRESS.gulp);
      feedback.notification('success');
    },
    onFail: () => {
      shake(ISLAND_PROGRESS.shake.points, ISLAND_PROGRESS.shake.times);
      feedback.notification('error');
    },
  });

  const failed = status === 'error';
  useIslandNews(status, () => {
    if (!announce) return;
    const news = failed ? labels.failed : status === 'success' ? labels.done : undefined;
    AccessibilityInfo.announceForAccessibility(news ? `${label}, ${news}` : label);
  });

  // A line takes black of its own round the island, and with it some of a slim island's room.
  const ring = variant === 'ring';
  const { width: line, gap, edge } = ISLAND_LINE.slim;
  const { side, slim } = useIslandRoom(
    ISLAND_PROGRESS.side,
    statusBar,
    ring ? 0 : gap + line / 2 + edge,
  );
  const mark = onRetry ? labels.retry : labels.failed;
  const number = share === undefined ? '' : progressWords(share, steps, slim, labels);
  const heard = failed
    ? [labels.failed, onRetry && labels.retry]
    : [status === 'success' ? labels.done : number];
  const press = failed && onRetry ? onRetry : onPress;

  const words = showPercent ? (
    <Words
      text={
        failed ? (ring || slim ? '' : mark) : closed ? (ring || slim ? '' : labels.done) : number
      }
      widest={progressWords(1, steps, slim, labels) || '99'}
      others={ring || slim ? [] : [labels.done, mark]}
      side={side}
      slim={slim}
      motion={feel}
      color={colours.ink}
    />
  ) : null;
  const drawing = { values, colours, motion, slim };
  // Beside a ring the number takes the icon's place, and gives it back for a check or a failure.
  const sign = (
    <Sign {...drawing} icon={ring && words && number ? null : icon} retry={Boolean(onRetry)} />
  );
  return (
    <IslandShell
      active={active}
      rank="message"
      side={ISLAND_PROGRESS.side}
      statusBar={statusBar}
      leading={
        ring && words ? (
          <View>
            {words}
            <View style={styles.over}>{sign}</View>
          </View>
        ) : (
          sign
        )
      }
      trailing={ring ? <Ring {...drawing} track={track} failed={failed} done={swept} /> : words}
      line={
        ring ? undefined : (
          <Line
            {...drawing}
            steps={share === undefined && !failed && !closed ? 0 : steps}
            failed={failed}
            done={swept}
          />
        )
      }
      onPress={press}
      subject={subject}
      onSwipe={swipeToHide ? (way) => way === 'up' && hide() : undefined}
      onOwnedChange={setOwned}
      accessibilityLabel={[label, ...heard].filter(Boolean).join(', ')}
      accessibilityActions={swipeToHide ? [{ name: 'hide', label: labels.hide }] : undefined}
      onAccessibilityAction={({ nativeEvent }) => nativeEvent.actionName === 'hide' && hide()}
      haptics={haptics}
      motion={ownMotion}
      palette={palette}
      testID={testID}
    />
  );
}

type Drawing = {
  values: ProgressValues;
  colours: Partial<ProgressInk>;
  motion: IslandMotion;
  slim: boolean;
};

/** The colours as they are on the black: the palette's own, or the theme's dark ones. */
function useInk({ progress, success, error, ink }: Partial<ProgressInk>): ProgressInk {
  const tokens = useCSSVariable([
    '--color-primary',
    '--color-success',
    '--color-destructive',
    '--color-foreground',
  ]);
  return {
    progress: progress ?? String(tokens[0]),
    success: success ?? String(tokens[1]),
    error: error ?? String(tokens[2]),
    ink: ink ?? String(tokens[3]),
  };
}

/** The line round the island. The second one runs over it once it is closed. */
function Line({
  values,
  colours,
  steps,
  failed,
  done,
}: Drawing & { steps: number; failed: boolean; done: boolean }) {
  const ink = useInk(colours);
  const segments = steps || 1;
  return (
    <>
      <IslandLine
        progress={values.drawn}
        from={values.turn}
        color={failed ? ink.error : done ? ink.success : ink.progress}
        segments={segments}
      />
      <IslandLine progress={values.sweep} color={ink.success} track={null} segments={segments} />
    </>
  );
}

/** The same as a small ring beside the island. */
function Ring({
  values,
  colours,
  motion,
  slim,
  track,
  failed,
  done,
}: Drawing & { track: string; failed: boolean; done: boolean }) {
  const ink = useInk(colours);
  const { ring: size, ringWidth: width } = slim ? ISLAND_PROGRESS.slim : ISLAND_PROGRESS;
  const { drawn, turn, sweep } = values;
  const color = failed ? ink.error : done ? ink.success : ink.progress;
  const tint = useIslandTint(color, motion);
  const first = useAnimatedProps(() => {
    const { dash, offset, alpha } = ringDash(size, width, drawn.get(), turn.get());
    return { stroke: tint.get(), strokeDasharray: dash, strokeDashoffset: offset, opacity: alpha };
  });
  const second = useAnimatedProps(() => {
    const { dash, offset, alpha } = ringDash(size, width, sweep.get(), 0);
    return { strokeDasharray: dash, strokeDashoffset: offset, opacity: alpha };
  });
  const path = ringPath(size, width);
  const stroke = { d: path, fill: 'none', strokeWidth: width, strokeLinecap: 'round' } as const;
  return (
    <Svg width={size} height={size}>
      <Path {...stroke} stroke={track} />
      <AnimatedPath {...stroke} animatedProps={first} />
      <AnimatedPath {...stroke} stroke={ink.success} animatedProps={second} />
    </Svg>
  );
}

/** Drawn for SwipeUI on a 24 by 24 grid. The arrow leaves its tray by itself. */
const TRAY = 'M4.5 14.5V17.5A2.5 2.5 0 0 0 7 20H17A2.5 2.5 0 0 0 19.5 17.5V14.5';
const ARROWS = {
  upload: { path: 'M12 15V4.5M7.8 8.5L12 4.3L16.2 8.5', way: 1 },
  download: { path: 'M12 4.3V14.8M7.8 10.6L12 14.8L16.2 10.6', way: -1 },
} as const;

/** What the work is; then the check, or what stands for a failure. */
function Sign({
  values,
  colours,
  motion,
  slim,
  icon,
  retry,
}: Drawing & { icon: IslandProgressIcon | null; retry: boolean }) {
  const ink = useInk(colours);
  const { reduced } = motion;
  const size = slim ? ISLAND_PROGRESS.slim.icon : ISLAND_PROGRESS.icon;
  const unit = size / 24;
  const { lift, done, failed } = values;
  const arrow = typeof icon === 'string' ? ARROWS[icon] : undefined;
  const way = arrow?.way ?? 1;
  const shown = useAnimatedStyle(() => ({
    opacity: progressIcon(0, done.get()).alpha * progressFailed(failed.get()).icon,
  }));
  const moved = useAnimatedStyle(() => {
    const { y } = progressIcon(lift.get(), done.get());
    return { transform: [{ translateY: reduced ? 0 : way * y * unit }] };
  });
  const marked = useAnimatedStyle(() => {
    const { mark, turn } = progressFailed(failed.get());
    return { opacity: mark, transform: [{ rotate: `${reduced ? 0 : turn}deg` }] };
  });
  const { path, length } = checkPath(size);
  const check = useAnimatedProps(() => {
    const share = progressCheck(done.get());
    return {
      strokeDashoffset: reduced ? 0 : length * (1 - share),
      opacity: reduced ? share : ramp(0, 0.06, share),
    };
  });
  const glyph = (d: string) => (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={d}
        fill="none"
        stroke={ink.ink}
        strokeWidth={slim ? 2.6 : 2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[styles.over, shown]}>
        {arrow ? glyph(TRAY) : null}
        <Animated.View style={[arrow ? styles.over : undefined, moved]}>
          {arrow
            ? glyph(arrow.path)
            : typeof icon === 'function'
              ? icon({ size, color: ink.ink })
              : (icon as ReactElement | null)}
        </Animated.View>
      </Animated.View>
      <Animated.View style={[styles.over, marked]}>
        <FeedbackGlyph
          name={retry ? 'retry' : 'close'}
          size={size}
          color={ink.ink}
          strokeWidth={2.2}
        />
      </Animated.View>
      <Svg width={size} height={size} style={styles.check}>
        <AnimatedPath
          d={path}
          fill="none"
          stroke={ink.success}
          strokeWidth={(slim ? 3 : 2.7) * unit}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={[length, length + 1]}
          animatedProps={check}
        />
      </Svg>
    </View>
  );
}

/** The number beside the island, or a word in its place. */
function Words({
  text,
  widest,
  others,
  side,
  slim,
  motion,
  color,
}: {
  text: string;
  /** The longest number that will come, and the words: one size for all, so nothing jumps. */
  widest: string;
  others: readonly string[];
  side: number;
  slim: boolean;
  motion: MotionOverride | undefined;
  color: string | undefined;
}) {
  const scale = textScale(useWindowDimensions().fontScale);
  const room = side - (slim ? ISLAND_PROGRESS.slim.air : ISLAND_PROGRESS.air);
  const all = islandType([widest, ...others], room, scale);
  const type = all ?? islandType([widest], room, scale);
  // A word there is no room for is left out: the check or the arrow says the same.
  const fits = type !== null && (all !== null || !others.includes(text));
  const shown = usePaced(fits ? text : '');
  return (
    <View style={{ width: side, alignItems: 'center' }}>
      {type ? (
        <IslandDigits
          text={shown}
          className={`font-semibold ${ISLAND_TYPE_CLASS[type]}`}
          color={color}
          motion={motion}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  check: { position: 'absolute', left: 0, top: 0 },
});
