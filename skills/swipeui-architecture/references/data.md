# Data: repositories, schemas and errors

All I/O sits at the edge of the app, in a feature's `data/` folder and in `shared/api/`. Everything above it (view-models, views) gets typed, validated data and typed failures, and never sees a raw response.

## The HTTP client (`shared/api/`)

One small client for the whole app: the base URL, the auth header, timeouts and error mapping. Repositories call it; nothing else does.

```ts
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type RequestOptions = Omit<RequestInit, 'headers'> & { headers?: Record<string, string> };

const TIMEOUT_MS = 15_000;

export async function request(path: string, init: RequestOptions = {}): Promise<unknown> {
  const token = await getToken(); // from expo-secure-store, never from a store or a bundle
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (init.signal?.aborted) abort();
  init.signal?.addEventListener('abort', abort); // the caller can still cancel
  const timer = setTimeout(abort, TIMEOUT_MS);
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
    if (!response.ok) throw new ApiError(response.status, await response.text());
    if (response.status === 204) return undefined; // no body to parse
    return await response.json();
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', abort);
  }
}
```

`API_URL` is public configuration (an `EXPO_PUBLIC_` variable is fine for a URL). Keys and secrets never ship in the app: anything that needs one goes through your own server.

## Repositories (`features/<f>/data/<f>.repository.ts`)

A repository is the feature's door to the outside world: it calls the client, validates what comes back and returns domain types. Define it as an interface with a real implementation and an in-memory one, so view-models can be tested and screens can run before the API exists.

```ts
export type ProfileRepository = {
  get(userId: string, signal?: AbortSignal): Promise<Profile>;
  rename(userId: string, name: string): Promise<Profile>;
};

export function createProfileRepository(): ProfileRepository {
  return {
    async get(userId, signal) {
      return profileSchema.parse(await request(`/users/${userId}`, { signal }));
    },
    async rename(userId, name) {
      const body = JSON.stringify({ name: nameSchema.parse(name) });
      return profileSchema.parse(await request(`/users/${userId}`, { method: 'PATCH', body }));
    },
  };
}

export function createMemoryProfileRepository(seed: Profile): ProfileRepository {
  let profile = seed;
  return {
    async get() {
      return profile;
    },
    async rename(_userId, name) {
      profile = { ...profile, name };
      return profile;
    },
  };
}
```

- **Validate every boundary with zod:** API responses, storage reads, route params, deep links, push payloads. A response that doesn't match the schema is a bug to report, not data to render.
- **Map wire names to domain names here** (`display_name` to `name`), once.
- **Take an `AbortSignal`** on every read, so a query can cancel it.
- **Pick the implementation in one place** (the root layout, or a small `shared/api/repositories.ts`), so tests and previews swap it without touching screens.

## Services: only when there's a rule

Most features need no service: the view-model calls queries and mutations, which call the repository. Add `<f>.service.ts` when there's a business rule that spans repositories or must be enforced in one place (checkout totals, permission checks). Services are plain functions that take their repositories as arguments.

## Errors

- **Expected failures are values.** A service or repository that can fail in a known way (a taken username, a declined card, a not-found) returns a typed result: `{ ok: true, value } | { ok: false, error: 'name-taken' }`. Screens show a message for each case.
- **Unexpected failures throw:** a network outage, a 500 or a schema mismatch. The query or mutation catches them, and the screen shows its error state with a retry.
- **Leave no promise unwatched.** React Native warns about an unhandled rejection only while you develop; a released app carries on as if nothing happened. Await the call, or give it a `catch` that tells someone.
- **Where the user sees an error:** in the control that caused it, or as a short toast (the design skill covers which). Never a raw message or status code.
- **Never put** tokens, keys or personal data in thrown messages, logs or analytics.

## Storage

| Data                            | Store it in                                                     |
| ------------------------------- | --------------------------------------------------------------- |
| Tokens, credentials             | `expo-secure-store`                                             |
| Preferences, small app state    | a persisted Zustand store over AsyncStorage or MMKV             |
| Server data for offline reading | the query cache with a persister, if the project needs it       |
| Large or relational local data  | a database the project already uses (for example `expo-sqlite`) |

Ask before adding a storage package the project doesn't have, and say which one and why.
