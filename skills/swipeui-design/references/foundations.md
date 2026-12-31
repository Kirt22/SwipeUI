# Foundations: settle the screen before you choose its parts

A plain screen usually has fair components on a loose base: gaps that differ for no reason, blocks that start on different lines, one small corner and one colour on everything. Settle those first, on a short sheet. Every part you add afterwards then lands on something sound.

## The order

1. Gaps
2. Corners
3. Side margins and edges
4. Fonts and sizes ([type-and-colour.md](type-and-colour.md))
5. Colour: take it off everything, then give it back to what needs the user ([type-and-colour.md](type-and-colour.md#colour))
6. Components, each with a reason in the user's words ([components.md](components.md))
7. Look, measure again, fix ([refine.md](refine.md))

Steps 1 to 5 are decisions. Finish them before you name a component.

## Whose numbers

The project's own come first. Measure two or three of its screens: a gap, margin or corner that repeats is its system, and the new screen uses it. The numbers below fill what the project leaves open: a new app, an untouched theme, or a screen whose numbers never repeat.

## The sheet

Write it in your plan, then check the finished screen against it.

```
SHEET    Finance overview
First    the balance, then what is overdue
Gaps     12 between cards · 16 above a heading, 8 under it · 16 inside a card
Edges    16, one line for every block
Corners  24 big card · 20 card · 16 tile · pill buttons
Type     34 balance · 22 title · 17 · 15 · 13     Face  system
Colour   pale grey ground · white cards · black icons
         lime: the rise, Invoices, +     soft blue: what is overdue
```

**First** names the one thing the eye should land on, then the next. It wins on at least two of place, size, surface and colour; nothing else on the screen wins on more than one. **Colour** says where the bright one goes and why there. The sheet is done when every line has a value, and First and Colour could belong to no other app.

**Keep it.** When the screen is finished, offer to save the sheet in `DESIGN.md`, under a heading of its own. The next screen then starts from its Gaps, Edges, Corners, Type and Colour, and settles only what comes first. Write the file only after a yes.

## Gaps

| Gap                      | Start from                                    | Rule                                  |
| ------------------------ | --------------------------------------------- | ------------------------------------- |
| Between cards and blocks | 12 (8 on a dense screen)                      | The same all the way down             |
| Above a section heading  | 16 between cards, 24 in lists, forms and text | More than the gap under it            |
| Under a heading          | 8                                             | It belongs to what follows            |
| Title to supporting line | 2                                             | One pair, read together               |
| Inside a card            | 16 (12 dense, 20 in the biggest card)         | Never less than the gap between cards |
| Icon to its label        | 8                                             |                                       |
| Last content to the bar  | The bar's height plus 16                      | Nothing ends underneath it            |

- Stay on the 4-point scale. A 9, 14 or 21 is a number nobody chose.
- List the gaps from top to bottom and read the list. `24, 23, 25, 12, 21` is five accidents. `12, 12, 16, 8, 12` is three decisions.
- Put the gap on the parent (`gap-3`), not in each child's margin: one number can't drift.
- Gaps inside a group are smaller than the padding around it. When everything is 16, nothing is grouped.
- A photo at the start of a row may sit closer than the text: 8 from the card's edge, with a nested corner.

## Side margins and edges

- **One margin:** 16, or 20 on a calm screen with few blocks. Set it once, on the scroll content.
- **Every block starts on that line and ends on the opposite one:** the title, headings, cards, the first tile, the header's buttons, a floating bar. List the left edges you have. The list should hold one number.
- **Cards add one second line,** the margin plus the padding. A third is a mistake.
- **A heading lines up with the cards' edge,** not with the text inside them.
- **Only photos, maps and sideways rows run past the margin.** A sideways row still starts on the line: give the row its own `px-4`.
- **Equal things are equally big.** Cards side by side share the width and the height, and their numbers sit on one line.
- **Text in a card starts from the left.** In a small card: the icon (or the thing itself, as a small photo) top left, arrow or state top right, then the number, then its name. Centre only a lone icon, a tile of one icon and one word, a number inside a ring, and an empty state.

## Corners

The bigger the surface, the rounder its corner. Pick one family for the app.

| Family | Tile, field | Card     | Big card, sheet | Buttons    | Suits                              |
| ------ | ----------- | -------- | --------------- | ---------- | ---------------------------------- |
| Soft   | 16          | 20 to 24 | 24 to 28        | Pill       | Health, money, learning, most apps |
| Crisp  | 10          | 14       | 20              | 10 or pill | Work, tools, reading               |
| Sharp  | 4           | 4        | 8               | 4          | Film, fashion, editorial           |

- **Nested corners:** the inner one is the outer one minus the padding between them. A photo 8 inside a 24 card gets 16.
- **One role, one corner.** Every card but the one big one has the same.
- Give your own surfaces `ios:border-continuous`, the smoother curve of the iPhone's own cards.
- **A full pill is for one line.** A card or a group of rows never gets it.
- Corners come from the theme's roles: `rounded-control`, `rounded-field`, `rounded-card`, `rounded-sheet`. In a new app set the roles once in the theme file and every component follows.

## What separates a card from the ground

One thing: a different fill, or a soft shadow. Never an outline as well. The usual pair is a pale ground and white cards with a shadow you barely see. In dark mode the shadow is gone and the card is one step lighter than the ground.

Of the presets, `cupertino`, `tempo` and `cinema` come that way. `ink` and `ride` put grey cards on white, which suits lists better than a screen made of cards.

## In code

```tsx
<ScrollView className="flex-1 bg-background" contentContainerClassName="gap-3 px-4">
  <Text variant="title-1" className="font-bold">
    Overview
  </Text>
  <View className="rounded-sheet bg-card p-5 shadow-card">{balance}</View>
  <View className="gap-2 pt-1">
    <Text variant="headline">Pinned</Text>
    <View className="flex-row gap-3">
      <View className="flex-1 rounded-card bg-card p-4 shadow-card">{fund}</View>
      <View className="flex-1 rounded-card bg-card p-4 shadow-card">{overdue}</View>
    </View>
  </View>
</ScrollView>
```

One margin, one gap, one lift. The heading's group adds 4 above (`pt-1` on 12 makes 16) and holds its content at 8.
