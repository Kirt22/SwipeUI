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
import type { ComponentProps, ComponentRef, ComponentType, ReactNode, RefObject } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  findNodeHandle,
  I18nManager,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type { GestureResponderEvent, LayoutChangeEvent, ViewProps } from 'react-native';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  FadeOut,
  ReduceMotion,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnUI } from 'react-native-worklets';
import {
  ISLAND_RIM,
  IslandInset,
  IslandSpan,
  useClaimRoom,
  useIslandContext,
  useIslandPalette,
  useIslandState,
  useWornMotion,
} from '@/components/swipeui/lib/island-context';
import type { IslandContextValue } from '@/components/swipeui/lib/island-context';
import { IslandFade } from '@/components/swipeui/lib/island-fade';
import { islandClearSide, islandPanel, islandPanelWidth, islandTouch } from '@/components/swipeui/lib/island-frame';
import { useIslandMotion } from '@/components/swipeui/lib/island-motion';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';
import { moveIsland, restIsland, showIsland } from '@/components/swipeui/lib/island-move';
import { IslandScope } from '@/components/swipeui/lib/island-scope';
import type { IslandLook } from '@/components/swipeui/lib/island-scope';
import {
  clamp,
  islandCard,
  islandNeckPath,
  islandRide,
  ISLAND_BELOW,
  ISLAND_SHAPE,
  mix,
  ramp,
  smoothstep,
} from '@/components/swipeui/lib/island-shape';
import type { IslandEntry, IslandGoal, IslandState, IslandStore } from '@/components/swipeui/lib/island-store';
import { IslandCatch, IslandTouch } from '@/components/swipeui/lib/island-touch';
import { useIslandAim } from '@/components/swipeui/lib/use-island-aim';
import { ISLAND_PULL, useIslandLean, useIslandPull } from '@/components/swipeui/lib/use-island-pull';
import type { IslandSwipe } from '@/components/swipeui/lib/use-island-pull';

/** When a claim's content shows, as shares of the island's way out and open. */
const SHOW = {
  /** Beside the island: in the last third of the widening, and gone by this much of the way open. */
  sideFrom: 0.66,
  sideGone: 0.3,
  /** In the panel: from here to here, growing from this share of its size. */
  panelFrom: 0.4,
  panelBy: 0.9,
  panelScale: 0.96,
  /**
   * The line and the rim wait until the black has nearly filled the hardware. Before that, they would
   * run round an island that hasn't moved.
   */
  filled: 0.75,
} as const;

/** Beside the island. A small thing sits in the middle of the round end; a longer one keeps this far off. */
const BESIDE = { edge: 6, smallest: 14 } as const;

/** The swell of the closed island while a finger is on it. */
const SWELL = 0.3;

/** The drawing the neck is in: this much round it, for a finger's lean, a swell and the black round a line. */
const NECK = { around: 12 } as const;
const AnimatedPath = Animated.createAnimatedComponent(Path);

const entryOf = (state: IslandState, id: string | null): IslandEntry | undefined =>
  id === null ? undefined : state.entries.get(id);
const ownerOf = (state: IslandState) => entryOf(state, state.owner);

function closeOwner(store: IslandStore) {
  const { owner } = store.read();
  if (owner === null) return;
  store.touch(owner);
  ownerOf(store.read())?.content.onClose();
}

/** The claim that has the island asks for this. */
function useOwnerGoal(store: IslandStore): IslandGoal | undefined {
  return useIslandState(store, (state) => ownerOf(state)?.goal);
}

/** The size of a claim's open panel, and the room its content leaves at the top. */
function usePanel(
  { frame }: IslandContextValue,
  goal: IslandGoal | undefined,
  measured: number,
  collar: number,
) {
  const { width: windowWidth } = useWindowDimensions();
  return islandPanel({
    frame,
    windowWidth,
    statusBar: goal?.statusBar,
    width: goal?.panelWidth,
    height: goal?.panelHeight,
    radius: goal?.panelRadius,
    measured,
    collar,
  });
}

