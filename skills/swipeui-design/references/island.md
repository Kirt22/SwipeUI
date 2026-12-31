# Living Island

Black shapes that move in and out of the iPhone's Dynamic Island. They are drawn by the app, so none is a Live Activity: nothing shows outside it. Other phones get a small pill. `island-progress` and `IslandSend` are free, the other thirteen are Pro. Apple's design guidelines advise against drawing attention to the island: use it for what people asked for or wait for, and tell the user once.

## Set up once

1. `IslandProvider` at the root, inside the theme and outside the navigator, with `GestureHandlerRootView` round it, and `SafeAreaProvider` without Expo Router. `IslandToastProvider` and `IslandBagProvider` go inside it.
2. In `app.json`, set `UIViewControllerBasedStatusBarAppearance` to `true` under `ios.infoPlist` and build again. Run `npx expo prebuild` first if there is an `ios` folder.

**Say this before you add that line:** `StatusBar` from React Native and `expo-status-bar` then do nothing on iOS, and the warning may stay hidden. Move light or dark text to `screenOptions={{ statusBarStyle: 'dark' }}` on the navigator.

Without the line, in Expo Go, and in a development build made with `expo-dev-client`, the clock stays: content keeps between it and the signal bars, and a wide panel opens below them. See the full version in a release build: `npx expo run:ios --configuration Release`. Without Expo's config, set the key to `YES` in `Info.plist` and pass `statusBarControl="screen"`. For iPhone 18 Pro's narrower island, add `expo-device`.

## For all of them

- **Nothing shows on the island until asked** (`status`, `active`, `recording`, `add()`). Leave the item mounted and change the prop.
- **One at a time.** The highest rank wins, then the latest: `action` (actions, confirm, record, assistant), `message` (progress, toast, bag, tuck), `activity` (player, timer, tracker). The others wait.
- **One component per event.** Don't repeat the news in a toast or snackbar.
- **One pull per page:** `island-refresh`, `island-actions`, `island-search` or a `RefreshControl`. Open the others from a button, through their `ref`.
- **Another screen on top.** Give refresh, actions and search `enabled={useIsFocused()}`.
- **Never only on the island.** Calls, music and Live Activities draw over it.
- **Pictures that fly** are drawn a second time: with `expo-image` set `cachePolicy="memory-disk"`, or they are empty in the air.
- **Status bar.** `statusBar="keep"` leaves the clock where it is. A screen with the `statusBarHidden` option needs it on the provider too, meanwhile.
- **Sheets** cover the island. On iOS set `overSheets` on the provider; over a full-screen page use `statusBar="keep"`.
- **Touch.** iOS keeps touches on the island, and on the status bar while it shows. Buttons go in the panel.

## Which one, and how

**`island-progress`: work that goes on while people move about.** `status` (`idle`, `busy`, `success`, `error`), `value` 0 to 1 (left out while unknown), `onRetry`; `variant` `ring`, `line` or `steps`. Set `success` when the server has answered. Mount it above the screens; several uploads are one total. For photos or files, put `IslandSend` round each, count `onSent`, and pass the share that has landed as `value`. For a wait on the page, use `progress` or `state-button`.

**`IslandSend`: anything on the page that goes into the island.** It comes with every item here, from `island-core`. Put it round a photo, a card or a button and turn `sent` true; false brings it back. `delay={index * 200}` sends many one after another, `ghost={0.3}` leaves a trace. It keeps its room; what is gone for good leaves your list in `onSent`. Pass `copy` for a video, or for what needs a context of your own.

**`island-toast`: short news, or an Undo.** `islandToast.show('Saved')`; `variant` `compact`, `drop`, `attached`. About seven letters fit beside the island: with a `description` or `action` it opens as a card unless you give `short`. For work, `busy: true`, then `update` with a `tone` (not `neutral`). Not for decisions or field errors.

**`island-refresh`: pull to refresh.** Wrap the list, spread `scrollProps`, return the promise from `onRefresh`. With a data library pass `refreshing` and `failed`. Remove the list's `RefreshControl`. Leave `icon` out for a reload arrow that turns while the app works; one of yours stands still, and must be light on the black drop.

**`island-search`: pull to search, now and then.** Wrap the list, hold `value` and `onChangeText`, filter yourself, give an empty state and a button that calls `ref.open()`. With another pull pass `pull={false}`. Where search is the page's main job, use `search-field`.

**`island-actions`: two or three actions from a pull.** `actions` of `label`, `icon`, `onPress`. `shortLabel` is one word, and `target` a ref to the view it makes. Add a button that calls `ref.open()`. Letting go acts, so ask before deleting.

**`island-timer`: a countdown carried through the app.** `active`, `seconds`; set `active` to false in `onClose`. If the app keeps the time, pass `endsAt` and move it in `onAdd` and `onResume`. `variant` `ring`, `line`, `focus`. Schedule a local notification: nothing rings while the app is closed.

**`island-player`: sound that plays on.** It plays nothing. Pass `track` (stable `id`, light `color`), `playing`, `position`, and change `playing` in `onPlayPause`. If the same song starts again and you pass `position` only on jumps, call `seek(0)` on the `ref`. Not with a docked mini player.

**`island-tracker`: a delivery, ride or order.** `active`, `progress` 0 to 1, `minutes` (left out rather than guessed), `status`; `variant` `delivery`, `ride`, `order`. Set `active` to false in `onClose` and `onHide`. For days, use `timeline`.

**`island-bag`: adding to a bag that is out of sight.** Wrap the picture in `IslandBagPhoto` with `radius` and an opaque background. `add({ count })` takes the app's count, this press included; `update` after a removal, `cancel` when the server says no. Not beside `tab-bar-bag`.

**`island-confirm`: what can't be undone.** It is the button; `variant` `delete`, `pay`, `unlock`. Name what is lost in `label` and `detail`, return a promise from `onConfirm` that rejects on failure, and leave the screen in `onDone`. `hold={false}` asks with two presses. After `waitFor` the outcome is unknown: for money send the same key again. Not a security check.

**`island-record`: a voice recording.** It records nothing: pass `recording` and `level` (a shared value); `variant` `compact`, `bars`, `wave`. For the note to land, add the message as you stop, at opacity 0, pass its ref as `target` and show it in `onLand`. To throw it away, set `cancelled` with `recording={false}`.

**`island-assistant`: what a helper is doing.** It hears and answers nothing. Set `status` (`idle`, `listening`, `thinking`, `answering`, `error`), pass `level` and a plain-text `answer`, keep `streaming` on while it grows, and set `idle` in `onDismiss`. A conversation belongs in `ai-chat`.

**`island-avatar`: the top of a profile.** The whole screen, with `headerShown: false`; `scrollProps` on the list, `renderBar` for back and more (round, 44 to 48 points). `ring`, the default, means a story; otherwise `variant="melt"`. Refresh with a `RefreshControl`.

**`island-tuck`: putting a card or a row away.** `label` says what happens to it. Save in `onTuck`, undo in `onRestore`, remove it in `onClose` only. Pass the list's `gap` and the card's `radius`, and a `copy` of the same size for one with a video, a map or a shadow. `card` goes up, so not where cards fill a scrolling page. A `row` goes sideways; its screen needs `fullScreenGestureEnabled: false`. For a pile, `IslandTuckStack` with all `items` and your own button for `ref.restore()`.
