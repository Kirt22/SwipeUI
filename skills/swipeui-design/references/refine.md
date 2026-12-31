# Refine: from plain to finished

For a screen that works and looks plain: "make this look better", "make it premium", "it looks AI-made", "fix the spacing". It follows the order in [foundations.md](foundations.md#the-order), one pass over the whole screen per step.

## What stays

The words, the numbers, the order and what every control does. A refined screen is the same screen. If the order or the wording is the real problem, say so and let the user decide.

## Before you change anything

1. **Look at the screen.** Take a screenshot (below), or ask for one. With neither, read the layout from top to bottom and say that you worked from code.
2. **Write down what is there:** every vertical gap in order, every left edge, every corner, every text size, and every coloured thing. Add up margins and paddings; the number that counts is the one on screen.
3. **Say what should come first.** Usually it is there and too quiet.
4. **Ask whose look it is.** A theme file that still holds its preset's values is not a design, and neither is a blue typed into the screen. If this is the app's only screen, choose its look now ([type-and-colour.md](type-and-colour.md#where-the-colours-come-from)); left alone, the result is tidy and still looks like nobody's. The default preset's `--shadow-card` draws a line round each card as well as a shadow: write one of the two.
5. **Write the sheet** ([foundations.md](foundations.md#the-sheet)).

## The passes

Gaps, corners, edges, type and colour first, on the screen as it is. It should already look calmer before any component changes. Then parts.

A new part has to finish the sentence "so that they can…" in the user's words. No ending, no part.

| Plain                                      | Try                                         | So that they can…         |
| ------------------------------------------ | ------------------------------------------- | ------------------------- |
| A month grid for picking a day this week   | `week-strip` with `selectedVariant="solid"` | see this week at a glance |
| "4 people"                                 | overlapping `avatar`s                       | see who                   |
| A number on its own                        | `metric-card` with its trend line           | see where it is going     |
| "68% done"                                 | `progress`                                  | see how much is left      |
| A bare icon that does something            | `icon-button`, tinted                       | tell it is a button       |
| The main action as a text link             | `button`, as a pill                         | find it                   |
| Three equal cards to choose from           | `radio-cards` or `segmented-control`        | compare and pick          |
| "No items"                                 | `empty-state` with its action               | do the next thing         |
| A home-made bar with a top border          | native tabs ([tab-bars.md](tab-bars.md))    | feel at home              |
| The same, in an app with a look of its own | `tab-bar-floating-pill` (Pro)               | read where they are       |

## Twelve checks

Measure again. Each has an answer, not an opinion.

1. **Gaps:** listed top to bottom, there are at most three values, and every one is on the 4-point scale.
2. **Headings:** the gap above is bigger than the gap below.
3. **Edges:** one left line and one right line for every block.
4. **Padding:** inside every card, at least the gap between cards.
5. **Corners:** the biggest surface is the roundest; inner corner = outer minus padding.
6. **Card edges:** a fill or a shadow, and no outline with it.
7. **Sizes:** four or five, in two weights, and bold for the first thing.
8. **First:** shrink the screenshot to a quarter. What still stands out is what the sheet says comes first.
9. **Colour:** each coloured thing has a reason, and there is one large card or at most four spots.
10. **Contrast:** 4.5:1 for text, in light and in dark, on coloured cards too.
11. **Fit:** at 320 wide nothing is cut off, and the last row clears the bar.
12. **Targets:** everything tappable is 44 by 44 (48 on Android), and looks tappable.

A "no" is something to fix now, not something to mention.

## Take a screenshot

```sh
xcrun simctl io booted screenshot screen.png     # an iOS simulator that is already running
adb exec-out screencap -p > screen.png           # an Android emulator or phone
```

If the app also builds for the web, a browser at 390 × 844 shows spacing, sizes and colour, but not the phone's own shadows, glass or fonts. Take light and dark. Put the new picture beside the old one before you say that it is better.

## Tell the user

What changed, as numbers. Then one line per new part, with its reason. Nothing about effort.

```
Gaps     24, 23, 25, 21  →  12 all the way down
Edges    five  →  one, at 16
Corners  7  →  24, 20, 16
Type     eight sizes  →  five
Colour   blue on ten things  →  lime on three

Balance      Shows where the money is going.
Pinned       Makes the overdue invoices visible.
Tab bar      Names the tab you are on.
```

## A small one

Before: five gaps, an outline, blue on two things that aren't the point, and text that disappears in dark mode.

```tsx
<View style={{ margin: 22, padding: 13, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 8 }}>
  <Text style={{ fontSize: 16, color: '#2563EB' }}>Next lesson</Text>
  <Text style={{ fontSize: 17, marginTop: 9 }}>Thursday 14 January, 9:00</Text>
  <Text style={{ fontSize: 14, color: '#6B7280', marginTop: 5 }}>Pottery basics · 4 people</Text>
  <Text style={{ color: '#2563EB', marginTop: 17 }}>Directions</Text>
</View>
```

After: the day leads, the card is the one colour, and four faces replace a count. The `-ms-0.5` puts the first face, inside its ring, back on the text's line.

```tsx
<View className="gap-4 rounded-sheet bg-accent p-5">
  <View className="gap-0.5">
    <Text variant="subheadline" className="text-accent-foreground/75">
      Next lesson
    </Text>
    <Text variant="title-2" className="font-bold text-accent-foreground">
      Thursday 14 January, 9:00
    </Text>
    <Text variant="subheadline" className="text-accent-foreground/75">
      Pottery basics
    </Text>
  </View>
  <View className="flex-row items-center justify-between">
    <View className="-ms-0.5 flex-row">
      {people.map((person, index) => (
        <Avatar
          key={person.name}
          {...person}
          size="sm"
          className={cn('border-2 border-accent', index > 0 && '-ms-2')}
        />
      ))}
    </View>
    <Button size="sm" shape="pill" onPress={openDirections}>
      Directions
    </Button>
  </View>
</View>
```
