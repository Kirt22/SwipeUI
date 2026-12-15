# Principles: decisions in code

The rules behind the rest of this skill. When something isn't covered elsewhere, decide with these.

## Thin entry points

Routes, layouts, event handlers and adapter methods parse their input, call one function and shape the result. The logic lives below them, where it can be tested without rendering or a network.

## A pure core, with I/O at the edges

Rules (prices, permissions, validation, formatting) are pure functions of their inputs, in `model/`. I/O (HTTP, storage, native modules) happens in the data layer. A pure function is tested with a one-line call; logic tangled with I/O needs mocks and still breaks.

## One home for every piece of state

Each fact is stored once. Everything else is derived during render or in a selector. If two places hold the same value, one of them will be wrong; don't sync copies with effects.

## Derive, don't synchronise

```ts
// Don't: a copy kept in sync by an effect
const [fullName, setFullName] = useState('');
useEffect(() => setFullName(`${first} ${last}`), [first, last]);

// Do: derive it
const fullName = `${first} ${last}`;
```

Effects are for synchronising with something outside React (a subscription, a native module), not for computing values.

## Validate at every boundary

Data from outside the app (APIs, storage, route params, deep links, push payloads) is `unknown` until a zod schema has parsed it. Inside, trust the types.

## One way to do each thing

All HTTP through the one client, all server data through queries, all app-wide state through stores, all UI through SwipeUI components first. A second way to do the same thing doubles what a reader must learn and what can break.

## Don't over-architect

Add a layer, an abstraction or a library only when it removes real duplication or risk. A feature with one screen needs one folder. No interfaces with one implementation "for later" (a repository's in-memory twin counts as a second), no generic helpers for one call site, no configuration layers over components that already take props.

## Composition over configuration

Build screens by composing SwipeUI components, each configured through its own props. Don't wrap a component to rename its props or add a "flexible" layer on top; pass the props where it's used.

## Order and cancel what can race

- **Writes in order.** When writes to the same thing can overlap (likes, reorders), queue them or let the server's answer win; never let a slow early response overwrite a later one.
- **Cancel superseded reads.** Pass `AbortSignal` through, so a new search cancels the old one.
- **Optimistic, with a way back.** Show the change at once, keep what it replaced, and restore it if the write fails.
- **One tap, one write.** Disable or guard a submit while it runs, so a double tap doesn't send twice.

## Keep fast-changing values out of React state

A value that changes many times a second (a drag position, a recording level, a scroll offset) lives in a Reanimated shared value or a small external store read with `useSyncExternalStore`, so only the part that shows it updates, not the whole screen.

## Make the states explicit

Every screen can be loading, empty, failed, partly loaded or full. Model them as a union in the view-model and give each a branch in the view. A screen that only handles "full" isn't finished.

## Fail clearly

Expected failures are typed values with a message for each. Unexpected ones throw, are caught at the query or mutation, and show a retry. Never swallow an error, and never show a raw one.

## Leave it better, not bigger

When you touch a file, fix what the change needs and nothing else. Note other problems in your summary instead of refactoring them uninvited.
