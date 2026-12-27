# Worked example: a profile feature

A Profile tab that loads the signed-in person's profile from an API and lets them rename themselves in place. It shows every layer once: model, data, store, view-model, view, routes and a test. Copy the shape, not the names. Check every API against the versions your project has; these were written against Zustand 5, TanStack Query 5, zod 4, Expo Router 58 and SwipeUI's free `list-section`, `list-row`, `inline-edit`, `skeleton` and `empty-state`.

**Contents:** model, data (repository, queries), shared repositories and session, view-model, view, routes, test, what each layer did.

Install the SwipeUI parts first:

```sh
npx @swipeui/cli add list-section list-row inline-edit skeleton empty-state
```

## Model: `src/features/profile/model/profile.ts`

```ts
import { z } from 'zod';

export const nameSchema = z.string().trim().min(1, 'Enter a name').max(60);

export const profileSchema = z
  .object({ id: z.string(), display_name: z.string(), email: z.email() })
  .transform(({ id, display_name, email }) => ({ id, name: display_name, email }));

export type Profile = z.infer<typeof profileSchema>;
```

## Data: `src/features/profile/data/profile.repository.ts`

```ts
import { request } from '@/shared/api/client';
import { nameSchema, profileSchema } from '../model/profile';
import type { Profile } from '../model/profile';

export type ProfileRepository = {
  get(userId: string, signal?: AbortSignal): Promise<Profile>;
  rename(userId: string, name: string): Promise<Profile>;
};

export function createProfileRepository(): ProfileRepository {
  return {
    get: async (userId, signal) =>
      profileSchema.parse(await request(`/users/${userId}`, { signal })),
    rename: async (userId, name) =>
      profileSchema.parse(
        await request(`/users/${userId}`, {
          method: 'PATCH',
          body: JSON.stringify({ display_name: nameSchema.parse(name) }),
        }),
      ),
  };
}

/** For tests and previews: behaves like the API, in memory. */
export function createMemoryProfileRepository(seed: Profile): ProfileRepository {
  let profile = seed;
  return {
    get: async () => profile,
    rename: async (_userId, name) => (profile = { ...profile, name: nameSchema.parse(name) }),
  };
}
```

## Data: `src/features/profile/data/profile.queries.ts`

```ts
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { Profile } from '../model/profile';
import type { ProfileRepository } from './profile.repository';

export const profileQueries = {
  all: ['profile'] as const,
  detail: (repository: ProfileRepository, userId: string) =>
    queryOptions({
      queryKey: [...profileQueries.all, userId],
      queryFn: ({ signal }) => repository.get(userId, signal),
    }),
};

/** Renames at once on screen, rolls back if the server refuses, then refetches. */
export function useRenameProfile(repository: ProfileRepository, userId: string) {
  const client = useQueryClient();
  const { queryKey } = profileQueries.detail(repository, userId);
  return useMutation({
    mutationFn: (name: string) => repository.rename(userId, name),
    onMutate: async (name) => {
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData<Profile>(queryKey);
      if (previous) client.setQueryData<Profile>(queryKey, { ...previous, name });
      return { previous };
    },
    onError: (_error, _name, onMutateResult) => {
      if (onMutateResult?.previous) client.setQueryData(queryKey, onMutateResult.previous);
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
}
```

## Shared: the repositories and the session

```tsx
// src/shared/api/repositories.tsx
import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { createProfileRepository } from '@/features/profile/data/profile.repository';
import type { ProfileRepository } from '@/features/profile/data/profile.repository';

export type Repositories = { profile: ProfileRepository };

const RepositoriesContext = createContext<Repositories | null>(null);
const live: Repositories = { profile: createProfileRepository() };

export function RepositoryProvider({
  value = live,
  children,
}: {
  value?: Repositories;
  children: ReactNode;
}) {
  return <RepositoriesContext.Provider value={value}>{children}</RepositoriesContext.Provider>;
}

export function useRepositories() {
  const repositories = useContext(RepositoriesContext);
  if (!repositories) throw new Error('useRepositories needs a RepositoryProvider above it.');
  return repositories;
}
```

The session store is the one in [state.md](../references/state.md): `userId`, `signedIn` and `signedOut`.

## View-model: `src/features/profile/hooks/use-profile-screen.ts`