/**
 * Whether the island can stand on a card below the status bar: one that stays, or one on its way out. It
 * takes a panel wider than the room between the clock and the signal bars. Once it has been so, it is so
 * until the layer goes away, so that nothing comes or goes while the island changes hands.
 */
function useNecked({ frame, store }: IslandContextValue) {
  const { width: windowWidth } = useWindowDimensions();
  const free = frame.width + 2 * islandClearSide(windowWidth);
  const wide = useIslandState(store, (state) => {
    const own = ownerOf(state);
    if (!own?.content.panel) return false;
    return islandPanelWidth(windowWidth, frame.width, own.goal.panelWidth) + 2 * own.collar > free;
  });
  const [was, setWas] = useState(false);
  if (wide && !was) setWas(true);
  return frame.kind === 'island' && (wide || was);
}

/** Moves a screen reader to a part of the island, after the person asked for that part. */
function focusOn(ref: RefObject<ComponentRef<typeof View> | null>) {
  const tag = ref.current && findNodeHandle(ref.current);
  if (tag != null) AccessibilityInfo.setAccessibilityFocus(tag);
}

/** The layer over the app. Nothing is mounted while there is nothing to show. */
export function IslandStage({
  keepPill,
  container: Container,
}: {
  keepPill: boolean;
  container: ComponentType<{ children: ReactNode }> | undefined;
}) {
  const { store } = useIslandContext('IslandStage');
  const shown = useIslandState(
    store,
    (state) => state.out || state.ids.length > 0 || state.hangingIds.length > 0,
  );
  if (!shown && !keepPill) return null;
  if (!Container) return <Layer keepPill={keepPill} behind={<Behind />} />;
  // The fade belongs to the page and stays with it, so a sheet that lies over the page lies over both.
  return (
    <>
      <Behind />
      <Container>
        <Layer keepPill={keepPill} />
      </Container>
    </>
  );
}

/**
 * From back to front: the page's fade, the press outside, the rim, what hangs from the island, the black
 * body with its content, the line round it and the closed island's touch area. The order is why black
 * meets black without a seam: a drop hides the island's rim, and the island hides the drop's.
 *
 * It is never collapsed. Its parts would then be views of the overlay that it stands in, and one that lies
 * straight in the window puts whatever comes later on top.
 */
function Layer({ keepPill, behind }: { keepPill: boolean; behind?: ReactNode }) {
  const context = useIslandContext('IslandStage');
  const { store } = context;
  const necked = useNecked(context);
  const ids = useIslandState(store, (state) => state.ids);
  const hangingIds = useIslandState(store, (state) => state.hangingIds);
  const owner = useIslandState(store, (state) => state.owner);
  const each = (Part: ComponentType<ClaimProps>) =>
    ids.map((id) => <Claim key={id} id={id} owned={id === owner} part={Part} />);
  return (
    <GestureHandlerRootView
      collapsable={false}
      pointerEvents="box-none"
      style={[styles.layer, LTR]}
      testID="island-layer"
    >
      {behind}
      <Outside />
      <Rim necked={necked} />
      {hangingIds.map((id) => (
        <Hanging key={id} id={id} />
      ))}
      <Body necked={necked} panels={each(Panel)} besides={each(Beside)} />
      {each(Line)}
      {each(Closed)}
      <Mover keepPill={keepPill} />
    </GestureHandlerRootView>
  );
}

type ClaimProps = { id: string; owned: boolean; entry: IslandEntry };

