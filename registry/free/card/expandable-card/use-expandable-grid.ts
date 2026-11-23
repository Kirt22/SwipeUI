// swipeui:expandable-card@2.2.0
import { useCallback, useEffect, useRef, useState } from 'react';
import { I18nManager } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';

/** A card's slot in the grid, in points from the top start corner. `x` grows toward the end edge. */
export type ExpandableGridFrame = { x: number; y: number; width: number; height: number };

/** One card as the layout sees it. */
export type ExpandableGridItem = {
  /** Stable identity, unique within the grid. */
  id: string;
  /** Whether the card is open. */
  open: boolean;
  /** The open card's measured height. @default the tile size, until measured */
  expandedHeight?: number;
};

export type ExpandableGridLayout = {
  /** Side of a collapsed square tile. */
  tile: number;
  /** Height the grid needs for every frame. */
  height: number;
  /** Frames keyed by item id. */
  frames: Record<string, ExpandableGridFrame>;
};

/**
 * Pure grid layout. Cards fill rows of `columns` square tiles. An open card moves to the start of
 * its row and takes the full width; its row-mates reflow, in order, into a row under it. Other rows
 * keep their columns and only shift down, so closing a card returns everything to its slot.
 */
export function layoutExpandableGrid({
  width,
  columns,
  gap,
  items,
}: {
  width: number;
  columns: number;
  gap: number;
  items: readonly ExpandableGridItem[];
}): ExpandableGridLayout {
  const span = Number.isFinite(width) ? Math.max(0, width) : 0;
  const count = Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : 1;
  const space = Number.isFinite(gap) ? Math.max(0, gap) : 0;
  const tile = Math.max(0, (span - space * (count - 1)) / count);
  const frames: Record<string, ExpandableGridFrame> = {};
  let y = 0;
  const placeRow = (row: readonly ExpandableGridItem[]) => {
    row.forEach((item, column) => {
      frames[item.id] = { x: column * (tile + space), y, width: tile, height: tile };
    });
    y += tile + space;
  };
  for (let start = 0; start < items.length; start += count) {
    const row = items.slice(start, start + count);
    const open = row.filter((item) => item.open);
    for (const item of open) {
      const height = Math.max(0, item.expandedHeight ?? tile);
      frames[item.id] = { x: 0, y, width: span, height };
      y += height + space;
    }
    const closed = open.length ? row.filter((item) => !item.open) : row;
    if (closed.length) placeRow(closed);
  }
  return { tile, height: items.length ? Math.max(0, y - space) : 0, frames };
}

/**
 * Group layout state: measures the group's width, keeps each open card's measured height and
 * returns the frames. `epoch` changes when the width changes, so frames jump to their new slots on
 * rotation or resize instead of springing there. An open card holds its slot until its details
 * have been measured once, so it moves straight to its final size instead of changing course.
 */
export function useExpandableGrid({
  columns,
  gap,
  items,
}: {
  columns: number;
  gap: number;
  items: readonly { id: string; open: boolean }[];
}) {
  const [size, setSize] = useState({ width: 0, epoch: 0 });
  const [heights, setHeights] = useState<Record<string, number>>({});
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width;
    setSize((previous) =>
      Math.abs(previous.width - width) < 0.5 ? previous : { width, epoch: previous.epoch + 1 },
    );
  }, []);
  const reportHeight = useCallback((id: string, height: number) => {
    setHeights((previous) =>
      previous[id] !== undefined && Math.abs(previous[id] - height) < 0.5
        ? previous
        : { ...previous, [id]: height },
    );
  }, []);
  const placed = items.map((item) => ({
    id: item.id,
    open: item.open && heights[item.id] !== undefined,
    expandedHeight: heights[item.id],
  }));
  // A few arithmetic steps per card, so it runs every render; cells only animate when a number moves.
  const layout = layoutExpandableGrid({ width: size.width, columns, gap, items: placed });
  const shown = new Set(placed.filter((item) => item.open).map((item) => item.id));
  return {
    ...layout,
    width: size.width,
    epoch: size.epoch,
    /** Whether a card is open in the layout: open and measured. */
    isShown: (id: string) => shown.has(id),
    onLayout,
    reportHeight,
  };
}

type Spring = ReturnType<typeof useMotion>['spring'];

