// swipeui:week-strip@2.0.1
import { I18nManager, Platform, View } from 'react-native';
import type { ReactNode } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { usePageStyle } from '@/components/swipeui/ui/use-calendar-month';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { Button } from '@/components/swipeui/ui/button';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { SlotText } from '@/components/swipeui/ui/slot-text';
import { addDays, dayKey, isSameDay } from '@/components/swipeui/lib/date-utils';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useSelectionHighlightStyle } from '@/components/swipeui/lib/selection-core';
import type { SelectionHaptics } from '@/components/swipeui/lib/selection-core';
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
  /** Show Today when its week is off-screen. @default true */
  showTodayPill?: boolean;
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
    highlight = useSelectionHighlightStyle(c.highlight.values, 'x');
  return (
    <GestureDetector gesture={c.gesture}>
      <View className={cn('gap-4', props.className)} style={props.style} testID={props.testID}>
        <View className="flex-row items-center justify-between">
          <Button
            variant="ghost"
            accessibilityLabel="Previous week"
            disabled={!c.allowed(addDays(c.selected, -7))}
            onPress={() => c.move(-7)}
            haptics={false}
          >
            {I18nManager.isRTL ? '›' : '‹'}
          </Button>
          <SlotText
            text={c.formats.title(c.selected)}
            wrap={false}
            motion={props.motion}
            textClassName="text-subheadline font-semibold text-foreground"
          />
          <Button
            variant="ghost"
            accessibilityLabel="Next week"
            disabled={!c.allowed(addDays(c.selected, 7))}
            onPress={() => c.move(7)}
            haptics={false}
          >
            {I18nManager.isRTL ? '‹' : '›'}
          </Button>
        </View>
        <View
          className="overflow-hidden"
          style={{ direction: 'ltr' }}
          onLayout={(event) => c.setWidth(event.nativeEvent.layout.width)}
          testID={props.testID ? `${props.testID}-viewport` : undefined}
        >
          {[c.pageIndex - 1, c.pageIndex, c.pageIndex + 1].map((page) => {
            const current = page === c.pageIndex;
            const days = c.days.map((date) => addDays(date, (page - c.pageIndex) * 7));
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
                  onKeyDown={c.keys.onKeyDown as never}
                  className="relative flex-1 flex-row"
                  style={{ direction: I18nManager.isRTL ? 'rtl' : 'ltr' }}
                >
                  {current ? (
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
                        className="min-w-11 flex-1"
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
                          disabled={!c.allowed(date)}
                          haptics={false}
                          tabIndex={Platform.OS === 'web' ? c.keys.tabIndex(i) : undefined}
                          onPress={() => c.pick(date)}
                          className="min-h-control-md items-center justify-center gap-1 py-2"
                          testID={
                            current && props.testID ? `${props.testID}-${dayKey(date)}` : undefined
                          }
                        >
                          <Text className="text-caption-1 text-muted-foreground">
                            {c.formats.weekdayNarrow(date)}
                          </Text>
                          <Text
                            className={selected ? 'font-semibold text-primary' : 'text-foreground'}
                          >
                            {date.getDate()}
                          </Text>
                          <View className="h-1 flex-row gap-0.5">
                            {today ? (
                              <View className="size-1 rounded-full bg-muted-foreground" />
                            ) : null}
                            {props
                              .markers?.(date)
                              ?.slice(0, 3)
                              .map((tone, j) => (
                                <View
                                  key={j}
                                  className={cn(
                                    'size-1 rounded-full',
                                    (
                                      {
                                        primary: 'bg-primary',
                                        neutral: 'bg-muted-foreground',
                                        success: 'bg-success',
                                        warning: 'bg-warning',
                                        destructive: 'bg-destructive',
                                      } as const
                                    )[tone],
                                  )}
                                />
                              ))}
                          </View>
                        </Pressable>
                      </View>
                    );
                  })}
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
