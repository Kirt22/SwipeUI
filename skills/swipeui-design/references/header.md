# The app header

Every screen of an app wears the same header: a glass circle button at the start, the title in the centre, a glass circle button at the end. Nothing else sits at the top of a screen.

It is the cheapest way to make an app feel designed. The top of every screen answers the same three questions in the same three places (how do I leave, where am I, what can I do here), so the rest of the screen is free for content. Glass keeps that content in view as it scrolls under the bar, and the app reads as one surface instead of a stack of boxes.

Like every house default, it gives way to the project: an app that already has a header of its own keeps it ([profile.md](profile.md)).

## The three places

| Place  | Holds                                                                                                                 |
| ------ | --------------------------------------------------------------------------------------------------------------------- |
| Start  | One glass circle: back on a pushed page, close on the first screen of a flow, nothing or the person's photo on a root |
| Centre | The screen's name in one or two words. It may be pressable, such as "Today" that returns to today                     |
| End    | One glass circle: the screen's one top action (settings, add, share), or search, which opens into a field             |

## Keep it minimal

- **One button a side.** A second action goes in a menu behind the end button, or into the content. A row of icons at the top is a toolbar, and a phone screen has no room for one.
- **No top block of your own.** No date over a large title, greeting row, avatar strip or second bar under the header. A date or section name goes in the centre. If the screen needs a large title, it is the first thing in the content and the bar takes the name over on scroll (below).
- **No surface at rest.** By default the bar has no fill, border or shadow until content scrolls under it; then it is a blur of that content. The two buttons are the only glass on it. Where a photo or a colour fills the top of the page, let it run up behind the bar with `backdrop="clear"`: the blur then deepens softly toward the top of the screen, under a light wash of the page's background, with no line at its foot.
- **The same on every screen.** Back is always at the start and the action always at the end, on the screens you add beside a kit's too. A screen that needs no action leaves the end empty instead of inventing one.
- **The main action is not up here.** The header's action is secondary: settings, search, add. The screen's primary action stays in the content or pinned at the bottom ([composition.md](composition.md#screen-structure)).
- **Icons, not words.** Each button is one icon with an `accessibilityLabel` that says what it does.

## Building it

Install the free Header search, and Collapsing header for its `useHeaderScroll` (`npx @swipeui/cli add header-search header-collapsing`). Float the bar over the content and pad the content by its height, so the blur has something to show:

```tsx
const insets = useSafeAreaInsets();
const header = useHeaderScroll(); // from header-collapsing

<Animated.ScrollView
  onScroll={header.onScroll}
  contentContainerStyle={{ paddingTop: headerSearchHeight(insets.top) + 4 }}
>
  {content}
</Animated.ScrollView>
<HeaderSearch
  title="Trips"
  search={false}
  insetTop={insets.top}
  scrollY={header.scrollY}
  leading={<HeaderSearchButton icon={<BackIcon />} accessibilityLabel="Back" onPress={goBack} />}
  trailing={<HeaderSearchButton icon={<PlusIcon />} accessibilityLabel="New trip" onPress={addTrip} />}
  style={{ position: 'absolute', top: 0, left: 0, right: 0 }}
/>
```

| The screen                          | Configure                                                                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Plain title bar                     | `search={false}`, with your button in `trailing`                                                             |
| Searches its own content            | Leave `search` on and pass `searchProps`; show results while `onActiveChange` reports true                   |
| The title does something            | `onTitlePress`, and `messages.titleHint` to say what for screen readers                                      |
| Opens on its own large title        | `revealTitleOnScroll` with `scrollY`, and `revealTitleAt` where that title has scrolled under the bar        |
| The title should stay on scroll     | `fadeTitleOnScroll={false}`                                                                                  |
| Glass behind the bar from the start | `backdrop="glass"`                                                                                           |
| A photo or a tint fills the top     | `backdrop="clear"` over content that starts at the top of the screen; `backdropColor` where there is no blur |

Use `HeaderSearchButton` for both buttons so they match the search button: every circle is 48 points. The row mirrors in right-to-left layouts. Reduce Transparency, and Android without a `blurTarget`, get a solid bar; Reduce Motion makes the search open and close at once. Read the item's page before using a prop not listed here.

## When the screen is a kit's

Most kit screens already wear this header; AI assistant, Social and Music draw their own. Give your own screens beside them the same one, with the same icons for the same actions. Where a kit screen has a `header` prop, `header="none"` lets it sit under a native header: use one or the other, never both ([blocks.md](blocks.md)).

## Check

- Does every screen have the same header, with back and the action in the same places?
- Is there anything else at the top of the screen? Move it into the centre, the content or a menu.
- Is the screen's name on screen twice at rest? Use `revealTitleOnScroll`.
- Does each button have a label, and a target of at least 44pt on iOS and 48dp on Android?
