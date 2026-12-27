# Shop

The kit draws one look, Veska: a gallery, not a market. Each screen has one filled action (Add to bag, Slide to pay), black in light and white in dark; the rest is glass circles and quiet rows. Cards carry only a name and a price. Installing any Shop screen brings the unlisted core.

Colour comes from the preset's tokens plus one palette (light and dark): eight soft tints (`sand`, `clay`, `rose`, `plum`, `sky`, `sea`, `sage`, `stone`) and the accent. A photo sits on its colourway's tint. `accent="preset"` uses the app's primary instead of the black; `palette` replaces any colour.

Every screen starts with the common app header ([header.md](header.md)), floating over the page: clear at rest, a blur on scroll, never a line. `header="none"` leaves the top to a native header.

## Provider and adapter

Mount one `ShopProvider` above the shop routes, so home, a product's page and checkout share one adapter and one bag. Create the adapter once: a new one starts a new bag.

```tsx
<ShopProvider adapter={shop}>
  <Stack screenOptions={{ headerShown: false }} />
</ShopProvider>
```

Money is `{ minor, currency }` in whole minor units (8900 USD is $89.00). Show amounts with `formatShopMoney` or `ShopPrice`, never by dividing by 100. `quoteBag` prices a bag exactly on the device.

Start with `createMockShopAdapter`, then implement `ShopAdapter`: `storefront`, `products(query)` (filtered by `category`, `search` or `saved`), `product(id)` with its reviews and related products, `bag`, `saveBag(lines)`, `saved`, `setSaved`, `addresses`, `deliveryOptions(addressId)`, `paymentMethods`, `quote(request)` and `placeOrder(request, signal)`. Reads take an `AbortSignal`. Bag changes show at once and roll back if `saveBag` rejects; `bag.add` refuses a missing or sold-out size, or a line at its most, with a `ShopBagError` (`kind` says which). `placeOrder` rejects with a `ShopPaymentError` and a one-line `reason` for a declined payment. Each order carries `expectedTotal` (the total on screen) and an `attemptId`, repeated only after an unknown failure: answer a repeated `attemptId` with the order already placed, and reject a changed `expectedTotal` with a `ShopTotalChangedError` holding the new quote.

The mock serves Veska, an invented store. Its options: `seed`, `latency`, `now` (pass it in tests), `catalogue`, `images` (a photo's or a reviewer's key to a `require` or URL), `bag`, `saved`, `decline` (`'once'` or `'always'`), `declineReason` and `fail` (makes a named method reject once or always). The Lisbon address can't take the lamp or carafe, `WELCOME10` and `TAKE15` apply while `AUTUMN` is refused, and the Work card is declined.

## The screens

Use `shop-home` as the store's front. Top to bottom: the header (`onProfile` circle, the store's name, search that stretches into the field), a carousel of cover cards that turns by itself (`spotlights`, `spotlightAutoPlay`, `spotlightInterval`), category chips that stay under the header (`categories`), then rows of two cards, with a full-width card for a spotlight product after every six (`layout`, `spotlightEvery`). `rhythm` alternates tall and short photos, `list` is a row per product. A card is a tinted photo (`tint`) with the name and price under it on the page: no box, no divider. Swipe a photo for the next colour (`swipeColours`; dots show which, `swatches`), and that colour goes to the bag and to `onOpenProduct(productId, colourwayId)`. The bag circle adds the product in its first size left (`quickAdd`) and flies a shrinking photo to the bag tab (`flyToBag`, `bagTab`). A long press lifts a quick look with Add to bag and Save (`peek`). A refused add rolls back and a notice says why, with View bag (`onOpenBag`) at the limit. For a Saved tab pass `filter={{ saved: true }}`, for a Search tab `searchOpen` and `searchQuery` (read once the words rest, `searchDebounce`). `bottomInset` leaves room for a floating tab bar.