```ts
import { useQuery } from '@tanstack/react-query';
import { useRepositories } from '@/shared/api/repositories';
import { useSessionStore } from '@/shared/stores/session.store';
import { profileQueries, useRenameProfile } from '../data/profile.queries';

export function useProfileScreen() {
  const userId = useSessionStore((s) => s.userId) ?? '';
  const { profile: repository } = useRepositories();
  const query = useQuery({ ...profileQueries.detail(repository, userId), enabled: userId !== '' });
  const rename = useRenameProfile(repository, userId);

  if (query.isPending) return { status: 'loading' } as const;
  if (query.isError) return { status: 'error', retry: () => void query.refetch() } as const;
  return {
    status: 'ready',
    name: query.data.name,
    email: query.data.email,
    // InlineEdit spins while this promise runs and keeps editing with an error if it rejects.
    onRename: async (name: string) => {
      await rename.mutateAsync(name);
    },
  } as const;
}
```

## View: `src/features/profile/screens/profile-screen.tsx`

```tsx
import { EmptyState } from '@/components/swipeui/ui/empty-state';
import { InlineEdit } from '@/components/swipeui/ui/inline-edit';
import { ListRow } from '@/components/swipeui/ui/list-row';
import { ListSection } from '@/components/swipeui/ui/list-section';
import { SkeletonLayout } from '@/components/swipeui/ui/skeleton';
import { useProfileScreen } from '../hooks/use-profile-screen';

export function ProfileScreen({ onOpenNotifications }: { onOpenNotifications: () => void }) {
  const vm = useProfileScreen();
  if (vm.status === 'loading') return <SkeletonLayout preset="profile" />;
  if (vm.status === 'error')
    return <EmptyState preset="load-failed" action={{ label: 'Try again', onPress: vm.retry }} />;
  return (
    <>
      <InlineEdit label="Name" value={vm.name} onSave={vm.onRename} />
      <ListSection>
        <ListRow title="Notifications" chevron onPress={onOpenNotifications} />
      </ListSection>
    </>
  );
}
```

`src/features/profile/index.ts` exports `ProfileScreen` only.

## Routes

```tsx
// src/app/_layout.tsx (the parts this feature needs)
import NetInfo from '@react-native-community/netinfo';
import {
  QueryClient,
  QueryClientProvider,
  focusManager,
  onlineManager,
} from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { RepositoryProvider } from '@/shared/api/repositories';

onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) => setOnline(Boolean(state.isConnected))),
);

export default function RootLayout() {
  const [client] = useState(() => new QueryClient());
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) =>
      focusManager.setFocused(status === 'active'),
    );
    return () => subscription.remove();
  }, []);
  return (
    <QueryClientProvider client={client}>
      <RepositoryProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </RepositoryProvider>
    </QueryClientProvider>
  );
}
```

```tsx
// src/app/profile/index.tsx
import { router } from 'expo-router';
import { ProfileScreen } from '@/features/profile';

export default function ProfileRoute() {
  return <ProfileScreen onOpenNotifications={() => router.push('/profile/notifications')} />;
}
```

The root layout also mounts the app's other providers (the SwipeUI theme, overlay and toast hosts) as [navigation.md](../references/navigation.md) describes. NetInfo is a dependency: ask before adding it.

## Test: `src/features/profile/hooks/use-profile-screen.test.tsx`

```tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { RepositoryProvider } from '@/shared/api/repositories';
import { useSessionStore } from '@/shared/stores/session.store';
import { createMemoryProfileRepository } from '../data/profile.repository';
import { useProfileScreen } from './use-profile-screen';

const seed = { id: 'u1', name: 'Ada', email: 'ada@example' };

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  const value = { profile: createMemoryProfileRepository(seed) };
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <RepositoryProvider value={value}>{children}</RepositoryProvider>
    </QueryClientProvider>
  );
}

it('loads the profile and renames it', async () => {
  useSessionStore.setState({ userId: 'u1' });
  const { result } = await renderHook(() => useProfileScreen(), { wrapper: createWrapper() });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  const ready = result.current;
  if (ready.status !== 'ready') throw new Error('The profile should have loaded.');
  await act(() => ready.onRename('Ada Lovelace'));
  await waitFor(() =>
    expect(result.current.status === 'ready' && result.current.name).toBe('Ada Lovelace'),
  );
});
```

## What each layer did

- The **model** defined the shape once, and the API's `display_name` became `name` in one place.
- The **repository** did all the I/O and validation, with an in-memory twin for the test.
- The **queries** owned caching and the optimistic rename.
- The **store** held only who is signed in.
- The **view-model** turned all of that into three plain states.
- The **view** rendered them with SwipeUI components, editing the name in place.
- The **route** passed navigation in.