/** One part of one claim. It draws again only when that claim changes. */
function Claim({
  id,
  owned,
  part: Part,
}: {
  id: string;
  owned: boolean;
  part: ComponentType<ClaimProps>;
}) {
  const context = useIslandContext('IslandStage');
  const entry = useIslandState(context.store, (state) => state.entries.get(id));
  const { inset } = usePanel(context, entry?.goal, entry?.measured ?? 0, entry?.collar ?? 0);
  if (!entry) return null;
  return (
    <IslandInset.Provider value={inset}>
      <Part id={id} owned={owned} entry={entry} />
    </IslandInset.Provider>
  );
}

/** The lowest edge of what hangs from the island and wants the page to fade out behind it. */
const lowestOf = (state: IslandState) => {
  let low = 0;
  for (const { active, fadeTo = 0 } of state.hanging.values())
    if (active) low = Math.max(low, fadeTo);
  return low;
};

/**
 * The page fades out behind an open panel and behind a card that hangs from the island, down to the
 * lower of the two. It is there from the first that asks for it until the layer goes away, so one that
 * follows another finds it as it is.
 */
function Behind() {
  const context = useIslandContext('IslandStage');
  const { frame, store } = context;
  const goal = useOwnerGoal(store);
  const measured = useIslandState(store, (state) => ownerOf(state)?.measured ?? 0);
  const collar = useIslandState(store, (state) => ownerOf(state)?.collar ?? 0);
  const { height } = usePanel(context, goal, measured, collar);
  const { hidden: over } = useClaimRoom(context, goal, collar);
  const hangs = useIslandState(store, lowestOf);
  const look = useIslandState(store, (state) => state.worn?.look);
  const motion = useWornMotion(context);
  const panel = goal?.open && goal.fadeBehind ? frame.y + height + collar : 0;
  const low = Math.max(panel, hangs);
  // The look of what stands on the page, or stood there last: nothing has the island any more by the time
  // the page is back.
  const [had, setHad] = useState<IslandLook>();
  if (low > 0 && look && look !== had) setHad(look);
  if (!had) return null;
  return (
    <IslandScope look={had}>
      <IslandFade low={low > 0 ? low : undefined} over={over && panel > 0} motion={motion} />
    </IslandScope>
  );
}

/** Catches a press anywhere else while a panel is open, so the press closes it and does nothing more. */
function Outside() {
  const { store } = useIslandContext('IslandStage');
  const goal = useOwnerGoal(store);
  const catching = goal !== undefined && goal.open && goal.closeOnOutsidePress;
  return (
    <IslandTouch
      accessible={false}
      importantForAccessibility="no"
      pointerEvents={catching ? 'auto' : 'none'}
      onPress={() => closeOwner(store)}
      style={StyleSheet.absoluteFill}
      testID="island-outside"
    />
  );
}

/**
 * The neck between the island and a card below the status bar, `gap` outside its edge. It stands behind
 * the card, reaches a little into it unless the black is fading, and is empty while the island has none.
 */
function Neck({
  gap,
  colour,
  style,
  testID,
}: {
  gap: number;
  colour: string;
  style: ComponentProps<typeof Animated.View>['style'];
  testID: string;
}) {
  const { frame, values } = useIslandContext('IslandStage');
  const { shape, veil } = values;
  const { width: windowWidth } = useWindowDimensions();
  const free = frame.width + 2 * islandClearSide(windowWidth);
  const { around } = NECK;
  const width = Math.ceil(free) + 2 * around;
  const height = Math.ceil(ISLAND_BELOW.edge + ISLAND_SHAPE.panelRadius) + 2 * around;
  // The drawing stands on whole points, and the neck in it keeps what is left over.
  const left = Math.round(frame.x + (frame.width - width) / 2);
  const top = Math.round(frame.y) - around;
  const drawn = useAnimatedProps(() => {
    const now = shape.get();
    const own = { ...now, centre: now.centre - left, top: now.top - top };
    return { d: islandNeckPath(own, gap, veil.get() < 1) || 'M0 0' };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.shape, { left, top, width, height }, style]}
      testID={testID}
    >
      <Svg width={width} height={height}>
        <AnimatedPath animatedProps={drawn} fill={colour} />
      </Svg>
    </Animated.View>
  );
}

