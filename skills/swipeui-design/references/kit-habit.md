# Habit tracker

The kit draws one look, Kiln: the Ink preset with a warm ember accent for streaks and a calm set of eight habit hues. It is calm and generous, with one accent, and the numbers do the talking. Install any Habit screen to receive the unlisted core.

Mount one `HabitProvider` above the habit routes so Today and a habit's page share one set of habits and marks: a tick on Today shows on the habit's page at once. Without a provider each screen reads its own `adapter` or `data`, or a mock over eight sample habits.

```tsx
<HabitProvider adapter={habits}>
  <Stack screenOptions={{ headerShown: false }} />
</HabitProvider>
```

Both screens start with the common header ([header.md](header.md)), the free `header-search` with `search={false}`: a glass circle at each end and the title centred between them, floating over the content with a blur and the top inset (`insetTop`), so the page scrolls under it. `header="none"` leaves the bar to a native header.

Use `habit-today` as the home. Its header has an exit button (`onExit`), the day's name in the centre (Today, Yesterday, Tomorrow or the date; on another day a button back to today) and a settings button (`onOpenSettings`); `exitButton` and `settingsButton` hide them, and each shows only with its handler. Under it the week strip has a dot under each day done or started; swiping the strip pages weeks without changing the day, and its box shows only in the week holding the day. The day itself is a day pager: a sideways drag follows the finger one to one and lands on the nearer day (fling counted), the strip's box and the header following when it settles and the strip sliding to the next week when the day crosses one; a tap on the strip slides the new day in from its side of time in one slide however far it is, and the title back to today from another week cross-fades in place. Reduce Motion fades every change of day; `daySwipe={false}` keeps the strip and the title only, and `futureDays={false}` stops at today (a day to come otherwise shows a quiet empty page). On each day a ring fills as its habits are done (`dayRing`) and rows tick with a drawn check; a counted habit (`target` above 1, with a `unit`) steps up with each tap and down with its minus. A long press on a row opens Skip today and Edit in a short sheet (`rowActions`, or a list such as `['edit']`), and screen readers find them as actions on the row; the row swipe is off by default so the day swipe wins, and `swipeActions` brings it back. The add button (`fab`) opens the built-in sheet for a new habit, and Edit opens it filled in (`addSheet`); with `addSheet={false}` connect `onAddHabit` and `onEditHabit` to your own forms. Connect `onOpenHabit` to the habit's page; `onDayChange` reports every change of day. The tick that finishes a day (today or a day before) plays one small celebration (`celebrate`), or your own (`celebration`, such as confetti that fires when it mounts), and calls `onDayComplete` with the day; it plays at that tick only, never on opening or when a finished day comes back into view, and once per day while the screen lives (`celebrateAgain` plays it each time the day is finished again after an untick).

Use `habit-detail` with a `habitId` and connect `onBack` and `onArchived` (leave the page after an archive). Its header has a glass back button and Edit at the end; the habit's large name on the page is the title at rest, and the bar's title comes in only as that name scrolls under the bar (header-search's `revealTitleOnScroll`). It shows the current and best streak and the last thirty days' rate, a twelve-week heatmap (`heatmap`), the month with its done days, where a tap ticks a due day (`calendar`, `editDays`), weekly bars (`weeklyChart`), the reminder (`reminder`), notes (`notes`) and Archive behind a dialog (`archive`). The page wears the habit's own colour (`habitColor`).

Both screens wear Kiln's ember over the preset's accent tokens; `accent="preset"` keeps the preset's colours, and `palette` overrides any Kiln colour per scheme. Every word goes through `messages`. The built-in sheets need a `SheetProvider` and the Archive dialog an `OverlayProvider` at the app's root; the add and edit sheet holds its own provider for the reminder picker, so the picker opens over it in Kiln's accent.

Start with `createMockHabitAdapter(seed, now)`, then implement `HabitAdapter`: `habits`, `history(habitId, range)`, `log(habitId, day, value)`, `save(draft)`, `archive(habitId)` and `reorder(ids)`; reads take an `AbortSignal`. Days are local `YYYY-MM-DD` strings (`toHabitDay`), and a mark is a count or `'skip'`. Marks show at once and roll back one day if `log` rejects. Pass `now` in tests so the sample and "today" stay fixed.

## Standalone parts

The core's streak maths are pure and the parts take plain props, so the app can build its own habit screens from the kit's code:

- **Maths**: `currentStreak` (an open today, a skip or a day off the schedule doesn't break it), `bestStreak`, `completionRate`, `dayProgress`, `weeklyTotals`, `habitDayState` and `nextMark`.
- **Day pager**: `useDayPager` and `useDayPageStyle`: days as pages a page apart with the day before and after mounted, a drag that follows the finger and snaps on the select spring, and an outside change that slides one page or cross-fades.
- **Parts**: `HabitRow` (icon tile, name, detail, streak flame, check, a long press and swipe actions behind `swipeable`), `HabitCheck` (a tick, or a ring that fills for a count; a checkbox or an adjustable control for screen readers), `DayRing`, `StreakFlame` (the number rolls and the flame hops as it grows), `HabitIconTile` and `HabitSheet`.