Use `ShopProductPage` (`shop-product`) with `productId`, `defaultColourwayId`, `onBack`, `onBag` and `onOpenProduct`. The colourway's tint and photo run up behind a clear header to the top of the screen; a light blur comes in on scroll (`headerBlur`), never a fill or a line, and the photo's foot melts into the page (`meltPhoto`). Then small page dots (`galleryDots`), the name (it moves into the header on scroll, `revealTitle`) with a save heart (`saveButton`), the price and a compact rating (`showRating`), colours in an outlined card (`colourCard`), size chips, Delivery, Returns and Details rows whose sheets hold their text in a card (`infoRows`), two reviews (`showReviews`), a related rail (`showRelated`) and a sticky buy bar. A review shows the reviewer's photo, five stars, a verified tag, a bold title, what they bought on one thin line, then their words. A colour change cross-fades the photo, eases the tint and rolls the price. `preselectSize` picks the first size in stock. Add to bag becomes a stepper (`stepper`) while the photo hops into the header's bag circle (`hopToBag`). A refused add shakes the button and a toast says why.

Use `shop-checkout`, one page, last, with `onClose`, `onPaid(order)`, `onKeepShopping` and `onOpenProduct`. Top to bottom: the header, the bag's lines, one card of Deliver to, delivery and Pay with rows, each opening a sheet, an Add code field (`codeEntry`), the totals, and a docked pay bar. Each line's photo is as tall as its row: name and total on the first line, the stepper level with the photo's foot; a swipe removes it (`swipeToRemove`, `undo`). Every change asks for a new quote and the numbers roll; all money comes from it. A line that can't ship dims, and the pay bar waits. `confirm` is `'slide'` (default), `'hold'` or `'tap'`. Put the platform's wallet button in `expressPay`. While `placeOrder` runs only the slider's thumb shows it. Once paid it ticks and becomes the Done button, and a receipt feeds up out of the bar (`receipt`); Done clears the bag and calls `onPaid`. A decline springs the thumb back and says why; sliding retries. While a payment runs `onLockChange(true)` asks the host to block its own way back (the stack's `gestureEnabled`, Android's back button); past `payPatience` (20 s) it lets go and the payment carries on. Set `fullScreenGestureEnabled: false` on its route: iOS 26's back swipe races the slide. A payment is never aborted: if the screen goes anyway, a placed order still reaches `onPaid` (check the screen is focused before navigating), and a failure reaches `onPayError`. The code field and pay bar need a `KeyboardProvider` near the root.

## How the screens connect

Screens never import a navigator. Home's `onOpenProduct` pushes the product page, whose `onBag` opens checkout; checkout's `onOpenProduct` goes to a product, `onKeepShopping` to the store and `onPaid` to your order screen.

Fly to bag needs a bar built on `tab-bar-core` ([tab-bars.md](tab-bars.md)): wrap the navigator in `TabBarTargetProvider`, then `ShopHomeFlights` (from `shop-home`) so photos fly over the bar. The kit's bar is Bag (`tab-bar-bag`, [tab-bar-looks.md](tab-bar-looks.md)): set `holdCountUntilLand`, and pad homes by `bagTabBarHeight(insets.bottom)`. Without a bar, or under Reduce Motion, the add just lands.

## Standalone parts

For shop screens of your own: `ShopHeader`, `ShopHeaderVeil`, `ShopHeaderButton`, `ShopBagButton`, `ShopPrice`, `ShopProductImage`, `ShopDots`, `ShopGlyph`, `ShopAccentScope`, `useShop`, `quoteBag` and `formatShopMoney`.

## Left out on purpose

No shortcut tiles, banner stacks, sale badges, stars or sponsored rows on the home; no bullet walls, seller lines or cross-sell banners on a product page (`showCompareAt` adds a struck "was" price). The kit never takes card numbers: payment is `placeOrder` on your server. Order tracking and search screens are yours, from the core's parts.