/** The thin line round the black: the same shape, a little larger, behind everything. */
function Rim({ necked }: { necked: boolean }) {
  const { frame, store, values, motion } = useIslandContext('IslandStage');
  const { rim } = useIslandPalette();
  const wanted = useIslandState(store, (state) => state.wanted);
  const { fade } = useIslandMotion(motion);
  const { shape, veil, filled } = values;
  const hides = frame.kind === 'island';
  const lit = useSharedValue(0);
  useLayoutEffect(() => {
    lit.set(withTiming(wanted ? 1 : 0, fade));
  }, [wanted, fade, lit]);
  const seen = useAnimatedStyle(() => {
    const share = filled.get();
    return { opacity: veil.get() * lit.get() * (hides ? ramp(SHOW.filled, 1, share) : 1) };
  });
  const place = useAnimatedStyle(() => {
    const now = islandCard(shape.get());
    return {
      left: now.centre - now.width / 2 - ISLAND_RIM,
      top: now.top - ISLAND_RIM,
      width: now.width + 2 * ISLAND_RIM,
      height: now.height + 2 * ISLAND_RIM,
      borderRadius: now.radius + ISLAND_RIM,
    };
  });
  return (
    <>
      {necked ? <Neck gap={ISLAND_RIM} colour={rim} style={seen} testID="island-rim-neck" /> : null}
      <Animated.View
        pointerEvents="none"
        style={[styles.shape, { backgroundColor: rim }, place, seen]}
        testID="island-rim"
      />
    </>
  );
}

/** What a component has put under the island: a drop, a card on its way in. */
function Hanging({ id }: { id: string }) {
  const { store } = useIslandContext('IslandStage');
  const hanging = useIslandState(store, (state) => state.hanging.get(id));
  const { fade } = useIslandMotion();
  const { duration } = hanging?.motion.fade ?? fade;
  // A screen can go away while something still hangs, and then nobody is left to take it back in.
  return (
    <Animated.View
      pointerEvents="box-none"
      exiting={FadeOut.duration(duration).reduceMotion(ReduceMotion.Never)}
      style={StyleSheet.absoluteFill}
    >
      {hanging ? <IslandScope look={hanging.look}>{hanging.node}</IslandScope> : null}
    </Animated.View>
  );
}

/**
 * The black body. It clips its content: a panel stands still inside it while the edges move, and what
 * stands beside the island rides on the edges, so it slides out from under the hardware. Below a status
 * bar that stays it is the card, and the neck behind it joins it to the island.
 */
function Body({
  necked,
  panels,
  besides,
}: {
  necked: boolean;
  panels: ReactNode;
  besides: ReactNode;
}) {
  const { shape, veil, collar, filled, edge } = useIslandContext('IslandStage').values;
  const { body } = useIslandPalette();
  const { width: windowWidth } = useWindowDimensions();
  // Hidden behind the hardware it is still there, and a screenshot doesn't show the hardware.
  const seen = useAnimatedStyle(() => ({ opacity: filled.get() > 0 ? veil.get() : 0 }));
  const place = useAnimatedStyle(() => {
    const now = islandCard(shape.get());
    return {
      left: now.centre - now.width / 2,
      top: now.top,
      width: now.width,
      height: now.height,
      borderRadius: now.radius,
    };
  });
  // The black round a line is no place for content. All of it is measured from the island's own top.
  const inner = useAnimatedStyle(() => {
    const black = collar.get();
    return { left: black, right: black, top: black - edge.get(), bottom: black };
  });
  return (
    <>
      {necked ? <Neck gap={0} colour={body} style={seen} testID="island-neck" /> : null}
      <Animated.View
        pointerEvents="box-none"
        style={[styles.shape, styles.body, { backgroundColor: body }, place, seen]}
        testID="island-body"
      >
        <Animated.View pointerEvents="box-none" style={[styles.shape, inner]}>
          <View
            pointerEvents="box-none"
            style={[styles.still, { width: windowWidth, marginLeft: -windowWidth / 2 }]}
          >
            {panels}
          </View>
          {besides}
        </Animated.View>
      </Animated.View>
    </>
  );
}

