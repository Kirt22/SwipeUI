# Seasons: a seasonal look over the app's own theme

A season is a layer the app wears over its theme for a while. It is not a preset. The preset, colours, type, corners and layout stay exactly as they are; components that support seasons add one small decoration in their own shape. The first season is Christmas.

Use a season when the user asks for a holiday or seasonal look ("make it Christmassy", "add snow for December", "a winter theme"). Never fake one by restyling components, adding emoji to labels or turning the theme red and green: it would not follow the theme or turn off cleanly.

## Turning it on

Install the lib once (`npx @swipeui/cli add season`). It is free and needs `react-native-svg` and `react-native-reanimated`.

```tsx
import { SeasonProvider } from '@/components/swipeui/lib/season';

<ThemeProvider>
  <SeasonProvider season="christmas">
    <OverlayProvider>{children}</OverlayProvider>
  </SeasonProvider>
</ThemeProvider>;
```

- Mount **one** `SeasonProvider`, inside `ThemeProvider` and **above the overlay host and the toast host**, so toasts and anything in a sheet wear the season too.
- `season` is `'none'` (the default) or `'christmas'`. With `'none'` nothing is drawn, so the provider is safe to leave mounted all year.
- Drive it from the app's own state: a date range, a remote flag or a setting.

A switch in the app's settings:

```tsx
const { season, setSeason } = useSeason();

<Switch
  label="Christmas look"
  checked={season === 'christmas'}
  onCheckedChange={(on) => setSeason(on ? 'christmas' : 'none')}
/>;
```

`setSeason` also calls the provider's `onSeasonChange`, where the app saves the choice.

## Falling snow

`SeasonOverlay` draws the season's snow over the whole app. Mount it once, directly under the provider, after the navigator:

```tsx
import { SeasonOverlay } from '@/components/swipeui/lib/season-overlay';

<SeasonProvider season="christmas" snowfallDensity={60}>
  <Stack />
  <SeasonOverlay />
</SeasonProvider>;
```

It takes no touches and draws nothing with `season="none"` or under Reduce Motion. `snowfallDensity` takes 20 to 160 flakes (90 by default); prefer 40 to 70 in an app people work in.

**Screen by screen.** A screen decides the snow while it is in front: wrap it in `SeasonScope` with its focus, `useIsFocused()` from `expo-router` (from `@react-navigation/native` only in an app without Expo Router).

```tsx
const focused = useIsFocused(); // in the screen's own component

<SeasonScope snowfall={false} focused={focused}>
  <Checkout />
</SeasonScope>;
```

`snowfall={false}` stops the snow there and keeps the decorations; `season="none"` stops both; `snowfallDensity` thins it. For snow on a few screens only, give the provider `snowfall={false}` and those screens `snowfall`. The innermost screen in front decides, and the snow fades between screens. A scope without `focused` never touches the snow.

## What wears it

| Component                               | At Christmas                                                    |
| --------------------------------------- | --------------------------------------------------------------- |
| Button, Floating action button          | Snow on the top edge (solid, tinted and outline styles)         |
| Chip, Badge, Switch                     | A candy-cane border; on a switch, a ring round the track        |
| Card                                    | Snow along the top edge and a holly sprig at the top end corner |
| Text field and every input on the field | A low cap of snow, hidden while focused or in error             |
| Segmented control, List section         | Snow on the group's top edge; the rows and segments stay plain  |
| Progress (linear)                       | Candy-cane stripes on the fill                                  |
| Toast                                   | Snow along the top edge and a small bell                        |
| Basic tab bar                           | Snow along the bar's top edge                                   |

Everything else stays plain. Never draw snow on a component outside this table: a few things wearing the season among calm ones is the intended look.

The snow covers the whole top edge and turns both top corners at any radius by itself: never pad, wrap or add a second cap to make it reach.

The decorations sit on edges, never cover a label or change its colour, take no touches, are hidden from screen readers and never animate. Under Reduce Transparency the snow is flat and opaque; the snow, holly and bell mirror in right-to-left layouts.

## Holding it back

Three controls, from narrowest to widest:

1. **One component:** `seasonal={false}` on any component in the table. Use it for a destructive button, a control in a dense toolbar or a count badge in a tight row.
2. **One screen or region:** wrap it in `SeasonScope season="none"`; around a whole screen, add its `focused` so the snow stops too. Keep these plain: payment and checkout, sign-in, error and recovery screens, long forms, dense data (tables, charts, dashboards), media players, cameras and anything full-bleed.

3. **The whole app, by kind:** `decorations` on the provider. `decorations={false}` keeps the season on with no decorations at all; a list keeps only those roles.

   ```tsx
   <SeasonProvider season="christmas" decorations={['action', 'card', 'feedback']}>
   ```

   The roles are `action` (buttons), `pill` (chips, badges, switches), `card`, `field`, `group` (segmented control, list section), `meter` (progress), `feedback` (toasts) and `navigation` (the tab bar). A calm setup for a work or finance app is `['action', 'card']`.

`SeasonScope` also turns a season **on** for one region of a plain app, such as a gift guide:

```tsx
<SeasonScope season="christmas">
  <GiftGuideCard />
</SeasonScope>
```

## Layout notes

- Snow on a button rises about three points above it and a point past its sides; a parent with `overflow-hidden` right around it trims that, so pad the row or let it overflow.
- A card clips its own content, so its snow lies inside the top edge and over edge-to-edge media. Keep a card's title clear of the top end corner, where the holly sits; the standard 16pt padding does.
- Never add margins or change sizes to make room for a decoration. If one collides with content, turn it off there with `seasonal={false}`.

## Colours

The season brings its own small palette in a light and a dark set, chosen by the theme's scheme. If a brand's red or green must be exact, replace only those:

```tsx
<SeasonProvider season="christmas" palette={{ caneRed: brandRed, berry: brandRed }}>
```

Do not recolour the snow to a brand colour, and do not change theme tokens for the season.

## The sleigh

`SeasonSleigh` is a flat silhouette of a sleigh, its driver and three reindeer in the foreground colour; `accent` colours the car and the driver's coat. It is sized by `width` alone (a 3:1 box). Use it once, as an illustration (an empty state, a banner or a greeting), with the words on the element around it. `galloping` swings the reindeer's legs, and stands them still under Reduce Motion. For a trail, `SeasonStars` draws four-point sparkle stars; never round dots, which read as snow. To change season with a show, the Pro Season transition flies it across and covers the screen in snow: `transition.run(() => setSeason(next))`.

```tsx
import { SeasonSleigh } from '@/components/swipeui/lib/season';

<SeasonSleigh width={160} galloping />;
```

## Checklist

- One `SeasonProvider`, inside `ThemeProvider`, above the overlay and toast hosts.
- The season follows app state, and `'none'` is the resting value.
- Checkout, sign-in, errors and dense data are wrapped in `SeasonScope season="none"` with the screen's `focused`.
- No hand-drawn snow, emoji or red-and-green theme edits anywhere.
- Both schemes looked at: the snow reads on light and dark surfaces.
- Text still clears every decoration at the largest text size the app supports.
