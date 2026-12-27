# Water tracker

The kit draws one look, Tarn: pale paper by day and a deep lake by night, with one ink that reads on the paper and on the water. The screen is the glass: the water fills it from the bottom to today's share of the goal, behind everything. There are no cards or rings; keep it that bare when you add to it. Install either Water screen to receive the unlisted core.

Mount one `WaterProvider` above the water routes so Today and the month share one set of days and settings: a drink added on Today shows in the month at once. Without a provider each screen reads its own `adapter` or `data`, or a mock over about ninety sample days.

```tsx
<WaterProvider adapter={water}>
  <Stack screenOptions={{ headerShown: false }}>
    <Stack.Screen name="history" options={{ fullScreenGestureEnabled: false }} />
  </Stack>
</WaterProvider>
```

That option matters: since iOS 26 a swipe from anywhere goes back by default and competes with the month's own swipe. The left edge still goes back.

Both screens start with the common header ([header.md](header.md)): a glass circle at each end and the title centred. A button shows only with its callback. `header="none"` leaves the bar to a native header.

Use `water-today` as the home. Connect `onExit` and `onOpenHistory`, and pass `active={useIsFocused()}` so the water rests while another screen covers it. Top to bottom:

- **The week** (`week`): seven slim vials, each filled to its day's share. Pressing one moves the big water and the number to that day; today, the title or a new drink comes back. A sideways swipe brings earlier days in, ninety by default (`daysBack`; 0 keeps the row still), and the row always rests on seven whole days. Its days carry weekday letters only; the header names a pressed day's date. `onDayChange` reports every change of day, midnight included.
- **The number**: large rolling digits with one line under it ("750 ml to go", "Full for today"). Pressing it opens the day's drinks (`logSheet`, or your own through `onOpenLog(day)`), where a swipe deletes one with Undo and a Goal button opens the goal sheet (`goalSheet`, `onOpenGoal`).
- **The amounts** (`quickAmounts`, in millilitres; three fit a phone best): a press drops the drink into the water, the surface rings, and the level and the number move at the landing with a soft haptic. The round plus takes any other amount (`amountSheet`, `onOpenAmount`).
- **Pouring by dragging** (`dragToPour`, `step`): a paler level follows the finger up the water; letting go pours it and dragging back down pours nothing.
- **Undo** (`undo`) for five seconds after a drink.

The drink that reaches the goal sends one slow swell and a few bubbles across, once a day (`celebrate`), and calls `onGoalReached`; don't add confetti to it. `waves` and `tilt` keep the surface alive at rest; turn both off for still water. `onAddDrink` reports each drink and `onError`, on both screens, a failed read or a write that was rolled back.

Use `water-history` for the month and connect `onBack`. Each day is a circle filled to its share of that day's goal, under the month's daily average and over days on goal, the streak and the best day (`figures`). A sideways swipe (`monthSwipe`) or the arrows turn the month, never past this one; `onMonthChange` reports every change of month. Pressing a day opens its drinks (`logSheet`, or `onOpenDay(day)`), and the header's button the goal (`goalSheet`, `onOpenGoal`). `weekStartsOn` fixes the week's first day, Sunday being 0; by default the locale's region decides. A month still being read shows dashes, and one that failed says so and reads again on a press. A streak longer than the first 92 days read shows as "91+" until its beginning is found.

Both screens paint Tarn's paper, ink and blue over the preset's tokens. `accent="preset"` gives buttons, switches and marks the preset's primary, and `palette` replaces any colour per scheme. The water passes behind every word, so after changing `paper`, `front`, `back` or `deep`, check that `ink` and `muted` still read at 4.5:1 on each of them. Every word goes through `messages`. The sheets need a `SheetProvider` at the app's root.

Start with `createMockWaterAdapter(seed, now)`, then implement `WaterAdapter`: `days(range)`, `add(drink)`, `remove(drinkId, day)`, `settings()` and `saveSettings(settings)`; the reads take an `AbortSignal`. Days are local `YYYY-MM-DD` strings (`toWaterDay`), times `HH:mm`, and amounts whole millilitres; ounces are display only. Changes show at once and roll back if a write rejects. Each day keeps its own goal, so a new one counts from today on. Pass `now` in tests.

Three things to tell the user:

- **Reminders are only stored.** The kit sends no notification: schedule or cancel them in `saveSettings`.
- **The goal is the person's own.** Never write advice on how much to drink; the 2,000 ml in `WATER_DEFAULTS` is sample data, so ask what the app should start from.
- **Digits of the large number keep their size** at every system text size; the spoken label carries the amount. Other words follow it to the text limit.

## Standalone parts

- **Sums**: `waterTotal`, `waterShare`, `waterStreak` (today counts once it reaches the goal and doesn't break the run before that), `waterMonthStats` and `waterMonthWeeks`.
- **Moving water**: `useWaterSurface` with `WaterSurface`: water at a level in a box of any size, with `drop`, `stir` and `swell`. One per screen: it has a clock and can use the tilt sensor.
- **Parts**: `WaterNumber` (rolling digits), `WaterVials` (the week; `scroll` lets it swipe back), `WaterGlass` (a glass whose level is dragged, or tapped where it should stand) and `WaterGlyph`.
- **Sheets**: `WaterLogSheet`, `WaterGoalSheet` and `WaterAmountSheet`, each with plain props.
