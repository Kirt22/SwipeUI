// swipeui:expandable-card@2.3.0
import { useThemeSurface } from '@/components/swipeui/lib/theme';
import { Children, createContext, isValidElement, useContext, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { cva } from 'class-variance-authority';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { Text } from '@/components/swipeui/ui/text';
import {
  useExpandableCardMotion,
  useExpandableFrame,
  useExpandableGrid,
  useExpandableGroupHeight,
  useExpandableTileText,
} from '@/components/swipeui/card/use-expandable-grid';
import type { ExpandableGridFrame } from '@/components/swipeui/card/use-expandable-grid';

export type ExpandableCardSurface = 'raised' | 'outline' | 'filled';

export const expandableCardVariants = cva('flex-1 rounded-sheet bg-card', {
  variants: {
    surface: {
      raised: 'border border-border/50 shadow-raised',
      outline: 'border border-border',
      filled: 'bg-muted',
    },
  },
  defaultVariants: { surface: 'raised' },
});

export type ExpandableCardProps = {
  /**
   * Identity inside a group, reported by `onValueChange`. Falls back to the element's `key`, then
   * its position. @default the key or index
   */
  id?: string;
  /**
   * The topic. Shown on the tile and at the top of the open card, and read first. On a tile it
   * takes two lines where they fit, and otherwise one line that shrinks to fit.
   */
  title: string;
  /**
   * Supporting text under the title: up to two lines on the tile, as many as its square has room
   * for (none on a tile too small to hold it), and three when open.
   */
  description?: string;
  /** Icon or artwork at the top start, on the tile and on the open card. @default undefined */
  leading?: ReactNode;
  /**
   * Replaces the tile's built-in leading, title and description layout. The title still labels the
   * card for screen readers. @default undefined
   */
  tile?: ReactNode;
  /** The details, shown under the title once the card is open. Unmounted while closed. */
  children?: ReactNode;
  /** Controlled open state. */
  expanded?: boolean;
  /** Initial open state when uncontrolled. In a single-mode group only the first one opens. @default false */
  defaultExpanded?: boolean;
  /** Called with the new open state, also when a single-mode group closes this card. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Show the chevron at the top end, which turns over as the card opens. @default true */
  chevron?: boolean;
  /** Surface treatment. `raised` adds the deep layered shadow and a hairline. @default 'raised' */
  surface?: ExpandableCardSurface;
  /** Decorative replacement for the card fill. It receives the card’s bounds. @default undefined */
  surfaceBackground?: ReactElement;
  /** Prevent opening and closing, and dim the card. @default false */
  disabled?: boolean;
  /** Impact feedback on toggle. @default the group's setting, then true */
  haptics?: boolean;
  /** Layout, chevron and press character. @default the group's, then the app's feel */
  motion?: MotionOverride;
  /** What a screen reader announces for the toggle. @default the title and description, joined */
  accessibilityLabel?: string;
  /** Describes the result of toggling, such as "Shows the sleep breakdown". */
  accessibilityHint?: string;
  /** Classes merged over the card surface. */
  className?: string;
  /** Native style escape hatch for the card surface. */
  style?: StyleProp<ViewStyle>;
  /** Surface identifier; the tile, header and details get `-tile`, `-header` and `-details`. */
  testID?: string;
};

export type ExpandableCardGroupProps = {
  /** `ExpandableCard` elements, in reading order. */
  children: ReactNode;
  /**
   * Most tiles per row. A narrow group drops a column, so no tile is narrower than
   * `minTileWidth`. @default 2
   */
  columns?: number;
  /**
   * Narrowest a tile may be, in points at the default text size; it grows with the user's text
   * size, up to the text limit. Pass 0 to keep `columns` at any width. @default 100
   */
  minTileWidth?: number;
  /** Space between tiles and rows, in points. @default 12 */
  gap?: number;
  /** One card open at a time: opening a card closes the others. @default true */
  single?: boolean;
  /** Controlled ids of the open cards. A card's own `expanded` prop wins over this. */
  value?: readonly string[];
  /** Initial open ids when uncontrolled. @default the cards with `defaultExpanded` */
  defaultValue?: readonly string[];
  /** Called with the open ids, in reading order, after each toggle. */
  onValueChange?: (value: readonly string[]) => void;
  /** Impact feedback on toggle, for every card that doesn't set its own. @default true */
  haptics?: boolean;
  /** Layout character for every card that doesn't set its own. @default the app's feel */
  motion?: MotionOverride;
  /** Classes merged over the grid container. */
  className?: string;
  /** Native style escape hatch for the grid container. */
  style?: StyleProp<ViewStyle>;
  /** Container identifier. */
  testID?: string;
};

type CellContext = {
  open: boolean;
  /** Open in the layout: measured, so the frame is moving to its open size. */
  shown: boolean;
  tile: number;
  width: number;
  toggle: (next: boolean) => void;
  reportHeight: (height: number) => void;
  haptics?: boolean;
  motion?: MotionOverride;
};
const ExpandableCellContext = createContext<CellContext | null>(null);

function Chevron() {
  const color = useCSSVariable('--color-muted-foreground');
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" accessible={false}>
      <Path
        d="M5.5 9L12 15.5L18.5 9"
        fill="none"
        stroke={String(color)}
        strokeWidth={2.25}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** Hidden from touch and screen readers while invisible. */
function hiddenProps(hidden: boolean) {
  return {
    pointerEvents: hidden ? ('none' as const) : ('auto' as const),
    accessibilityElementsHidden: hidden,
    importantForAccessibility: hidden ? ('no-hide-descendants' as const) : ('auto' as const),
  };
}

function CardBody({
  cell,
  title,
  description,
  leading,
  tile,
  children,
  chevron = true,
  surface = 'raised',
  surfaceBackground,
  disabled,
  haptics,
  motion: override,
  accessibilityLabel,
  accessibilityHint,
  className,
  style,
  testID,
}: ExpandableCardProps & { cell: CellContext }) {
  const glass = useThemeSurface('card', 'rounded-sheet');
  const fill = surfaceBackground ?? glass;
  const customFill = fill != null && !disabled;
  const { open } = cell;
  const motion = override ?? cell.motion;
  const feedback = useHaptics(haptics ?? cell.haptics ?? true);
  const animation = useExpandableCardMotion({ open, shown: cell.shown, disabled, motion });
  const text = useExpandableTileText({ tile: cell.tile, title });
  const label = accessibilityLabel ?? [title, description].filter(Boolean).join(', ');
  const toggle = () => {
    if (disabled) return;
    feedback.impact();
    cell.toggle(!open);
  };
  const toggleProps = {
    accessibilityRole: 'button' as const,
    accessibilityLabel: label,
    accessibilityHint,
    accessibilityState: { expanded: open, disabled: Boolean(disabled) },
    disabled,
    onPress: toggle,
  };
  return (
    <Animated.View
      className={cn(
        expandableCardVariants({ surface: customFill ? null : surface }),
        customFill && 'bg-transparent',
        disabled && 'opacity-50',
        className,
      )}
      style={[animation.surfaceStyle, style]}
      testID={testID}
    >
      {customFill ? (
        <View
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className={cn('absolute inset-0 overflow-hidden', 'rounded-sheet')}
          testID={testID ? `${testID}-background` : undefined}
        >
          {fill}
        </View>
      ) : null}
      <View className="absolute inset-0 overflow-hidden rounded-sheet">
        <Animated.View
          {...hiddenProps(open)}
          className="absolute start-0 top-0"
          style={[{ width: cell.tile, height: cell.tile }, animation.tileStyle]}
        >
          <Pressable
            {...toggleProps}
            onPressIn={animation.pressIn}
            onPressOut={animation.pressOut}
            className="flex-1 justify-between gap-3 p-4"
            testID={testID ? `${testID}-tile` : undefined}
          >
            {tile ?? (
              <>
                <View className="min-h-8 flex-row pe-10" onLayout={text.onLeadingLayout}>
                  {leading}
                </View>
                <View className="gap-1">
                  <Text
                    className="text-headline font-semibold"
                    numberOfLines={text.titleLines}
                    adjustsFontSizeToFit={text.titleLines === 1}
                    minimumFontScale={0.75}
                    onLayout={text.onTitleLayout}
                  >
                    {title}
                  </Text>
                  {description && text.descriptionLines > 0 ? (
                    <Text
                      className="text-subheadline text-muted-foreground"
                      numberOfLines={text.descriptionLines}
                    >
                      {description}
                    </Text>
                  ) : null}
                </View>
              </>
            )}
          </Pressable>
        </Animated.View>
        {animation.showDetails ? (
          <Animated.View
            {...hiddenProps(!open)}
            className="absolute start-0 top-0 gap-4 p-4"
            style={[{ width: cell.width }, animation.detailsStyle]}
            onLayout={(event) => cell.reportHeight(event.nativeEvent.layout.height)}
            testID={testID ? `${testID}-details` : undefined}
          >
            <Pressable
              {...toggleProps}
              className="min-h-11 flex-row items-start gap-3 pe-10"
              testID={testID ? `${testID}-header` : undefined}
            >
              {leading != null ? <View>{leading}</View> : null}
              <View className="min-w-0 flex-1 gap-1 pt-1">
                <Text className="font-display text-title-3 font-semibold" numberOfLines={2}>
                  {title}
                </Text>
                {description ? (
                  <Text className="text-callout text-muted-foreground" numberOfLines={3}>
                    {description}
                  </Text>
                ) : null}
              </View>
            </Pressable>
            {children}
          </Animated.View>
        ) : null}
        {chevron ? (
          // A full-size row that pushes the chevron to the end edge, in either direction.
          <View
            {...hiddenProps(true)}
            className="absolute inset-0 flex-row items-start justify-end p-4"
          >
            <Animated.View
              className="size-8 items-center justify-center rounded-full bg-secondary"
              style={animation.chevronStyle}
            >
              <Chevron />
            </Animated.View>
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

/**
 * A square tile that opens into a full-width card with its details. Inside an
 * `ExpandableCardGroup` it shares a grid with other cards; on its own it is a half-width tile.
 *
 * @example
 * <ExpandableCard title="Sleep" description="7 h 40 min" leading={<MoonIcon />}>
 *   <SleepStages />
 * </ExpandableCard>
 */
export function ExpandableCard(props: ExpandableCardProps) {
  const cell = useContext(ExpandableCellContext);
  if (cell) return <CardBody {...props} cell={cell} />;
  return (
    <ExpandableCardGroup>
      <ExpandableCard {...props} />
    </ExpandableCardGroup>
  );
}

function GridCell({
  frame,
  epoch,
  raised,
  motion,
  children,
}: {
  frame: ExpandableGridFrame;
  epoch: number;
  raised: boolean;
  motion?: MotionOverride;
  children: ReactNode;
}) {
  const style = useExpandableFrame(frame, epoch, motion);
  return (
    <Animated.View className="absolute start-0 top-0" style={[style, { zIndex: raised ? 1 : 0 }]}>
      {children}
    </Animated.View>
  );
}

function identity(element: ReactElement<ExpandableCardProps>, index: number) {
  if (element.props.id) return element.props.id;
  return element.key == null ? String(index) : String(element.key).replace(/^\.\$/, '');
}

/**
 * Lays `ExpandableCard`s out as a grid of square tiles, as many per row as `columns` allows and
 * the width can hold. An open card moves to the start of its row and spans the full width; its
 * row-mates reflow under it, and everything returns to its slot when it closes. Frames and the
 * group's height spring with the layout motion.
 *
 * @example
 * <ExpandableCardGroup columns={2}>
 *   <ExpandableCard id="sleep" title="Sleep" description="7 h 40 min">…</ExpandableCard>
 *   <ExpandableCard id="steps" title="Steps" description="8,214">…</ExpandableCard>
 * </ExpandableCardGroup>
 */
export function ExpandableCardGroup({
  children,
  columns = 2,
  minTileWidth = 100,
  gap = 12,
  single = true,
  value,
  defaultValue,
  onValueChange,
  haptics,
  motion,
  className,
  style,
  testID,
}: ExpandableCardGroupProps) {
  const entries = Children.toArray(children)
    .filter((child): child is ReactElement<ExpandableCardProps> => isValidElement(child))
    .map((element, index) => ({ element, id: identity(element, index) }));
  if (new Set(entries.map((entry) => entry.id)).size !== entries.length)
    throw new RangeError('ExpandableCardGroup requires a unique id or key for every card.');
  const seeded = entries
    .filter((entry) => entry.element.props.defaultExpanded)
    .map((entry) => entry.id);
  const [openIds, setOpenIds] = useControllableState<readonly string[]>({
    value,
    defaultValue: defaultValue ?? (single ? seeded.slice(0, 1) : seeded),
    onChange: onValueChange,
  });
  const [lastToggled, setLastToggled] = useState<string>();
  const isOpen = (entry: (typeof entries)[number]) =>
    entry.element.props.expanded ?? openIds.includes(entry.id);
  const grid = useExpandableGrid({
    columns,
    gap,
    minTile: minTileWidth,
    items: entries.map((entry) => ({ id: entry.id, open: isOpen(entry) })),
  });
  const heightStyle = useExpandableGroupHeight(grid.height, grid.epoch, motion);

  const toggle = (id: string, next: boolean) => {
    const current = new Set(entries.filter(isOpen).map((entry) => entry.id));
    if (next && single) current.clear();
    if (next) current.add(id);
    else current.delete(id);
    for (const entry of entries)
      if (isOpen(entry) !== current.has(entry.id))
        entry.element.props.onExpandedChange?.(current.has(entry.id));
    setLastToggled(id);
    setOpenIds(entries.filter((entry) => current.has(entry.id)).map((entry) => entry.id));
  };

  return (
    <Animated.View
      onLayout={grid.onLayout}
      className={cn('w-full', className)}
      style={[heightStyle, style]}
      testID={testID}
    >
      {entries.map((entry) => {
        const open = isOpen(entry);
        const frame = grid.frames[entry.id] ?? { x: 0, y: 0, width: 0, height: 0 };
        return (
          <GridCell
            key={entry.id}
            frame={frame}
            epoch={grid.epoch}
            raised={open || lastToggled === entry.id}
            motion={entry.element.props.motion ?? motion}
          >
            <ExpandableCellContext.Provider
              value={{
                open,
                shown: grid.isShown(entry.id),
                tile: grid.tile,
                width: grid.width,
                toggle: (next) => toggle(entry.id, next),
                reportHeight: (height) => grid.reportHeight(entry.id, height),
                haptics,
                motion,
              }}
            >
              {entry.element}
            </ExpandableCellContext.Provider>
          </GridCell>
        );
      })}
    </Animated.View>
  );
}
