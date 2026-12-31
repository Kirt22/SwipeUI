// swipeui:week-strip@2.2.0
import { I18nManager, Platform, View } from 'react-native';
import type { ReactNode } from 'react';
import { usePageStyle } from '@/components/swipeui/ui/use-calendar-month';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { Button } from '@/components/swipeui/ui/button';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { addDays, dayKey, isSameDay } from '@/components/swipeui/lib/date-utils';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useSelectionHighlightStyle } from '@/components/swipeui/lib/selection-core';
import type {
  ItemFrame,
  SelectionHaptics,
  SelectionHighlightValues,
} from '@/components/swipeui/lib/selection-core';
import type { CalendarMarkerTone, CalendarMessages } from '@/components/swipeui/ui/calendar';
import { useWeekStrip } from '@/components/swipeui/ui/use-week-strip';
export type WeekStripProps = {
  /** Controlled selected local day. */
  value?: Date;
  /** Initial selected day. @default today */
  defaultValue?: Date;
  /** Reports a selected day; week navigation selects its same weekday. */
  onValueChange?: (value: Date) => void;
  /** Earliest allowed day. */
  minDate?: Date;
  /** Latest allowed day. */
  maxDate?: Date;
  /** Calendar-compatible first weekday; Monday by default. */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 'locale';
  /** Marker dots under each date. */
  markers?: (date: Date) => readonly CalendarMarkerTone[] | undefined;
  /**
   * The chosen day's look: `tinted`, a soft wash of the primary colour with primary text, or
   * `solid`, a primary box with `primary-foreground` text and dots.
   * @default 'tinted'
   */
  selectedVariant?: 'tinted' | 'solid';
  /** Show Today when its week is off-screen. @default true */
  showTodayPill?: boolean;
  /**
   * Paging to another week selects its same weekday. Turn it off to browse instead: a swipe or the
   * week buttons only change the week in view, the selected day and `onValueChange` stay put, and
   * the selected day's box shows only in its own week. A new `value` in another week still brings
   * that week into view.
   * @default true
   */
  selectOnPage?: boolean;
  /** The first day of the week in view, when a swipe or a week button pages while `selectOnPage` is off. */
  onWeekChange?: (weekStart: Date) => void;
  /**
   * The week's title and the previous and next week buttons above the days. Turn it off for just
   * the days: a swipe pages, and screen readers page with each day's Previous week and Next week
   * actions.
   * @default true
   */
  showHeader?: boolean;
  /** Custom blocked-day rule. */
  isDateDisabled?: (date: Date) => boolean;
  /** Localized calendar labels. */
  messages?: Partial<CalendarMessages>;
  /** 1.x first weekday, Sunday=0. @default 1 */
  firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Label locale. @default device locale */
  locale?: string;
  /** Prevent changes. @default false */
  disabled?: boolean;
  /** Press feedback. @default true */
  haptics?: boolean | SelectionHaptics;
  /** Shared press feel. @default the app feel */
  motion?: MotionOverride;
  /** Root classes. */
  className?: string;
  /** Native layout escape hatch. */
  style?: StyleProp<ViewStyle>;
  /** Root ID; dates append their local key. */
  testID?: string;
};

