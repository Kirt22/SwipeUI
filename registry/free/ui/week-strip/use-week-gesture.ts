// swipeui:week-strip@2.0.1
import { useMonthPager } from '@/components/swipeui/ui/use-calendar-month';
import type { MonthPagerOptions } from '@/components/swipeui/ui/use-calendar-month';
/** Weeks use the calendar's finger-following pager and shared select spring. */
export function useWeekGesture(options: MonthPagerOptions) {
  return useMonthPager(options);
}
