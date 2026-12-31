// swipeui:top-tabs@1.1.4
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentRef, ReactNode } from 'react';
import { I18nManager, ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { cn } from '@/components/swipeui/lib/cn';
import { readsOn } from '@/components/swipeui/lib/reads-on';
import { Badge } from '@/components/swipeui/ui/badge';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { tabAccessibilityLabel, useTabColors } from '@/components/swipeui/tab-bar/use-tab-bar';
import type { TabBarMessages } from '@/components/swipeui/tab-bar/use-tab-bar';
import { tabBadgeText } from '@/components/swipeui/tab-bar/tab-bar-icon';

const ICON_SIZE = 18;

/** What a tab's `icon` receives. */
export type TopTabIconProps = { focused: boolean; color: string; size: number };

export type TopTab = {
  /** Stable, unique identifier for the tab. */
  value: string;
  /** The visible, one-line label. */
  label: string;
  /** The page shown while this tab is selected. */
  content: ReactNode;
  /** Draws an icon before the label, in the tab colours. */
  icon?: (props: TopTabIconProps) => ReactNode;
  /** A count or short text after the label. Counts above 99 show as "99+". */
  badge?: number | string;
  /** Replaces the spoken name. By default the label, then the badge. */
  accessibilityLabel?: string;
};

export type TopTabsProps = {
  /** Stable unique destinations, in logical reading order. */
  tabs: readonly TopTab[];
  /** The selected tab's value, for controlled use. */
  value?: string;
  /**
   * The tab selected first when uncontrolled.
   * @default the first tab
   */
  defaultValue?: string;
  /** Called with the next value when a tab is pressed or a page swipe lands. */
  onValueChange?: (value: string) => void;
  /**
   * The mark on the selected tab: a line under it, or a soft capsule behind it.
   * @default 'underline'
   */
  indicator?: 'underline' | 'pill';
  /**
   * `scroll` sizes each tab to its label and lets the strip scroll; `equal` shares the width between the tabs.
   * @default 'scroll'
   */
  fit?: 'scroll' | 'equal';
  /**
   * Mounts a page the first time its tab is selected, instead of mounting every page at once.
   * @default false
   */
  lazy?: boolean;
  /**
   * Lets people swipe between pages. Tabs can always be pressed.
   * @default true
   */
  swipeEnabled?: boolean;
  /**
   * Turns off pressing and swiping.
   * @default false
   */
  disabled?: boolean;
  /**
   * Plays a selection tick when the tab changes.
   * @default true
   */
  haptics?: boolean;
  /** Replaces the built-in spoken wording, such as "Active, 2 new". */
  messages?: TabBarMessages;
  /** Local motion feel or spring override. @default the app feel */
  motion?: MotionOverride;
  /** Classes merged over the container. */
  className?: string;
  /** Style escape hatch for the container. */
  style?: StyleProp<ViewStyle>;
  /** The container gets `testID`, each tab `${testID}-${value}`, the label strip `${testID}-strip`, the pager `${testID}-pages` and the indicator `${testID}-indicator`. */
  testID?: string;
};

/**
 * Tabs for sections inside one screen: a label strip with an indicator that
 * follows the page as it is swiped, over horizontal pages. Selection survives
 * a resize and mirrors in right-to-left layouts.
 *
 * @example
 * <TopTabs
 *   fit="equal"
 *   tabs={[
 *     { value: 'active', label: 'Active', badge: 2, content: <ActiveOrders /> },
 *     { value: 'past', label: 'Past', content: <PastOrders /> },
 *   ]}
 * />
 */
export function TopTabs({
  tabs,
  value,
  defaultValue,
  onValueChange,
  indicator = 'underline',
  fit = 'scroll',
  lazy = false,
  swipeEnabled = true,
  disabled = false,
  haptics = true,
  messages,
  motion,
  className,
  style,
  testID,
}: TopTabsProps) {
  const [selected, setSelected] = useControllableState<string | undefined>({
    value,
    defaultValue: defaultValue ?? tabs[0]?.value,
    onChange: (next) => {
      if (next !== undefined) onValueChange?.(next);
    },
  });
  const selectedValue = tabs.some((tab) => tab.value === selected) ? selected : tabs[0]?.value;
  const feedback = useHaptics(haptics);
  const colors = useTabColors();
  const [accent, onAccent, background] = useCSSVariable([
    '--color-accent',
    '--color-accent-foreground',
    '--color-background',
  ]).map(String);
  const { reduced } = useMotion('select', motion);
  const [width, setWidth] = useState(0);
  const [revision, setRevision] = useState(0);
  const [visited, setVisited] = useState<ReadonlySet<string>>(
    () => new Set(selectedValue === undefined ? [] : [selectedValue]),
  );
  if (selectedValue !== undefined && !visited.has(selectedValue))
    setVisited(new Set(visited).add(selectedValue));
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const pages = useRef<ComponentRef<typeof ScrollView>>(null);
  // Only a finger's swipe may change the tab. The pager's own animated scroll also ends with a momentum event.
  const dragging = useRef(false);
  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const physical = useMemo(() => (I18nManager.isRTL ? [...tabs].reverse() : tabs), [tabs]);
  const index = Math.max(
    0,
    physical.findIndex((tab) => tab.value === selectedValue),
  );
  const offset = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => offset.set(event.contentOffset.x),
  });
  useEffect(() => {
    if (width > 0) pages.current?.scrollTo({ x: index * width, animated: !reduced });
    const box = physical[index] ? layouts[physical[index]?.value ?? ''] : undefined;
    if (box) strip.current?.scrollTo({ x: Math.max(0, box.x - 16), animated: !reduced });
  }, [width, index, reduced, layouts, physical, revision]);
  const boxes = physical.map((tab) => layouts[tab.value]);
  const boxCount = boxes.length;
  const indicatorStyle = useAnimatedStyle(() => {
    const fraction = width > 0 ? Math.max(0, Math.min(boxCount - 1, offset.get() / width)) : index;
    const left = Math.floor(fraction);
    const right = Math.min(boxCount - 1, left + 1);
    const a = boxes[left];
    const b = boxes[right] ?? a;
    const t = fraction - left;
    return {
      width: a && b ? a.width + (b.width - a.width) * t : 0,
      transform: [{ translateX: a && b ? a.x + (b.x - a.x) * t : 0 }],
    };
  });
  const select = (next: string) => {
    if (disabled || next === selectedValue) return;
    feedback.selection();
    setSelected(next);
  };
  if (new Set(tabs.map((tab) => tab.value)).size !== tabs.length)
    throw new RangeError('TopTabs requires unique values.');
  const pill = indicator === 'pill';
  const equal = fit === 'equal';
  // On a strong accent the chosen icon follows its label's colour.
  const activeIcon =
    pill && onAccent && !readsOn(colors.active, accent ?? '', 3, background)
      ? onAccent
      : colors.active;
  const mark = (
    <Animated.View
      pointerEvents="none"
      testID={testID ? `${testID}-indicator` : undefined}
      className={cn(
        'absolute left-0',
        pill ? 'inset-y-1.5 rounded-control bg-accent' : 'bottom-0 h-0.5 bg-tab-active',
      )}
      style={indicatorStyle}
    />
  );
  return (
    <View
      className={cn('min-w-0', className)}
      style={style}
      testID={testID}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <ScrollView
        ref={strip}
        horizontal
        scrollEnabled={!equal}
        showsHorizontalScrollIndicator={false}
        // A horizontal ScrollView grows by default; in a full-height TopTabs only the pages should.
        style={{ flexGrow: 0 }}
        testID={testID ? `${testID}-strip` : undefined}
        contentContainerStyle={{
          direction: 'ltr',
          flexDirection: 'row',
          minWidth: equal ? '100%' : undefined,
        }}
      >
        <View
          accessibilityRole="tablist"
          className={cn('flex-row', equal && 'flex-1')}
          style={{ direction: 'ltr' }}
        >
          {pill ? mark : null}
          {physical.map((tab) => {
            const focused = tab.value === selectedValue;
            const color = focused ? activeIcon : colors.inactive;
            return (
              <Pressable
                key={tab.value}
                accessibilityRole="tab"
                accessibilityLabel={
                  tab.accessibilityLabel ?? tabAccessibilityLabel(tab.label, tab.badge, messages)
                }
                accessibilityState={{ selected: focused, disabled }}
                disabled={disabled}
                haptics={false}
                motion={motion}
                onPress={() => select(tab.value)}
                onLayout={(event) => {
                  const { x, width: boxWidth } = event.nativeEvent.layout;
                  setLayouts((previous) =>
                    previous[tab.value]?.x === x && previous[tab.value]?.width === boxWidth
                      ? previous
                      : { ...previous, [tab.value]: { x, width: boxWidth } },
                  );
                }}
                testID={testID ? `${testID}-${tab.value}` : undefined}
                className={cn(
                  'min-h-11 flex-row items-center justify-center gap-1.5 px-4 py-3',
                  equal && 'flex-1 px-2',
                )}
              >
                {tab.icon?.({ focused, color, size: ICON_SIZE })}
                <Text
                  numberOfLines={1}
                  className={cn(
                    'shrink',
                    focused
                      ? cn('font-semibold', pill ? 'text-accent-foreground' : 'text-tab-active')
                      : 'text-tab-inactive',
                  )}
                >
                  {tab.label}
                </Text>
                {tab.badge !== undefined && tab.badge !== '' ? (
                  <Badge
                    variant="destructive"
                    textTone="light"
                    className="h-5 min-w-5 justify-center self-center rounded-full px-1.5 py-0"
                  >
                    {tabBadgeText(tab.badge)}
                  </Badge>
                ) : null}
              </Pressable>
            );
          })}
          {pill ? null : mark}
        </View>
      </ScrollView>
      <Animated.ScrollView
        ref={pages}
        horizontal
        pagingEnabled
        scrollEnabled={swipeEnabled && !disabled}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        testID={testID ? `${testID}-pages` : undefined}
        style={{ direction: 'ltr' }}
        contentContainerStyle={{ direction: 'ltr', flexDirection: 'row' }}
        onScrollBeginDrag={() => {
          dragging.current = true;
        }}
        onMomentumScrollEnd={(event) => {
          if (width <= 0 || !dragging.current) return;
          dragging.current = false;
          const next =
            physical[
              Math.max(
                0,
                Math.min(
                  physical.length - 1,
                  Math.round(event.nativeEvent.contentOffset.x / width),
                ),
              )
            ];
          if (next) select(next.value);
          setRevision((current) => current + 1);
        }}
      >
        {physical.map((tab) => (
          <View
            key={tab.value}
            style={{ width, direction: I18nManager.isRTL ? 'rtl' : 'ltr' }}
            accessibilityElementsHidden={tab.value !== selectedValue}
            importantForAccessibility={tab.value === selectedValue ? 'auto' : 'no-hide-descendants'}
          >
            {!lazy || visited.has(tab.value) ? tab.content : null}
          </View>
        ))}
      </Animated.ScrollView>
    </View>
  );
}