/** A number that springs to each new target, or jumps there when `epoch` changes. */
function useSpringTo(target: number, epoch: number, spring: Spring) {
  const value = useSharedValue(target);
  const seen = useRef(epoch);
  useEffect(() => {
    const jump = seen.current !== epoch;
    seen.current = epoch;
    value.set(jump ? target : withSpring(target, spring));
  }, [target, epoch, spring, value]);
  return value;
}

/** Animated position and size for one grid cell. In right-to-left layouts x mirrors. */
export function useExpandableFrame(
  frame: ExpandableGridFrame,
  epoch: number,
  motion?: MotionOverride,
) {
  const { spring } = useMotion('layout', motion);
  const x = useSpringTo(frame.x, epoch, spring);
  const y = useSpringTo(frame.y, epoch, spring);
  const width = useSpringTo(frame.width, epoch, spring);
  const height = useSpringTo(frame.height, epoch, spring);
  const rtl = I18nManager.isRTL;
  return useAnimatedStyle(() => ({
    width: width.get(),
    height: height.get(),
    // Cells sit at `start: 0`, so a positive offset moves toward the end edge in both directions.
    transform: [{ translateX: rtl ? -x.get() : x.get() }, { translateY: y.get() }],
  }));
}

/** Animated height for the group, so content under it glides with the cards. */
export function useExpandableGroupHeight(height: number, epoch: number, motion?: MotionOverride) {
  const { spring } = useMotion('layout', motion);
  const value = useSpringTo(height, epoch, spring);
  return useAnimatedStyle(() => ({ height: value.get() }));
}

/** The tile is gone by halfway, so the two layouts never read as one muddle. */
function fadeOut(progress: SharedValue<number>) {
  'worklet';
  return Math.max(0, Math.min(1, 1 - progress.get() * 2));
}
/** The details arrive once the card has room for them. */
function fadeIn(progress: SharedValue<number>) {
  'worklet';
  return Math.max(0, Math.min(1, (progress.get() - 0.35) / 0.65));
}

/**
 * One card's motion: the content cross-fade, the chevron turn and the press scale. Details mount
 * as soon as the card opens (so they can be measured), cross-fade in once the card is `shown` in
 * the layout, and unmount after they have faded out on close.
 */
export function useExpandableCardMotion({
  open,
  shown = open,
  disabled,
  motion: override,
}: {
  open: boolean;
  /** Open in the layout, so the frame is moving to its open size. @default open */
  shown?: boolean;
  disabled?: boolean;
  motion?: MotionOverride;
}) {
  const layout = useMotion('layout', override);
  const toggle = useMotion('toggle', override);
  const press = useMotion('press', override);
  const progress = useSharedValue(shown ? 1 : 0);
  const turn = useSharedValue(shown ? 1 : 0);
  const scale = useSharedValue(1);
  const [previous, setPrevious] = useState(open);
  const [closing, setClosing] = useState(false);
  if (previous !== open) {
    setPrevious(open);
    setClosing(!open);
  }
  const visible = open && shown;
  useEffect(() => {
    // Runs on `open` too: closing before the card was ever shown still unmounts the details.
    progress.set(
      withSpring(visible ? 1 : 0, layout.spring, (finished) => {
        if (finished && !open) scheduleOnRN(setClosing, false);
      }),
    );
    turn.set(withSpring(visible ? 1 : 0, toggle.spring));
  }, [open, visible, layout.spring, toggle.spring, progress, turn]);
  useEffect(() => {
    if (disabled || open || press.reduced) scale.set(1);
  }, [disabled, open, press.reduced, scale]);
  const tileStyle = useAnimatedStyle(() => ({ opacity: fadeOut(progress) }));
  const detailsStyle = useAnimatedStyle(() => ({ opacity: fadeIn(progress) }));
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.get() * 180}deg` }],
  }));
  const surfaceStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return {
    /** Mount the details: while open and while they fade out. */
    showDetails: open || closing,
    tileStyle,
    detailsStyle,
    chevronStyle,
    surfaceStyle,
    /** Only a collapsed tile presses in; an open card is too large to scale. */
    pressIn: () => {
      if (!disabled && !open) scale.set(withSpring(press.pressScale, press.spring));
    },
    pressOut: () => scale.set(withSpring(1, press.spring)),
  };
}