/** Calendar-language week choices with measured glide and paged swipe navigation. */
export function WeekStrip(props: WeekStripProps) {
  const c = useWeekStrip(props),
    highlight = useSelectionHighlightStyle(c.highlight.values, 'x'),
    solid = props.selectedVariant === 'solid';
  return (
    <GestureDetector gesture={c.gesture}>
      <View className={cn('gap-4', props.className)} style={props.style} testID={props.testID}>
        {props.showHeader !== false ? (
          <View className="flex-row items-center justify-between">
            <Button
              variant="ghost"
              accessibilityLabel="Previous week"
              disabled={!c.canPage(-1)}
              onPress={() => c.move(-7)}
              haptics={false}
            >
              {I18nManager.isRTL ? '›' : '‹'}
            </Button>
            <SlotText
              text={c.formats.title(c.browse ? c.start : c.selected)}
              wrap={false}
              motion={props.motion}
              textClassName="text-subheadline font-semibold text-foreground"
            />
            <Button
              variant="ghost"
              accessibilityLabel="Next week"
              disabled={!c.canPage(1)}
              onPress={() => c.move(7)}
              haptics={false}
            >
              {I18nManager.isRTL ? '‹' : '›'}
            </Button>
          </View>
        ) : null}
        <View
          className="overflow-hidden"
          style={{ direction: 'ltr' }}
          onLayout={(event) => c.setWidth(event.nativeEvent.layout.width)}
          testID={props.testID ? `${props.testID}-viewport` : undefined}
        >
          {[c.pageIndex - 1, c.pageIndex, c.pageIndex + 1].map((page) => {
            const current = page === c.pageIndex;
            const days = c.days.map((date) => addDays(date, (page - c.pageIndex) * 7));
            const face = (date: Date, onFill = false) => (
              <DayFace
                weekday={c.formats.weekdayNarrow(date)}
                day={date.getDate()}
                selected={isSameDay(date, c.selected)}
                today={isSameDay(date, c.today)}
                markers={props.markers?.(date)}
                solid={solid}
                onFill={onFill}
              />
            );
            const boxFrame = c.frames.frames[days.findIndex((d) => isSameDay(d, c.selected))];
            // The same row in the fill's text colour, which only the solid box uncovers.
            const onFill =
              solid && c.width > 0 ? (
                <View
                  className="flex-row"
                  style={{ width: c.width, direction: I18nManager.isRTL ? 'rtl' : 'ltr' }}
                >
                  {days.map((date, i) => (
                    <View
                      key={i}
                      className={cn('min-w-0 flex-1', DAY, !c.allowed(date) && 'opacity-50')}
                    >
                      {face(date, true)}
                    </View>
                  ))}
                </View>
              ) : null;
            return (
              <WeekPage
                key={page}
                page={page}
                current={current}
                position={c.pager.position}
                width={c.width}
              >
                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Week"
                  {...({ onKeyDown: c.keys.onKeyDown } as object)}
                  className="relative flex-1 flex-row"
                  style={{ direction: I18nManager.isRTL ? 'rtl' : 'ltr' }}
                >
                  {solid ? null : c.browse ? (
                    <BrowseBox frame={boxFrame} />
                  ) : current ? (
                    <View
                      pointerEvents="none"
                      className="absolute inset-0"
                      style={{ direction: 'ltr' }}
                    >
                      <Animated.View
                        className="absolute left-0 top-0 rounded-control bg-primary/12"
                        style={highlight}
                      />
                    </View>
                  ) : null}
                  {days.map((date, i) => {
                    const selected = isSameDay(date, c.selected),
                      today = isSameDay(date, c.today);
                    return (
                      <View
                        key={i}
                        onLayout={current ? c.frames.onItemLayout(i) : undefined}
                        className="min-w-0 flex-1"
                      >
                        <Pressable
                          ref={(node) => {
                            if (!current) return;
                            if (node) c.refs.current.set(i, node);
                            else c.refs.current.delete(i);
                          }}
                          accessibilityRole="radio"
                          accessibilityLabel={`${c.formats.full(date)}${today ? ', ' + c.messages.todaySuffix : ''}`}
                          accessibilityState={{
                            checked: selected,
                            selected,
                            disabled: !c.allowed(date),
                          }}
                          {...(props.showHeader === false ? c.weekActions : null)}
                          disabled={!c.allowed(date)}
                          haptics={false}
                          tabIndex={Platform.OS === 'web' ? c.keys.tabIndex(i) : undefined}
                          onPress={() => c.pick(date)}
                          className={cn('min-w-0', DAY)}
                          testID={
                            current && props.testID ? `${props.testID}-${dayKey(date)}` : undefined
                          }
                        >
                          {face(date)}
                        </Pressable>
                      </View>
                    );
                  })}
                  {!onFill ? null : c.browse ? (
                    <SolidBrowseBox frame={boxFrame}>{onFill}</SolidBrowseBox>
                  ) : current ? (
                    <SolidBox
                      values={c.highlight.values}
                      style={highlight}
                      testID={props.testID ? `${props.testID}-box` : undefined}
                    >
                      {onFill}
                    </SolidBox>
                  ) : null}
                </View>
              </WeekPage>
            );
          })}
        </View>
        {props.showTodayPill !== false && !c.todayVisible ? (
          <View className="self-center">
            <Button
              variant="secondary"
              disabled={!c.allowed(c.today)}
              onPress={() => c.pick(c.today)}
            >
              {c.messages.today}
            </Button>
          </View>
        ) : null}
      </View>
    </GestureDetector>
  );
}

/** A day's own layout, shared with its copy on the solid box so the two always line up. */
const DAY = 'min-h-control-md items-center justify-center gap-1 py-2';

