# Performance

Measure before optimising, and fix the cause rather than adding memoisation everywhere. Most slow screens come from a few causes below.

## Re-renders

- **Select narrowly.** A store hook with a selector re-renders only when its slice changes; a whole-store subscription re-renders on every change.
- **Split state by how often it changes.** A value that changes many times a second (a drag, a recording level, a scroll offset) lives in a Reanimated shared value or an external store read with `useSyncExternalStore`, so only the part that shows it updates.
- **Context is for values that rarely change** (a theme, a repository, a flow's adapter). App-wide state that changes often belongs in a store.
- **Check for the React Compiler** (`experiments.reactCompiler` in Expo's app config). With it on, don't hand-write `useMemo`, `useCallback` or `memo` unless a measurement shows a need. Without it, memoise list rows and the handlers you pass to them.
- **Never set state in `onScroll`.** Drive scroll-linked effects with Reanimated's scroll handlers.

## Lists

- Use a virtualised list (`FlatList`, `SectionList`, or the list library the project already has) for anything longer than a screen. Never `map` a long array inside a `ScrollView`.
- Give every row a stable `keyExtractor` from the data's id, never the index.
- Keep row components pure and light; move per-row logic into the row's props.
- With `FlatList` or `SectionList`, give fixed-height rows `getItemLayout`. FlashList 2 measures rows itself and takes no size estimates.
- Paginate with the data library (`useInfiniteQuery`), not by growing an array in state.

## Animation

- Run animations on the UI thread with Reanimated; never animate by changing state each frame or through class names.
- Use SwipeUI's motion roles (`useMotion(role)`) so animations share the app's feel.
- Animate `transform` and `opacity`; avoid animating layout properties on long lists.
- Pause ambient animation when the screen is hidden, and respect Reduce Motion.

## Images

- Size images to how they're shown, and give each an explicit aspect ratio, so the layout doesn't jump when it loads.
- Use the image component the project already has, with caching (for example `expo-image`).

## Start-up and navigation

- Keep the root layout light: providers and the navigator, no data loading that blocks the first frame.
- Load heavy screens and rarely used features lazily, through their routes.
- Prefetch the next screen's data with `queryClient.prefetchQuery(…)` when the user is likely to go there.

## Network

- Set `staleTime` per query from how fast the data really changes, so screens don't refetch on every visit.
- Cancel superseded requests with `AbortSignal`.
- Batch or debounce writes the user can fire in quick succession (typing, toggling).

## What you can verify

Re-render counts and list behaviour can be checked with the React DevTools profiler or a performance monitor on a device. Frame rate, memory and start-up time need a real device in a release build. Say which you measured and which you didn't.
