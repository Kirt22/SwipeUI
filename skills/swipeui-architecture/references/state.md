# State: where each piece lives

Decide where state lives before writing code. Every piece of state has exactly one home; everything else derives from it. If the project already uses a library for one of these jobs (Redux Toolkit, Jotai, MobX, SWR, Apollo), keep it and apply the same rules.

| State                   | Home                                                            | Examples                                                                       |
| ----------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Local UI                | `useState` in the view, or the view-model when logic touches it | a sheet is open, a draft field value, the selected tab inside a card           |
| Screen                  | the view-model hook, derived during render                      | filtered and sorted lists, a disabled flag, a formatted total                  |
| Server data             | TanStack Query                                                  | the profile, a feed, prices, anything the server owns                          |
| App-wide client state   | a Zustand store per domain                                      | who is signed in, app preferences, a cart before checkout, onboarding progress |
| Persisted client state  | the same store with `persist`                                   | preferences that survive a restart                                             |
| Secrets                 | `expo-secure-store`, read by the data layer                     | auth tokens, refresh tokens                                                    |
| Navigation              | the route and its params                                        | the id of the item on screen, the selected tab                                 |
| A SwipeUI kit's session | the kit's provider                                              | a chat thread's messages, the music queue                                      |

Two rules decide most cases:

- **The server owns it → the query cache.** Never copy server data into a store or into `useState`. Read it from the query; change it with a mutation.
- **Two places need it at once → lift it, don't sync it.** Shared by siblings: their parent or the view-model. Shared across the app: a store. Never keep two copies aligned with an effect.

## Zustand: app-wide client state

One store per domain, in `shared/stores/` (or the feature, if only one feature uses it). State and the actions that change it live together. Actions are synchronous state changes; I/O happens in the data layer, which calls the action with the result.

```ts
import { create } from 'zustand';

type SessionState = {
  userId: string | null;
  signedIn(userId: string): void;
  signedOut(): void;
};

export const useSessionStore = create<SessionState>()((set) => ({
  userId: null,
  signedIn: (userId) => set({ userId }),
  signedOut: () => set({ userId: null }),
}));
```

- **Read with selectors.** `useSessionStore((s) => s.userId)` re-renders only when `userId` changes. Calling `useSessionStore()` with no selector subscribes to everything; the audit flags it (`store-selector`).
- **Several fields at once:** `useSessionStore(useShallow((s) => ({ userId: s.userId, signedOut: s.signedOut })))`, with `useShallow` from `zustand/react/shallow`.
- **Outside React** (a repository, a navigation guard): `useSessionStore.getState().signedOut()`.
- **In TypeScript,** write `create<State>()(…)` with the extra call; that's how Zustand infers middleware types.
- **Keep stores small and flat.** Derive values in selectors or view-models, not in stored fields that can drift.

### Persisting

```ts
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const usePreferencesStore = create<PreferencesState>()(
  persist((set) => ({ haptics: true, setHaptics: (haptics) => set({ haptics }) }), {
    name: 'preferences',
    storage: createJSONStorage(() => storage),
  }),
);
```

`storage` is any object with `getItem`, `setItem` and `removeItem`. AsyncStorage has that shape; so does a small adapter over MMKV. If the project has neither, ask before adding one. Persist only what must survive a restart, and add a `version` with a `migrate` when the shape changes. Never persist secrets this way.

## TanStack Query: server data

One `QueryClient`, created once and provided at the root with `QueryClientProvider`. Each feature exports its query options from `data/<feature>.queries.ts`, with keys from one factory, so reads, prefetches and invalidations can't drift apart.

```ts
import { queryOptions } from '@tanstack/react-query';

export const profileQueries = {
  all: ['profile'] as const,
  detail: (repository: ProfileRepository, userId: string) =>
    queryOptions({
      queryKey: [...profileQueries.all, userId],
      queryFn: ({ signal }) => repository.get(userId, signal),
    }),
};
```

- **Read in view-models,** with `useQuery(profileQueries.detail(repository, userId))`. The repository comes from a small context (`useRepositories()`), so tests and previews pass an in-memory one; it isn't part of the key. Map `isPending`, `isError` and `data` to the screen's states.
- **Write with `useMutation`.** For an instant feel, update the cache in `onMutate`, roll back in `onError` and refetch in `onSettled`. The example in [../examples/profile-feature.md](../examples/profile-feature.md) shows it.
- **Pass `signal`** to the repository, so leaving a screen cancels its requests.
- **React Native needs two hook-ups at start-up:** `onlineManager.setEventListener` with NetInfo, so queries pause offline, and `focusManager.setFocused` from `AppState`, so data refreshes when the app returns to the foreground. Both are in the example's root layout.
- **Choose `staleTime` per query** from how fast the data changes. Don't set `refetchInterval` on everything.

## Forms

A form's draft is local state: in `useState`, the view-model or the project's form library. Submit it with a mutation. Validate with the same zod schema the repository uses for the API, so the screen and the server agree. Use SwipeUI's field components and their error props for messages, not text you add under them.

## Common mistakes

| Mistake                                                  | Fix                                                 |
| -------------------------------------------------------- | --------------------------------------------------- |
| `useEffect(() => setUser(query.data), [query.data])`     | Read `query.data` directly                          |
| A store with `fetchProfile()` that calls the API         | A query; the store keeps only what the client owns  |
| `isLoading` flags in a store                             | The query's own status                              |
| A context provider for app-wide state that changes often | A Zustand store (context re-renders every consumer) |
| Tokens in AsyncStorage or a persisted store              | `expo-secure-store`, read by the HTTP client        |
| One giant `useAppStore`                                  | One store per domain                                |
