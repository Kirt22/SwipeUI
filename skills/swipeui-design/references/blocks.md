# Blocks: whole app screens from a kit

A kit is a set of finished screens for one kind of app, such as Settings. Before composing an app screen from components, check whether a kit already does the job: a kit screen is built, tested and accessible, and you configure it rather than rebuild it.

## How every kit works

- **One install folder.** `npx @swipeui/cli add <screen>` copies the screen into `components/swipeui/<kit>/`, with the kit's core library and every component it needs.
- **Works with no props.** Each screen draws the kit's sample data through a mock adapter, so you can see it before wiring anything.
- **Your data in, your I/O out.** A `data` prop carries the content. Everything that talks to a server goes through the kit's adapter: pass `adapter`, or wrap the flow in the kit's provider (`SettingsProvider` for Settings). Adapter methods are asynchronous, may reject, and take an `AbortSignal` where they can be cancelled. Screens never fetch on their own and never hold secrets.
- **No navigator inside.** A screen moves only through callbacks such as `onOpenPage` or `onBack`, so it works under Expo Router and React Navigation alike. You push the next screen.
- **One prop per behaviour.** Search, haptics, confirmations and the like each have their own prop with a default. Turn off what the app doesn't need.
- **Header.** Most kits wear the same header, built on Header search (`header-search`): a glass circle button leading (back or exit), the title centred, a glass circle button trailing. AI assistant, Social and Music draw their own. Keep it when you add screens of your own beside a kit's ([header.md](header.md)). Where a screen has a `header` prop, `header="none"` lets it sit under a native header.
- **Words.** Built-in strings come from a `messages` prop; numbers and dates follow the locale.

## Choosing a screen

<!-- kit catalogue -->

| Kit           | Tier | Screens                                                                             | Read                                 |
| ------------- | ---- | ----------------------------------------------------------------------------------- | ------------------------------------ |
| Settings      | Free | `settings-grouped`, `settings-detail`, `settings-account`                           | [kit-settings.md](kit-settings.md)   |
| Messaging     | Pro  | `chat-inbox`, `chat-conversation`, `chat-contact`                                   | [kit-chat.md](kit-chat.md)           |
| AI assistant  | Pro  | `assistant-home`, `assistant-chat`, `assistant-history`                             | [kit-assistant.md](kit-assistant.md) |
| Social        | Pro  | `social-feed`, `social-reels`, `social-explore`, `social-stories`, `social-profile` | [kit-social.md](kit-social.md)       |
| Music         | Pro  | `music-home`, `music-player`, `music-album`                                         | [kit-music.md](kit-music.md)         |
| Shop          | Pro  | `shop-home`, `shop-product`, `shop-checkout`                                        | [kit-shop.md](kit-shop.md)           |
| Habit tracker | Pro  | `habit-today`, `habit-detail`                                                       | [kit-habit.md](kit-habit.md)         |
| Water tracker | Pro  | `water-today`, `water-history`                                                      | [kit-water.md](kit-water.md)         |
| Stocks        | Pro  | `stocks-watchlist`, `stocks-detail`                                                 | [kit-stocks.md](kit-stocks.md)       |

<!-- end kit catalogue -->

Additional Pro kits (Video editor, Food ordering, Fitness and Home energy) arrive in later releases; each gets its own recipe here when it ships. Until then, don't name their screens or props.

## Wiring a kit into an app

1. Add the screens you need. The core comes with them.
2. Copy the kit's sample data as the starting point for your own, then replace the content.
3. Write the adapter against your API. Start from the mock (such as `createMockShopAdapter`; each recipe names its own) and replace one method at a time.
4. Add one route per screen and connect the callbacks.
5. Keep the kit's providers near the root: `OverlayProvider` for dialogs, `SheetProvider` for sheets and `FormProvider` for screens with fields.
6. Check the result in light and dark, at a large text size and right to left.

## Don't

- Don't fork a kit screen to change something a prop already controls.
- Don't fetch inside a screen or put an API key in the adapter. Call your own server.
- Don't present a Pro kit's source without a licence; describe it and link its page instead.
