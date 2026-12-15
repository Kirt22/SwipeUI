// swipeui:chart-core@4.2.1
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode, ComponentProps, ComponentRef } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
  withDelay,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, {
  Path,
  G as SvgG,
  Defs as SvgDefs,
  ClipPath as SvgClipPath,
  Rect as SvgRect,
} from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useMotion } from '@/components/swipeui/lib/motion';
import { Text } from '@/components/swipeui/ui/text';
import { Skeleton } from '@/components/swipeui/ui/skeleton';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { cn } from '@/components/swipeui/lib/cn';
import {
  blendChartShape,
  chartAxisLabels,
  chartClamp,
  chartPath,
  resampleChartShape,
} from '@/components/swipeui/lib/chart-math';
import type { ChartCommonProps, ChartMessages, ChartReading, ChartXY } from '@/components/swipeui/lib/chart-types';
import { useThemeSurface } from '@/components/swipeui/lib/theme';

type OutsideListener = (x: number, y: number) => void;
const ChartOutsideContext = createContext<((listener: OutsideListener) => () => void) | null>(null);
/** Place once around a chart screen/app to dismiss inspection without taking native responders. */
export function ChartInteractionProvider({ children }: { children: ReactNode }) {
  const listeners = useRef(new Set<OutsideListener>());
  const subscribe = useCallback((listener: OutsideListener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);
  return (
    <ChartOutsideContext.Provider value={subscribe}>
      <View
        style={{ flex: 1 }}
        onStartShouldSetResponderCapture={(event) => {
          const { pageX, pageY } = event.nativeEvent;
          for (const listener of listeners.current) listener(pageX, pageY);
          return false;
        }}
      >
        {children}
      </View>
    </ChartOutsideContext.Provider>
  );
}
/** Default strings; override through each chart's messages prop. */
export const CHART_MESSAGES: ChartMessages = {
  empty: 'No observations',
  invalid: 'This data cannot be plotted',
  loading: 'Updating',
  previous: 'Previous value',
  next: 'Next value',
  clear: 'Clear selection',
  instructions: 'Adjust to explore values',
  total: 'Total',
  back: 'Back',
  reset: 'Reset range',
  data: 'Data',
  start: 'Start',
  end: 'End',
  explore: 'Explore',
  fromFirst: 'From first',
  drop: 'Drop',
  unavailable: 'Unavailable',
};
/** Locale-aware grouping; never format numbers inside a UI worklet. */
export function chartFormat(value: number, locale?: string) {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}
/** Resolve all five existing data tokens, without adding theme colours. */
export function useChartColors() {
  const colors = useCSSVariable([
    '--color-chart-1',
    '--color-chart-2',
    '--color-chart-3',
    '--color-chart-4',
    '--color-chart-5',
    '--color-muted-foreground',
    '--color-border',
    '--color-foreground',
    '--color-card',
    '--color-success',
    '--color-warning',
    '--color-destructive',
  ]);
  const key = colors.map((c) => (typeof c === 'string' ? c : 'currentColor')).join('\u0000');
  return useMemo(() => {
    const resolved = key.split('\u0000');
    const color = (i: number) => resolved[i] ?? 'currentColor';
    return {
      series: [0, 1, 2, 3, 4, 5].map(color),
      muted: color(5),
      grid: color(6),
      ink: color(7),
      surface: color(8),
      positive: color(9),
      warning: color(10),
      negative: color(11),
    };
  }, [key]);
}
/** Measured parent width; zero before layout. */
export function useChartLayout() {
  const [width, setWidth] = useState(0);
  return {
    width,
    onLayout: ({ nativeEvent }: { nativeEvent: { layout: { width: number } } }) =>
      setWidth((old) =>
        old === nativeEvent.layout.width ? old : Math.max(0, nativeEvent.layout.width),
      ),
  };
}
/** Shared selection with semantic-only callbacks and optional haptic ticks. */
export function useChartSelection(props: ChartCommonProps, readings: readonly ChartReading[]) {
  const [raw, set] = useControllableState<string | null>({
    value: props.selectedId,
    defaultValue: props.defaultSelectedId ?? null,
    onChange: props.onSelectionChange,
  });
  const haptic = useHaptics(props.haptics ?? true);
  const selected = readings.find((r) => r.id === raw) ?? null;
  const pick = useCallback(
    (id: string | null) => {
      if (props.interactive === false || props.loading || props.invalid) return;
      const next = id === null || readings.some((r) => r.id === id) ? id : null;
      if (next !== raw) {
        if (next !== null) haptic.selection();
        set(next);
      }
    },
    [props.interactive, props.loading, props.invalid, readings, raw, haptic, set],
  );
  const key = readings.map((r) => r.id).join('\u0000');
  useEffect(() => {
    if (raw !== null && !key.split('\u0000').includes(raw)) set(null);
  }, [raw, key, set]);
  return { selected, pick };
}
const AnimatedPath = Animated.createAnimatedComponent(Path);
/** Numeric path animation. Resizing snaps; data morphs resume from the interrupted frame. */
export function ChartPath({
  points,
  closed = false,
  color,
  fill = false,
  opacity = 1,
  strokeWidth = 2,
  dashed = false,
  props,
  layoutKey,
  revealX,
  revealY,
}: {
  /** The first reveal grows out of this vertical line instead of a flat line. */
  revealX?: number;
  /** The first reveal grows out of this horizontal line; with `revealX`, out of that point. */
  revealY?: number;
  points: readonly ChartXY[];
  closed?: boolean;
  color: string;
  fill?: boolean;
  opacity?: number;
  strokeWidth?: number;
  dashed?: boolean;
  props: ChartCommonProps;
  layoutKey?: number;
}) {
  const role = useMotion('morph', props.motion);
  const from = useSharedValue<ChartXY[]>([]);
  const to = useSharedValue<ChartXY[]>([]);
  const progress = useSharedValue(1);
  const previousSize = useRef(layoutKey);
  const mounted = useRef(false);
  const signature = points.map((p) => `${p.x},${p.y}`).join(';');
  useEffect(() => {
    const next = signature
      ? signature.split(';').map((v) => {
          const [x, y] = v.split(',').map(Number);
          return { x: x ?? 0, y: y ?? 0 };
        })
      : [];
    const current = blendChartShape(from.get(), to.get(), progress.get());
    const resized = previousSize.current !== layoutKey;
    previousSize.current = layoutKey;
    const first = !mounted.current;
    mounted.current = true;
    from.set(
      current.length
        ? resampleChartShape(current, next.length)
        : next.map((p) => ({
            x: revealX ?? p.x,
            y: revealY ?? (revealX === undefined ? (next[0]?.y ?? p.y) : p.y),
          })),
    );
    to.set(next);
    progress.set(0);
    progress.set(
      role.reduced || resized || (first ? props.reveal === false : props.animateData === false)
        ? 1
        : withTiming(1, role.timing),
    );
    // The reveal origin only matters on the first run, so it stays out of the dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, layoutKey, props.reveal, props.animateData, role, from, to, progress]);
  const animatedProps = useAnimatedProps(() => ({
    d: chartPath(blendChartShape(from.get(), to.get(), progress.get()), closed),
  }));
  return (
    <AnimatedPath
      animatedProps={animatedProps}
      fill={fill ? color : 'none'}
      stroke={fill ? 'none' : color}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
      strokeLinecap="round"
      opacity={opacity}
      strokeDasharray={dashed ? [6, 4] : undefined}
    />
  );
}
/** Text key using real buttons; colour is supplementary to the visible label and pressed state. */
export function ChartLegend({
  items,
  selectedId,
  onPick,
  testID,
}: {
  items: readonly { id: string; label: string; color?: string; selected?: boolean }[];
  selectedId?: string | null;
  onPick?: (id: string) => void;
  testID?: string;
}) {
  return (
    <View className="flex-row flex-wrap justify-center gap-x-4 gap-y-1" testID={testID}>
      {items.map((item) => (
        <Pressable
          key={item.id}
          disabled={!onPick}
          accessibilityRole={onPick ? 'button' : 'text'}
          accessibilityState={
            onPick ? { selected: item.selected ?? selectedId === item.id } : undefined
          }
          accessibilityLabel={item.label}
          onPress={() => onPick?.(item.id)}
          className="min-h-11 flex-row items-center gap-2"
          testID={testID ? `${testID}-${item.id}` : undefined}
        >
          <View className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
          <Text
            variant="caption-1"
            className={
              selectedId && selectedId !== item.id
                ? 'shrink text-muted-foreground'
                : 'shrink text-foreground'
            }
          >
            {item.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
/** A measured, scroll-friendly plot and its accessible data/readout. Text never lives in SVG. */
export function ChartFrame({
  props,
  width,
  onLayout,
  readings,
  selected,
  pick,
  children,
  hitPoints,
  invalid = false,
  empty = false,
  legend,
  below,
  above,
  overlay,
  plotHeight,
  hostRef,
  hitTest,
  scrubAfterHold = false,
  tooltipBounds,
}: {
  props: ChartCommonProps;
  width: number;
  onLayout: ReturnType<typeof useChartLayout>['onLayout'];
  readings: readonly ChartReading[];
  selected: ChartReading | null;
  pick: (id: string | null) => void;
  children: ReactNode;
  hitPoints?: readonly ChartXY[];
  invalid?: boolean;
  empty?: boolean;
  legend?: ReactNode;
  below?: ReactNode;
  above?: ReactNode;
  overlay?: ReactNode;
  plotHeight?: number;
  hostRef?: ComponentProps<typeof View>['ref'];
  hitTest?: (x: number, y: number) => number;
  /** Reserve ordinary drags for a surrounding scroll view; hold then scrub. */
  scrubAfterHold?: boolean;
  /** Visible horizontal extent when the plot lives inside a scrolling viewport. */
  tooltipBounds?: { left: number; width: number };
}) {
  const dismissHost = useRef<ComponentRef<typeof View>>(null);
  const tooltipGlass = useThemeSurface('menu', 'rounded-control');
  // The key sits under the plot by default, so the chart reads first and the colours after.
  const legendTop = props.legendPosition === 'top';
  const key =
    props.legend !== false && legend ? (
      props.loading ? (
        <Skeleton height={32} width="65%" active={props.active} motion={props.motion} />
      ) : (
        legend
      )
    ) : null;
  const subscribe = useContext(ChartOutsideContext);
  // Native host refs are attached before this layout handle forwards the measured view.
  useImperativeHandle(hostRef, () => dismissHost.current as ComponentRef<typeof View>, []);
  useEffect(() => {
    if (!selected || props.dismissOnOutsidePress === false || !subscribe) return;
    return subscribe((x, y) =>
      dismissHost.current?.measureInWindow((left, top, w, h) => {
        if (x < left || x > left + w || y < top || y > top + h) pick(null);
      }),
    );
  }, [selected, props.dismissOnOutsidePress, subscribe, pick]);
  const messages = { ...CHART_MESSAGES, ...props.messages };
  const height = plotHeight ?? props.height ?? 208;
  const unavailable = invalid || props.invalid;
  const noData = empty || !readings.length;
  const interactive = props.interactive !== false && !unavailable && !noData && !props.loading;
  const index = selected ? readings.findIndex((r) => r.id === selected.id) : -1;
  const step = (delta: number) => {
    const next = chartClamp(
      index < 0 ? (delta > 0 ? 0 : readings.length - 1) : index + delta,
      0,
      readings.length - 1,
    );
    pick(readings[next]?.id ?? null);
  };
  const lastHit = useSharedValue(-1);
  const [anchor, setAnchor] = useState<ChartXY>({ x: width / 2, y: 72 });
  const choose = useCallback(
    (at: number, x: number, y: number) => {
      pick(readings[at]?.id ?? null);
      setAnchor({ x, y });
    },
    [pick, readings],
  );
  const hit = (x: number, y: number) => {
    'worklet';
    if (width <= 0) return -1;
    if (hitTest) return hitTest(x, y);
    if (hitPoints?.length) {
      let best = -1;
      let distance = Infinity;
      for (let i = 0; i < hitPoints.length; i++) {
        const p = hitPoints[i];
        if (!p) continue;
        const d = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (d < distance) {
          best = i;
          distance = d;
        }
      }
      return best;
    }
    return Math.min(
      readings.length - 1,
      Math.max(0, Math.round((x / width) * (readings.length - 1))),
    );
  };
  const panBase = Gesture.Pan().enabled(interactive);
  const pan = (
    scrubAfterHold
      ? panBase.activateAfterLongPress(200)
      : panBase.activeOffsetX([-8, 8]).failOffsetY([-12, 12])
  )
    .onStart((e) => {
      const next = hit(e.x, e.y);
      lastHit.set(next);
      scheduleOnRN(choose, next, e.x, e.y);
    })
    .onUpdate((e) => {
      const next = hit(e.x, e.y);
      if (next !== lastHit.get()) {
        lastHit.set(next);
        scheduleOnRN(choose, next, e.x, e.y);
      }
    });
  const tap = Gesture.Tap()
    .enabled(interactive)
    .onEnd((e, success) => {
      if (success) scheduleOnRN(choose, hit(e.x, e.y), e.x, e.y);
    });
  const hold = Gesture.LongPress()
    .enabled(interactive)
    .minDuration(180)
    .onStart((e) => {
      scheduleOnRN(choose, hit(e.x, e.y), e.x, e.y);
    });
  const point = hitPoints?.[index] ?? anchor;
  const popupWidth = Math.min(
    props.tooltipWidth ?? 184,
    Math.max(100, (tooltipBounds?.width ?? width) - 16),
  );
  const status = unavailable
    ? messages.invalid
    : noData
      ? messages.empty
      : props.loading
        ? messages.loading
        : null;
  const summary =
    props.summary ??
    [
      `${messages.data}: ${chartFormat(readings.length, props.locale)}`,
      ...(readings.length
        ? [readings[0], ...(readings.length > 1 ? [readings.at(-1)] : [])].map(
            (r) => `${r?.label ?? ''}: ${r?.value ?? ''}`,
          )
        : []),
    ].join('; ');
  return (
    <View
      ref={dismissHost}
      onLayout={onLayout}
      className={cn('min-w-0 gap-3', props.className)}
      style={props.style}
      testID={props.testID}
    >
      {props.loading && above ? (
        <Skeleton height={36} width="65%" active={props.active} motion={props.motion} />
      ) : (
        above
      )}
      {legendTop ? key : null}
      <GestureDetector
        gesture={scrubAfterHold ? Gesture.Race(pan, tap) : Gesture.Race(pan, hold, tap)}
      >
        <View
          accessible
          accessibilityRole={interactive ? 'adjustable' : 'image'}
          accessibilityLabel={props.label}
          accessibilityHint={interactive ? messages.instructions : undefined}
          accessibilityValue={{
            text: status ?? (selected ? `${selected.label}, ${selected.value}` : summary),
          }}
          accessibilityState={{ busy: props.loading ?? false, disabled: !interactive }}
          accessibilityActions={
            interactive
              ? [
                  { name: 'increment', label: messages.next },
                  { name: 'decrement', label: messages.previous },
                  { name: 'escape', label: messages.clear },
                ]
              : undefined
          }
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'increment') step(1);
            else if (e.nativeEvent.actionName === 'decrement') step(-1);
            else pick(null);
          }}
          style={{ height }}
          testID={props.testID ? `${props.testID}-plot` : undefined}
        >
          {props.loading ? (
            <View className="flex-1 justify-end gap-4" accessibilityElementsHidden>
              <Skeleton
                height={Math.max(32, height - 42)}
                active={props.active}
                motion={props.motion}
              />
              <Skeleton height={14} width="80%" active={props.active} motion={props.motion} />
            </View>
          ) : unavailable || noData ? (
            <View className="flex-1 items-center justify-center">
              <Text variant="footnote" className="text-muted-foreground">
                {status}
              </Text>
            </View>
          ) : width > 0 ? (
            <Svg
              width={width}
              height={height}
              accessible={false}
              style={{ opacity: props.loading ? 0.5 : 1 }}
            >
              {children}
            </Svg>
          ) : null}
          {!props.loading && !unavailable && !noData ? overlay : null}
          {props.tooltip !== false && selected && !props.loading && !unavailable && !noData ? (
            <View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              className={cn(
                'absolute items-center gap-1 rounded-control px-3 py-2 shadow-raised',
                !tooltipGlass && 'bg-card',
              )}
              style={{
                width: popupWidth,
                left: chartClamp(
                  point.x - popupWidth / 2,
                  (tooltipBounds?.left ?? 0) + 4,
                  Math.max(
                    4,
                    (tooltipBounds?.left ?? 0) + (tooltipBounds?.width ?? width) - popupWidth - 4,
                  ),
                ),
                top:
                  props.tooltipPlacement === 'above'
                    ? -76
                    : chartClamp(point.y - 76, 4, Math.max(4, height - 72)),
                zIndex: 10,
              }}
            >
              {tooltipGlass}
              {props.renderTooltip ? (
                props.renderTooltip(selected)
              ) : (
                <>
                  <Text
                    variant={selected.value.length > 24 ? 'footnote' : 'headline'}
                    className="text-center tabular-nums"
                    numberOfLines={3}
                  >
                    {selected.value}
                  </Text>
                  <Text
                    variant="caption-2"
                    className="text-center text-muted-foreground"
                    numberOfLines={2}
                  >
                    {selected.label}
                  </Text>
                </>
              )}
            </View>
          ) : null}
        </View>
      </GestureDetector>
      {legendTop ? null : key}
      {props.loading && below ? (
        <Skeleton height={32} active={props.active} motion={props.motion} />
      ) : (
        below
      )}
    </View>
  );
}
/** Native label overlay, deliberately separate from the decorative SVG. */
export function ChartAxes({
  width,
  height,
  ticks,
  domain,
  xLabels = [],
  xAxis = true,
  yAxis = true,
  ySide = 'start',
  xLabelEvery,
  xLabelAlign = 'center',
  format = String,
  bottom,
}: {
  width: number;
  height: number;
  ticks: readonly number[];
  domain: readonly [number, number];
  xLabels?: readonly { at: number; label: string }[];
  xAxis?: boolean;
  yAxis?: boolean;
  /** The plot's lowest y in points; x labels sit under it. @default height - 32 */
  bottom?: number;
  /** Which edge holds the numeric labels. @default 'start' */
  ySide?: 'start' | 'end';
  /** Label every n-th category instead of about seven evenly spaced ones. */
  xLabelEvery?: number;
  /** Centre labels on their position, or start them just after it (beside a guide line). @default 'center' */
  xLabelAlign?: 'center' | 'start';
  format?: (n: number) => string;
}) {
  const floor = bottom ?? height - 32;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute inset-0"
    >
      {yAxis
        ? ticks.map((t) => (
            <Text
              key={t}
              variant="caption-2"
              className="absolute font-semibold text-muted-foreground"
              style={{
                width: 36,
                top: 8 + ((domain[1] - t) / (domain[1] - domain[0])) * (floor - 8) - 6,
                ...(ySide === 'end'
                  ? { end: 0, textAlign: 'left' }
                  : { start: 0, textAlign: 'right' }),
              }}
              numberOfLines={1}
            >
              {format(t)}
            </Text>
          ))
        : null}
      {xAxis
        ? chartAxisLabels(xLabels, width, {
            gutterStart: yAxis && ySide === 'start' ? 32 : 0,
            gutterEnd: yAxis && ySide === 'end' ? 40 : 0,
            every: xLabelEvery,
            align: xLabelAlign,
          }).map((t, i) => {
            const label =
              /^(sun(day)?|mon(day)?|tue(s(day)?)?|wed(nesday)?|thu(r(sday)?)?|fri(day)?|sat(urday)?)$/i.test(
                t.label,
              )
                ? t.label.slice(0, 1)
                : t.label;
            return (
              <Text
                key={`${t.at}-${i}`}
                variant="caption-1"
                className="absolute font-semibold text-muted-foreground"
                style={{
                  top: floor + 8,
                  left: t.left,
                  width: t.width,
                  textAlign: xLabelAlign === 'start' ? 'left' : 'center',
                }}
                numberOfLines={1}
                // A label slightly wider than its slot shrinks a little instead of truncating.
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {label}
              </Text>
            );
          })
        : null}
    </View>
  );
}
/** Quiet grid/reference guides. Not interactive and never exposed as duplicate data. */
export function ChartGrid({
  width,
  height,
  ticks,
  domain,
  color,
  from = 40,
  to,
  bottom,
}: {
  width: number;
  height: number;
  ticks: readonly number[];
  domain: readonly [number, number];
  color: string;
  /** The plot's lowest y in points. @default height - 32 */
  bottom?: number;
  /** Left end of each guide; leaves room for start-side labels. @default 40 */
  from?: number;
  /** Right end of each guide. @default width - 8 */
  to?: number;
}) {
  return (
    <>
      {ticks.map((t) => (
        <Path
          key={t}
          d={`M${from},${8 + ((domain[1] - t) / (domain[1] - domain[0])) * ((bottom ?? height - 32) - 8)}H${to ?? width - 8}`}
          fill="none"
          stroke={color}
          strokeWidth={1}
          opacity={0.5}
        />
      ))}
    </>
  );
}

/** Stroke-based progress: fills along an arc, with rounded end caps and no positional morph. */
export function ChartArc({
  cx,
  cy,
  radius,
  start,
  sweep,
  progress = 1,
  color,
  strokeWidth,
  props,
  delay = 0,
}: {
  cx: number;
  cy: number;
  radius: number;
  start: number;
  sweep: number;
  progress?: number;
  color: string;
  strokeWidth: number;
  props: ChartCommonProps;
  delay?: number;
}) {
  const role = useMotion('morph', props.motion);
  const shown = useSharedValue(props.reveal === false ? progress : 0);
  const mounted = useRef(false);
  useEffect(() => {
    const first = !mounted.current;
    mounted.current = true;
    const target = chartClamp(progress, 0, 1);
    shown.set(
      role.reduced || (first ? props.reveal === false : props.animateData === false)
        ? target
        : withDelay(delay * role.timing.duration, withTiming(target, role.timing)),
    );
  }, [progress, props.reveal, props.animateData, role, delay, shown]);
  const extent = Math.min(Math.PI * 2 - 0.00001, Math.max(0, sweep));
  const length = radius * extent;
  const d = `M${cx + Math.cos(start) * radius},${cy + Math.sin(start) * radius}A${radius},${radius} 0 ${extent > Math.PI ? 1 : 0} 1 ${cx + Math.cos(start + extent) * radius},${cy + Math.sin(start + extent) * radius}`;
  const animatedProps = useAnimatedProps(() => {
    const value = Math.max(0, Math.min(1, shown.get()));
    return { strokeDashoffset: length * (1 - value), opacity: value > 0.0001 ? 1 : 0 };
  });
  return (
    <AnimatedPath
      d={d}
      animatedProps={animatedProps}
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeDasharray={[length, length]}
    />
  );
}
const AnimatedRect = Animated.createAnimatedComponent(SvgRect);
/** One clip animates an entire plot; marks retain their final geometry throughout the reveal. */
export function ChartReveal({
  children,
  width,
  height,
  cx = width / 2,
  cy = height / 2,
  radial = false,
  replayKey = '',
  props,
}: {
  children: ReactNode;
  width: number;
  height: number;
  cx?: number;
  cy?: number;
  radial?: boolean;
  replayKey?: string;
  props: ChartCommonProps;
}) {
  const id = `chart-reveal-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const role = useMotion('morph', props.motion);
  const progress = useSharedValue(role.reduced || props.reveal === false ? 1 : 0);
  useEffect(() => {
    progress.set(role.reduced || props.reveal === false ? 1 : 0);
    if (!role.reduced && props.reveal !== false) progress.set(withTiming(1, role.timing));
  }, [replayKey, role, props.reveal, progress]);
  const rectProps = useAnimatedProps(() => ({
    width: width * Math.max(0, Math.min(1, progress.get())),
  }));
  const radius = Math.hypot(width, height) + 2;
  const arcProps = useAnimatedProps(() => {
    const a = -Math.PI / 2,
      p = Math.max(0, Math.min(1, progress.get())),
      angle = a + Math.min(0.999999, p) * Math.PI * 2;
    return {
      d:
        p >= 0.99999
          ? `M0,0H${width}V${height}H0Z`
          : `M${cx},${cy}L${cx},${cy - radius}A${radius},${radius} 0 ${p > 0.5 ? 1 : 0} 1 ${cx + Math.cos(angle) * radius},${cy + Math.sin(angle) * radius}Z`,
    };
  });
  return (
    <>
      <SvgDefs>
        <SvgClipPath id={id}>
          {radial ? (
            <AnimatedPath animatedProps={arcProps} />
          ) : (
            <AnimatedRect x={0} y={0} height={height} animatedProps={rectProps} />
          )}
        </SvgClipPath>
      </SvgDefs>
      <SvgG clipPath={`url(#${id})`}>{children}</SvgG>
    </>
  );
}