const MARKER_CLASS: Record<CalendarMarkerTone, string> = {
  primary: 'bg-primary',
  neutral: 'bg-muted-foreground',
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
};

/** A day's weekday letter, number and dots, in the strip's colours or in the solid box's one. */
function DayFace({
  weekday,
  day,
  selected,
  today,
  markers,
  solid,
  onFill,
}: {
  weekday: string;
  day: number;
  selected: boolean;
  today: boolean;
  markers?: readonly CalendarMarkerTone[];
  solid: boolean;
  onFill: boolean;
}) {
  return (
    <>
      <Text
        className={cn(
          'text-caption-1',
          onFill ? 'text-primary-foreground' : 'text-muted-foreground',
        )}
      >
        {weekday}
      </Text>
      <Text
        className={cn(
          selected && 'font-semibold',
          onFill
            ? 'text-primary-foreground'
            : selected && !solid
              ? 'text-primary'
              : 'text-foreground',
        )}
      >
        {day}
      </Text>
      <View className="h-1 flex-row gap-0.5">
        {today ? (
          <View
            className={cn(
              'size-1 rounded-full',
              onFill ? 'bg-primary-foreground' : 'bg-muted-foreground',
            )}
          />
        ) : null}
        {markers?.slice(0, 3).map((tone, i) => (
          <View
            key={i}
            className={cn(
              'size-1 rounded-full',
              onFill ? 'bg-primary-foreground' : MARKER_CLASS[tone],
            )}
          />
        ))}
      </View>
    </>
  );
}

/**
 * The solid box is a window onto a second copy of the week in `primary-foreground`. It lies over
 * the days and the copy is held still while the box glides, so each number changes colour exactly
 * where the box's edge crosses it and is readable the whole way.
 */
function SolidBox({
  values,
  style,
  testID,
  children,
}: {
  values: SelectionHighlightValues;
  style: ReturnType<typeof useSelectionHighlightStyle>;
  testID?: string;
  children: ReactNode;
}) {
  const { x, y } = values;
  const still = useAnimatedStyle(() => ({
    transform: [{ translateX: -x.get() }, { translateY: -y.get() }],
  }));
  return (
    <SolidLayer>
      <Animated.View
        className="absolute left-0 top-0 overflow-hidden rounded-control bg-primary"
        style={style}
        testID={testID}
      >
        <Animated.View className="absolute left-0 top-0" style={still}>
          {children}
        </Animated.View>
      </Animated.View>
    </SolidLayer>
  );
}

/** A browsing strip's solid box: still within its week, like `BrowseBox`. */
function SolidBrowseBox({ frame, children }: { frame?: ItemFrame; children: ReactNode }) {
  if (!frame) return null;
  return (
    <SolidLayer>
      <View
        className="absolute overflow-hidden rounded-control bg-primary"
        style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}
      >
        <View className="absolute" style={{ left: -frame.x, top: -frame.y }}>
          {children}
        </View>
      </View>
    </SolidLayer>
  );
}

/** Lies over the days without taking their touches or being read out; frames are physical. */
function SolidLayer({ children }: { children: ReactNode }) {
  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute inset-0"
      style={{ direction: 'ltr' }}
    >
      {children}
    </View>
  );
}

/**
 * A browsing strip's box: drawn in whichever week holds the selected day, so it slides with that
 * week and is simply absent from the others. The days share one layout, so the measured frames
 * of the week in view place it in any week.
 */
function BrowseBox({ frame }: { frame?: ItemFrame }) {
  if (!frame) return null;
  return (
    <View pointerEvents="none" className="absolute inset-0" style={{ direction: 'ltr' }}>
      <View
        className="absolute rounded-control bg-primary/12"
        style={{ left: frame.x, top: frame.y, width: frame.width, height: frame.height }}
      />
    </View>
  );
}

/** Keep neighbouring weeks mounted; the current page sizes the viewport. */
function WeekPage({
  page,
  current,
  position,
  width,
  children,
}: {
  page: number;
  current: boolean;
  position: SharedValue<number>;
  width: number;
  children: ReactNode;
}) {
  const style = usePageStyle(position, page, width);
  return (
    <Animated.View
      pointerEvents={current ? 'auto' : 'none'}
      accessibilityElementsHidden={!current}
      importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
      style={[
        current ? undefined : { position: 'absolute', top: 0, left: 0, width: '100%' },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}