/** Fades a claim's content in as it gets the island, and out as it loses it. */
function useSeen(owned: boolean, motion: IslandMotion, gone?: () => void) {
  const { values } = useIslandContext('IslandStage');
  const seen = useSharedValue(0);
  useLayoutEffect(() => {
    scheduleOnUI(showIsland, seen, owned, values, motion, gone);
    // Only a change of hands fades: a new feel is taken up the next time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owned, gone]);
  return seen;
}

/** Tells a claim about a finger on it. The same function for as long as the claim is there. */
function useTouched(store: IslandStore, id: string) {
  return useCallback(
    (touching: boolean) => entryOf(store.read(), id)?.content.onTouch?.(touching),
    [store, id],
  );
}

const hidden = (live: boolean) =>
  ({
    accessibilityElementsHidden: !live,
    importantForAccessibility: live ? 'auto' : 'no-hide-descendants',
  }) as const;

/**
 * A press on something inside: with a finger or VoiceOver, and with TalkBack. React Native 0.86 has the
 * second one too, but not in its types.
 */
const onPressInside = (heard: () => void) =>
  ({ onTouchEndCapture: heard, onClickCapture: heard }) as ViewProps;

/** What a claim shows beside the closed island, and what travels from there into the panel. */
function Beside({ owned, entry }: ClaimProps) {
  const context = useIslandContext('IslandStage');
  const { frame, values } = context;
  const { goal, content, collar } = entry;
  const { side: asked } = useClaimRoom(context, goal, collar);
  // The room it had last, so it stays as it is while that room closes, and the least it has had: more
  // room for something that shows already must not hide it for a moment.
  const [had, setHad] = useState({ side: asked, least: asked });
  if (asked > 0 && asked !== had.side)
    setHad({ side: asked, least: had.least > 0 ? Math.min(had.least, asked) : asked });
  const { side, least } = had;
  const seen = useSeen(owned, goal.motion);
  const { open, beside: wide, gulp } = values;
  const closed = frame.height;
  const style = useAnimatedStyle(() => ({
    opacity:
      seen.get() *
      (least > 0 ? ramp(SHOW.sideFrom * least, least, wide.get()) : 0) *
      (1 - ramp(0, SHOW.sideGone, open.get())),
    // The swell grows downwards, and the content stays in its middle.
    transform: [{ translateY: (ISLAND_SHAPE.gulpHeight * Math.max(gulp.get(), 0) * closed) / 2 }],
  }));
  const travelStyle = useAnimatedStyle(() => ({ opacity: seen.get() }));

  const rtl = I18nManager.isRTL;
  // The box ends where the hardware begins. A round thing in it sits in the middle of the round end.
  const box = {
    height: closed,
    minWidth: Math.min(closed, side),
    maxWidth: side,
    paddingHorizontal: clamp((side - BESIDE.smallest) / 2, 0, BESIDE.edge),
    direction: rtl ? 'rtl' : 'ltr',
  } as const;
  const part = (name: 'leading' | 'trailing') => (
    <Animated.View
      pointerEvents="none"
      {...hidden(false)}
      style={[styles.beside, box, (name === 'leading') === rtl ? styles.right : styles.left, style]}
      testID={content.testID && `${content.testID}-${name}`}
    >
      {content[name]}
    </Animated.View>
  );
  return (
    <IslandScope look={goal.look} dark>
      {content.leading ? part('leading') : null}
      {content.trailing ? part('trailing') : null}
      {content.travel ? (
        <Animated.View
          pointerEvents="none"
          {...hidden(false)}
          style={[styles.travel, travelStyle]}
          testID={content.testID && `${content.testID}-travel`}
        >
          {content.travel}
        </Animated.View>
      ) : null}
    </IslandScope>
  );
}

/**
 * A panel shows as the island opens for it, never as it opens for another claim's: two that change hands
 * share one black. One that is seen already fades by itself.
 */
function ownPanel(
  own: SharedValue<number>,
  opens: boolean,
  seen: SharedValue<number>,
  open: SharedValue<number>,
) {
  'worklet';
  if (opens) own.set(1);
  else if (seen.get() === 0 || open.get() <= SHOW.panelFrom) own.set(0);
}

/** A claim's panel. It is laid out at its open size from the start, and shows as the island opens. */
function Panel({ id, owned, entry }: ClaimProps) {
  const context = useIslandContext('IslandStage');
  const { store, values } = context;
  const { active, goal, content, measured, collar } = entry;
  const { width: windowWidth } = useWindowDimensions();
  const panel = usePanel(context, goal, measured, collar);
  const live = active && owned && goal.open;

  const forget = useCallback(() => store.forget(id), [store, id]);
  const seen = useSeen(owned, goal.motion, active ? undefined : forget);
  const { open, edge } = values;
  const own = useSharedValue(0);
  const opens = owned && goal.open;
  useLayoutEffect(() => {
    scheduleOnUI(ownPanel, own, opens, seen, open);
  }, [own, opens, owned, seen, open]);
  const { inset } = panel;
  const style = useAnimatedStyle(() => {
    const shown = smoothstep(SHOW.panelFrom, SHOW.panelBy, open.get());
    return {
      opacity: own.get() * seen.get() * shown,
      transform: [
        { translateY: islandRide(edge.get(), inset) },
        { scale: mix(SHOW.panelScale, 1, shown) },
      ],
    };
  });

  const handled = useCallback(() => store.touch(id), [store, id]);
  const onClosed = useCallback(() => {
    handled();
    entryOf(store.read(), id)?.content.onSwipeClosed();
  }, [handled, store, id]);
  const { swipeToClose, onTouch } = content;
  const touched = useTouched(store, id);
  const pull = useIslandPull({
    enabled: live && swipeToClose,
    values,
    motion: goal.motion,
    onClosed,
    onTouch: onTouch && touched,
    testID: content.testID && `${content.testID}-swipe`,
  });
  const measure = (event: LayoutChangeEvent) => {
    if (goal.panelHeight === undefined) store.measure(id, event.nativeEvent.layout.height);
  };

  const ref = useRef<ComponentRef<typeof View>>(null);
  /**
   * Whether a screen reader has followed the person in here. Then it is led out again when they close the
   * panel. One that the app closes later on moves nobody: they may be reading the page by now.
   */
  const led = useRef(false);
  const shown = active && owned;
  useLayoutEffect(() => {
    if (goal.open || !led.current) return;
    led.current = false;
    if (shown && store.touched(id)) store.askFocus(id);
  }, [goal.open, shown, store, id]);
  useEffect(() => {
    if (!live || !store.takeFocus(id)) return;
    led.current = true;
    handled();
    focusOn(ref);
  }, [live, store, id, handled]);

  if (!content.panel) return null;
  return (
    <IslandScope look={goal.look} dark>
      <GestureDetector gesture={pull}>
        <Animated.View
          ref={ref}
          pointerEvents={live ? 'auto' : 'none'}
          {...hidden(live)}
          onAccessibilityEscape={() => {
            store.askFocus(id);
            content.onClose();
          }}
          {...onPressInside(handled)}
          onLayout={measure}
          style={[
            styles.panel,
            {
              direction: I18nManager.isRTL ? 'rtl' : 'ltr',
              left: (windowWidth - panel.width) / 2,
              width: panel.width,
              height: goal.panelHeight === undefined ? undefined : panel.height,
              paddingTop: panel.inset,
            },
            style,
          ]}
          testID={content.testID && `${content.testID}-panel`}
        >
          <IslandCatch />
          {content.panel}
        </Animated.View>
      </GestureDetector>
    </IslandScope>
  );
}

/** The line round the island, while its claim has it. */
function Line({ id, owned, entry }: ClaimProps) {
  const context = useIslandContext('IslandStage');
  const { frame, store, values } = context;
  const { goal, content, measured, collar } = entry;
  const { side } = useClaimRoom(context, goal, collar);
  const panel = usePanel(context, goal, measured, collar);
  const seen = useSeen(owned, goal.motion);
  const { filled, veil } = values;
  const hides = frame.kind === 'island';
  const style = useAnimatedStyle(() => {
    const share = filled.get();
    return { opacity: seen.get() * veil.get() * (hides ? ramp(SHOW.filled, 1, share) : 1) };
  });

  const width = frame.width + 2 * side;
  const height = frame.height;
  const wide = content.panel ? Math.max(panel.width, width) : width;
  const tall = content.panel ? panel.height : height;
  const slim = hides && goal.statusBar === 'keep';
  const { track } = goal.palette;
  const span = useMemo(
    () => ({
      width: wide,
      height: tall,
      slim,
      track,
      collar: (key: string, points: number) => store.collar(id, key, points),
    }),
    [wide, tall, slim, track, store, id],
  );
  if (!content.line) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <IslandScope look={goal.look} dark>
        <IslandSpan.Provider value={span}>{content.line}</IslandSpan.Provider>
      </IslandScope>
    </Animated.View>
  );
}

/** Where a finger is on the screen, when the event says so. */
function placeOf(event: GestureResponderEvent | undefined) {
  const { pageX: x, pageY: y } = event?.nativeEvent ?? {};
  return x === undefined || y === undefined ? undefined : { x, y };
}

/** The closed island's touch area, and what a screen reader finds there. */
function Closed({ id, owned, entry }: ClaimProps) {
  const context = useIslandContext('IslandStage');
  const { frame, store, values } = context;
  const { active, goal, content, collar } = entry;
  const { side } = useClaimRoom(context, goal, collar);
  const { motion } = goal;
  const live = active && owned && !goal.open;
  const { onPress, onSwipe, onTouch, onAction, actions, subject } = content;
  const aim = useIslandAim(subject);

  const { gulp } = values;
  const swollen = useRef(false);
  const press = (on: boolean) => {
    if (on === swollen.current || (on && (!onPress || motion.reduced))) return;
    swollen.current = on;
    gulp.set(withSpring(on ? SWELL : 0, motion.body));
  };
  // A finger that is still down when this loses the island, or goes away, never says that it has left.
  const letGo = useEffectEvent(() => press(false));
  const shown = active && owned;
  useEffect(() => {
    if (!shown) return;
    return () => letGo();
  }, [shown]);
  const swiped = useCallback(
    (direction: IslandSwipe, meant: string | undefined) => {
      const now = entryOf(store.read(), id)?.content;
      if (now?.subject === meant) now?.onSwipe?.(direction);
    },
    [store, id],
  );
  const touched = useTouched(store, id);
  const lean = useIslandLean({
    enabled: live && (onSwipe !== undefined || onTouch !== undefined),
    values,
    motion,
    subject: aim.shown,
    onSwipe: swiped,
    leans: onSwipe !== undefined,
    onTouch: onTouch && touched,
    testID: content.testID && `${content.testID}-lean`,
  });

  const down = useRef<{ x: number; y: number }>(undefined);
  const ref = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (live && store.takeFocus(id)) focusOn(ref);
  }, [live, store, id]);
  // Without a name a screen reader would stop on it and have nothing to say.
  const named = live && content.label !== '';

  return (
    <GestureDetector gesture={lean}>
      <View
        collapsable={false}
        pointerEvents={live && (onPress || onSwipe || onTouch) ? 'auto' : 'none'}
        style={[styles.shape, islandTouch(frame, side)]}
      >
        <IslandTouch
          ref={ref}
          accessible={named}
          {...hidden(named)}
          accessibilityRole={onPress ? 'button' : undefined}
          accessibilityLabel={content.label}
          accessibilityState={content.panel ? { expanded: goal.open } : undefined}
          accessibilityActions={actions}
          onAccessibilityAction={(event) => {
            if (aim.hits(false)) onAction?.(event);
          }}
          onPressIn={(event) => {
            down.current = placeOf(event);
            aim.down();
            press(true);
          }}
          onPressOut={() => press(false)}
          onPress={(event) => {
            const from = down.current;
            const to = placeOf(event);
            // A finger that went somewhere was a swipe. One without a place comes from a screen reader.
            const went = from && to ? Math.hypot(to.x - from.x, to.y - from.y) : 0;
            // The island may have changed hands under the finger, or show something else by now.
            const mine =
              store.read().owner === id && aim.hits(from !== undefined && to !== undefined);
            if (went <= ISLAND_PULL.start && mine) onPress?.();
          }}
          style={StyleSheet.absoluteFill}
          testID={content.testID}
        />
      </View>
    </GestureDetector>
  );
}

