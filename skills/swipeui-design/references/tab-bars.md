# Tab bars

The app's bottom navigation. Native tabs are the base: `native-tabs-preset` (free) gives the system bar, with Liquid Glass on iOS 26, and `native-tabs-action` (Pro) adds a create or compose button beside it. Choose a custom bar only when the app's look needs one, and say why. A project that already has a tab bar keeps it ([profile.md](profile.md)).

## Plugging a bar in

Every custom bar is a `tabBar` for Expo Router's `Tabs` (import it from `expo-router/js-tabs`) and for React Navigation's bottom tabs. Pass it the navigator's props; screens, icons and badges stay as they are.

```tsx
<Tabs tabBar={(props) => <TabBarSpotlight {...props} />} />
```

A bar reads each screen's `tabBarLabel` (or `title`), `tabBarIcon` and `tabBarBadge`, hides while the keyboard is open (`hideOnKeyboard`), pads for the safe area and plays a selection tick (`haptics`). It floats over the content, so pad each scroll view by the bar's own height function (`pixelTabBarHeight`). Keep to five tabs or fewer.

## Behaviours every bar can share

They live in the free `tab-bar-core` (1.8.0), installed with any bar. The slide is on by default, the others off.

- **Slide along the bar.** A finger moves along any custom bar and the tab it lets go on opens, with a tick for each tab crossed; `scrub={false}` turns it off. Aurora, Notch and Glass action need a root `GestureHandlerRootView`. Taps, vertical scrolls and screen readers are untouched, a folded bar doesn't slide, and a drag that starts on a centre button is the button's. When the tabs sit inside a pushed screen, set `fullScreenGestureEnabled: false` on that screen: iOS 26's back swipe wants the same drag, and the left edge still goes back. For a bar you build, use `useTabBarSlide` with `TabBarSlideArea`, never a pan of your own.
- **Collapse on scroll.** The bars listed below take `minimizeOnScroll`: `false` (default), `'hide'` slides it off the bottom, `'fold'` changes it into its own small form. Wrap the navigator in `TabBarScrollProvider` and give each scrolling screen `useTabBarScrollHandler()` as its `onScroll` (with `scrollEventThrottle={16}`; join it to the screen's own handler with `useComposedEventHandler`). Scrolling down collapses the bar and scrolling up, or reaching the top, opens it. `useTabBarMinimizeControl()` gives `expand()` and `minimize()` to open or close it from code. While a screen reader runs no bar collapses, and Reduce Motion makes the change instant. For long feeds and product pages.
- **A one-time centre action.** `useTabBarAction({ label, onAction })` runs work such as Pay or Send once and shows the result inside the button: idle, busy, success, failure. A failure stays until a press retries it; presses while it runs are ignored. It never selects a tab. For a centre button that opens a menu or a sheet, use `quick-actions` instead.
- **Fly to a tab.** Wrap the navigator in `TabBarTargetProvider`. The bar reports each tab's place with `useTabBarTargets().report` and plays its own catch in `onLand`; a screen aims with `useTabBarTarget('bag')`, which gives `frame` and `land()`. Landing never selects the tab and doesn't open a folded bar by itself, so the bar calls `expand()` in its listener. Under Reduce Motion skip the flight and call `land()`. The Shop kit's home and its Bag bar use it ([kit-shop.md](kit-shop.md)).
- **The phone's tilt.** `const { lean, planar, sensor } = useTabBarTilt({ enabled })`; render `{sensor}` inside the bar and read `lean.get()` and `planar.get()` in the bar's own worklets. `lean` is radians: 0 upright, positive when the screen's right edge is lower, the same on iOS and Android. Scale effects by `planar` (1 upright, 0 lying flat); `tabBarTiltSlide(lean, planar)` is the sideways pull. No package or permission; off under Reduce Motion. Under a pushed screen pass `enabled: useIsFocused()`.

To build a bar of your own, use `useTabBar(props)` for the routes (React's `key` is `item.name`, as Expo Router 58 changes `item.key` on a tab's first visit), `useTabIndicator` for a glass or pill indicator that follows a finger, `useTabBarMinimize(mode, motion)` and `useTabBarHideStyle` for the collapse, and `floatingTabBarHeight` for the room it takes.

## An effect between two tabs

`TabTransition` (in `tab-bar-core`) covers the screen while a custom bar changes tabs. Its ready-made effect is Pixel wave (`pixel-wave`, Pro), for games and playful apps.

```tsx
<TabTransition {...props} effect={<PixelWave />}>
  {(bar) => <TabBarPixel {...bar} />}
</TabTransition>
```

- Spread `bar`, not `props`, on the bar. `startOn` is `land` or `press`; `coverBar` covers the bar too.
- Only a tab chosen on the bar plays it, never under Reduce Motion or while a screen reader runs. Native tabs can't.
- The wave takes `shape` (`surge`, `tide`, `melt`), `colors` (`theme` or a set), `pixelSize` and `speed`. Without tabs, call `run(change)` on its `ref`.
- An effect of your own is any element whose `ref` has `run(apply, from)`; the guide at `/docs/guides/tab-bar-behaviours` writes one.

## Icons, and making a bar the app's own

No bar ships an icon set. Each draws the screen's `tabBarIcon` with `{ focused, color, size }`, so any icon works: the project's icon library, its own SVG, a tinted image. Draw with the `color` and `size` given: a photo or a many-coloured logo looks the same selected or not. Keep icons simple and still: Flap draws each up to twelve times. Pixel and Neon draw their own art for common route names (`index`, `home`, `profile`); `icons="own"` turns that off, and `sprites` or `tubes` take the project's own.

The bars listed below share these props: `palette` (flat, or `{ light, dark }`), `iconSize`, `labelClassName`, `labelVisibility`, `maxWidth`, `sideMargin`, `bottomGap` (pass it to the height function too), `scrub`, `motion`, `haptics` and `messages`. They don't read the navigator's `tabBarActiveTintColor`, `tabBarLabelStyle`, `tabBarBadgeStyle` or `tabBarBackground`, and the height is fixed (Pixel's follows `pixelSize`). A screen with `href: null` (Expo Router) or `tabBarItemStyle: { display: 'none' }` (React Navigation) is left out of the bar. For the rest, edit the copied file: each bar's measurements are named constants, listed on its page under "Change it in the file".

## The bars

Pick by the app's character; props and folded forms are in [tab-bar-looks.md](tab-bar-looks.md).

- **Aurora** (`tab-bar-aurora`): a gradient window whose colours roll like a tide.
- **Floating pill** (`tab-bar-floating-pill`): a quiet capsule; the open tab is filled and named.
- **Flap** (`tab-bar-flap`): split-flap departure-board tiles that fall in a cascade.
- **Neon** (`tab-bar-neon`): a dark sign of flickering neon tubes.
- **Orbit** (`tab-bar-orbit`): the tab icons circle the Publish button while its work runs.
- **Pendant** (`tab-bar-pendant`): icons hung on cords like pendant lamps; the row sways on a change.
- **Pixel** (`tab-bar-pixel`): an 8-bit frame with a critter running to the tab.
- **Slab** (`tab-bar-slab`): hard keys with offset shadows, brutalist.
- **Slingshot** (`tab-bar-slingshot`): a Send button seated in a rubber edge; pull, let go, it fires.
- **Slosh** (`tab-bar-slosh`): a glass tank of water that sloshes to the selected tab.
- **Spotlight** (`tab-bar-spotlight`): a stage lamp lighting the selected tab.
- **Bag** (`tab-bar-bag`): the Shop kit's capsule, with a count on the bag.

Outside this group: `tab-bar-basic` (free) is a plain bar, `tab-bar-glass-action` (Pro) puts a round button beside a glass pill, `tab-bar-notch` (Pro) is cut round its centre button, and `tab-bar-action-morph` (Pro) opens quick actions from one. They slide too. Only Glass action collapses: its `minimizeOnScroll` is `true` (default) or `false`.
