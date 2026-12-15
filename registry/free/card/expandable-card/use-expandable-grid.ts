// swipeui:expandable-card@2.3.0
import { useCallback, useEffect, useRef, useState } from 'react';
import { I18nManager, useWindowDimensions } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { textScale } from '@/components/swipeui/lib/tokens';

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
  /** Tiles per row in use: `columns`, less any dropped to keep `minTile`. */
  columns: number;
  /** Side of a collapsed square tile. */
  tile: number;
  /** Height the grid needs for every frame. */
  height: number;
  /** Frames keyed by item id. */
  frames: Record<string, ExpandableGridFrame>;
};

/**
 * Pure grid layout. Cards fill rows of up to `columns` square tiles; a column is dropped while a
 * tile would be narrower than `minTile`. An open card moves to the start of its row and takes the
 * full width; its row-mates reflow, in order, into a row under it. Other rows keep their columns
 * and only shift down, so closing a card returns everything to its slot.
 */
export function layoutExpandableGrid({
  width,
  columns,
  gap,
  minTile = 0,
  items,
}: {
  width: number;
  columns: number;
  gap: number;
  /** Narrowest a tile may be before the grid drops a column. @default 0 */
  minTile?: number;
  items: readonly ExpandableGridItem[];
}): ExpandableGridLayout {
  const span = Number.isFinite(width) ? Math.max(0, width) : 0;
  const most = Number.isFinite(columns) ? Math.max(1, Math.floor(columns)) : 1;
  const space = Number.isFinite(gap) ? Math.max(0, gap) : 0;
  const least = Number.isFinite(minTile) ? Math.max(0, minTile) : 0;
  const side = (n: number) => Math.max(0, (span - space * (n - 1)) / n);
  let count = most;
  // Unmeasured (zero width) keeps the asked-for columns, so the first frame doesn't reshuffle.
  while (span > 0 && count > 1 && side(count) < least) count -= 1;
  const tile = side(count);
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
  return { columns: count, tile, height: items.length ? Math.max(0, y - space) : 0, frames };
}

/** The tile's metrics in points at the default text size. They mirror the tile's classes. */
const TILE = {
  /** `p-4`. */
  padding: 16,
  /** `min-h-8`: the leading row, and the chevron beside it. */
  leading: 32,
  /** `gap-3` between the leading row and the text. */
  gap: 12,
  /** `gap-1` between the title and the description. */
  textGap: 4,
  /** The least room kept under the text; the rest of the bottom padding may be used. */
  foot: 7,
  /** `text-headline` and `text-subheadline`. */
  title: 17,
  description: 15,
  /** A line's height, and a semibold letter's average width, as a share of the font size. */
  line: 1.2,
  letter: 0.62,
} as const;

export type ExpandableTileText = {
  /** Most lines the title may take. One line shrinks to fit rather than break a word. */
  titleLines: 1 | 2;
  /** Lines the description may take; 0 leaves it out. */
  descriptionLines: 0 | 1 | 2;
};

/**
 * Pure text budget for a collapsed tile, which is a fixed square and so can't grow with its text.
 * The title takes two lines only where its longest word fits a line and the tile has the room;
 * otherwise it is one line that shrinks to fit. The description gets the lines left under the
 * title, up to two, or none.
 */
export function fitExpandableTileText({
  tile,
  title,
  scale = 1,
  leadingHeight = 0,
  titleHeight = 0,
}: {
  /** Side of the tile. */
  tile: number;
  /** The title, to find its longest word. */
  title: string;
  /** The text scale, held to the text limit. @default 1 */
  scale?: number;
  /** Measured height of the leading row. @default the row's minimum */
  leadingHeight?: number;
  /** Measured height of the title, to count the lines it took. @default one line */
  titleHeight?: number;
}): ExpandableTileText {
  const factor = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const side = Number.isFinite(tile) ? Math.max(0, tile) : 0;
  const titleLine = TILE.title * TILE.line * factor;
  const descriptionLine = TILE.description * TILE.line * factor;
  const room =
    side - TILE.padding - Math.max(TILE.leading, leadingHeight || 0) - TILE.gap - TILE.foot;
  const longest = title.split(/\s+/).reduce((most, word) => Math.max(most, [...word].length), 0);
  const wordFits = longest * TILE.letter * TILE.title * factor <= side - TILE.padding * 2;
  const titleLines = wordFits && room >= titleLine * 2 ? 2 : 1;
  const taken = titleLines === 2 && titleHeight > titleLine * 1.5 ? 2 : 1;
  const left = room - taken * titleLine - TILE.textGap;
  const lines = Math.max(0, Math.min(2, Math.floor(left / descriptionLine)));
  return { titleLines, descriptionLines: lines as 0 | 1 | 2 };
}

/**
 * One tile's text budget, kept current: it follows the tile's size, the text size setting and the
 * measured heights of the leading row and the title. Attach the two layout handlers.
 */
export function useExpandableTileText({ tile, title }: { tile: number; title: string }) {
  const scale = textScale(useWindowDimensions().fontScale);
  const [leadingHeight, setLeadingHeight] = useState(0);
  const [titleHeight, setTitleHeight] = useState(0);
  const measure = (set: typeof setLeadingHeight) => (event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    set((previous) => (Math.abs(previous - height) < 0.5 ? previous : height));
  };
  return {
    ...fitExpandableTileText({ tile, title, scale, leadingHeight, titleHeight }),
    onLeadingLayout: measure(setLeadingHeight),
    onTitleLayout: measure(setTitleHeight),
  };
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
  minTile = 0,
  items,
}: {
  columns: number;
  gap: number;
  /** Narrowest a tile may be, in points at the default text size; it grows with the text size. */
  minTile?: number;
  items: readonly { id: string; open: boolean }[];
}) {
  const scale = Math.max(1, textScale(useWindowDimensions().fontScale));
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
  const layout = layoutExpandableGrid({
    width: size.width,
    columns,
    gap,
    minTile: minTile * scale,
    items: placed,
  });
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
