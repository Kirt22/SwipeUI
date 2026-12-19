# Stocks

The kit draws one look, Quay: the Ink preset, dense but calm, with big tabular numbers, one gain colour and one loss colour, and monogram tiles instead of logos. It ships an investing home and a symbol page. Install either screen to receive the unlisted core.

Both screens start with the common app header ([header.md](header.md)), the free `header-search`, floating over the page with its blur once the page scrolls under it, and the page scrolls under it. The home has a glass back button (`onBack`, hidden with `backButton={false}`), "Investing" centred and a glass search button that stretches into the symbol search field (`searchable`). The symbol page uses it without search: the back button, the symbol centred and, with `onWatchedChange`, a glass watch button at the end (`watchButton`). Pass the navigator's back, such as `router.back`, as `onBack`. `header="none"` leaves the top to a header of your own.

Quay follows the app's light or dark scheme. Its colours live in one palette (`stocks-palette.ts`, light and dark): gain and loss with the ink on their pills, the dashed previous-close line, five monogram tiles and the market dot. Light uses a deep green and red readable on white (the Ink preset's neon gain is for dark only). Pass `palette` to any screen to replace only the colours you name; don't add colours anywhere else.

Mount one `StocksProvider` above the stocks routes, so the home and the symbol page share one account, one adapter and one stream of ticks. Pass `active` from the navigator's focus (`useIsFocused()`), so a covered screen stops its ticks; the screens also stop them while the app is in the background.

```tsx
<StocksProvider data={account} adapter={market}>
  <Stack screenOptions={{ headerShown: false }} />
</StocksProvider>
```

Use `stocks-watchlist` for the home: the account's value rolling on each tick over today's change and one quiet market line (a dot, the session and when it next changes, `marketBanner`, `session`), a scrubbable area chart that runs edge to edge across the content with ranges (`range`, `ranges`, `showChart`), watchlists that slide sideways (`watchlistId`), and live rows with a monogram tile, today's sparkline (`sparklines`), a price that flashes green or red on each tick (`liveTicks`, `tickFlash`) and a change pill that switches every row between percentage and money (`changeToggle`, `changeDisplay`). Edit removes and reorders (`editable`), the header's search and Add symbol add symbols (`searchable`, or `onSearch` for a search route of your own), and news (`showNews`, `onOpenNews`) closes the page. Connect `onOpenSymbol` to push the symbol page. Lists can be controlled with `watchlists` and `onWatchlistsChange`.

The lists slide: a tab slides them one page-width from the side its tab is on, and a sideways drag on the list follows the finger, lands on the nearer list (its speed counted) and moves the tabs with it. A vertical drag still scrolls, every list stays mounted, the height follows the shown list once it lands, and Reduce Motion cross-fades. `listSwipe={false}` keeps the tabs and turns the drag off; Edit holds the lists still. Rows have no sideways swipe of their own, so nothing competes with the list's drag. For other sliding pages, use the core's `useListPager`.

Use `stocks-detail` with a `symbol`, `onBack`, `onBuy` and `onSell`: the live price over a change measured across the chosen range, a scrubbable chart with a line at the previous close, the account's position when it holds the symbol (`showPosition`), key stats with the 52-week range (`showStats`, `showYearRange`), earnings per share against estimates (`showEarnings`), the profile (`showAbout`) and a sticky Buy and Sell bar. Sell shows only while the account holds the symbol unless `tradeActions` says otherwise. `onWatchedChange` adds the header's watch button. The screens don't place orders: open your own order ticket from `onBuy` and `onSell`.

Start with `createMockMarketAdapter(seed)`, a seeded random walk over invented companies; pass `now` and `setInterval` to drive it from tests. Connect your market by implementing `MarketAdapter`: `quotes`, `subscribe` (return an unsubscribe), `history(symbol, range, signal)` with `PORTFOLIO` for the account's value, `search` and `placeOrder`. Every screen ends with a `disclaimer` slot, "Sample data. Not investment advice." by default: keep a disclaimer while the numbers are not real, and replace it with your own words when they are.

Gains and losses never rely on colour alone: every change carries its sign, and losses use a true minus sign. The change pills are filled with the palette's gain or loss and its ink, so they stay readable in light and dark, and each row's sparkline wears the colour of its change.

## Standalone parts

The core's parts are the kit's own code, each in its own file with plain props, for finance screens of your own:

- **`WatchlistRow`**: a tile, ticker and name, a sparkline against the previous close, and the live price over its change pill. It reads as one line and offers the pill's switch and Remove as screen-reader actions.
- **`WatchlistAddRow`**: an Add row on a watchlist row's frame, its tile and words on the rows' columns and its height a row's at every text size; give every row above it a rule.
- **`ChangePill`**: a filled gain, loss or flat pill in percentage or money; with `onPress` it is a button.
- **`TickPrice`**: a price that rolls its changed digits and flashes on each tick.
- **`SymbolTile`**: a monogram on one of the palette's five soft tiles (`tone`).
- **`StocksColorScope`**, **`useStocksColors`** and **`StocksReferenceScope`**: the palette in screens of your own; the scope paints the success and destructive tokens under it, the hook reads the current scheme's colours, and the reference scope colours a chart's previous-close line.
- **`StatGrid`**: labelled numbers in columns, each read as "label, value".
- **`RangeBar`**: a low-to-high track with today's range and a marker at the price, such as the 52-week range.