/** Sends the body where the claim that has the island wants it, and answers Android's back button. */
function Mover({ keepPill }: { keepPill: boolean }) {
  const context = useIslandContext('IslandStage');
  const { frame, store, values } = context;
  const { width: windowWidth } = useWindowDimensions();
  const goal = useOwnerGoal(store);
  const measured = useIslandState(store, (state) => ownerOf(state)?.measured ?? 0);
  const collar = useIslandState(store, (state) => ownerOf(state)?.collar ?? 0);
  const wanted = useIslandState(store, (state) => state.wanted);
  const motion = useWornMotion(context);

  const { side, hidden: over } = useClaimRoom(context, goal, collar);
  const { width, height, radius } = usePanel(context, goal, measured, collar);
  const clear =
    frame.kind === 'island' ? Math.max(islandClearSide(windowWidth) - collar, 0) : Infinity;
  const presence = wanted || keepPill ? 1 : 0;
  const open = goal?.open ? 1 : 0;
  const asked = goal?.asked ?? 0;
  // What it was for the last claim, so the island goes back in the form it had.
  const [yields, setYields] = useState(0);
  const way = goal === undefined ? yields : goal.statusBar === 'keep' ? 0 : 1;
  if (way !== yields) setYields(way);
  useLayoutEffect(() => {
    scheduleOnUI(
      moveIsland,
      values,
      { presence, side, collar, open, width, height, radius, yields: way, over, clear },
      motion,
      store.settle,
    );
    // `asked` runs it again after a swipe, whatever the answer was.
  }, [
    values,
    presence,
    side,
    collar,
    open,
    width,
    height,
    radius,
    way,
    over,
    clear,
    motion,
    store,
    asked,
  ]);
  useLayoutEffect(() => () => scheduleOnUI(restIsland, values), [values]);

  const closable = goal !== undefined && goal.open && goal.closeOnBackPress;
  useEffect(() => {
    if (!closable) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      closeOwner(store);
      return true;
    });
    return () => back.remove();
  }, [closable, store]);
  return null;
}

/** Laid out left to right in every language, so `left` is always the window's left. */
const LTR = { direction: 'ltr' } as const;

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  shape: { position: 'absolute' },
  body: { overflow: 'hidden' },
  still: { position: 'absolute', top: 0, bottom: 0, left: '50%' },
  beside: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'center' },
  left: { left: 0 },
  right: { right: 0 },
  travel: { position: 'absolute', top: 0, left: '50%', width: 0, height: 0 },
  panel: { position: 'absolute', top: 0, transformOrigin: ['50%', 0, 0] },
});
