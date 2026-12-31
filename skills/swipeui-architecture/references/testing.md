# Testing

Test the parts that hold logic, at the cheapest level that proves it. The MVVM split exists partly so this is easy: pure rules need no rendering, view-models need no screen, and views need only a few checks.

| Part                            | Test with                                                           | Proves                                                                               |
| ------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Model (pure functions, schemas) | plain unit tests                                                    | rules and validation, every edge case                                                |
| Repositories                    | unit tests with a stubbed client or `fetch`                         | mapping, validation, error handling                                                  |
| View-model hooks                | `renderHook` with an in-memory repository and a fresh `QueryClient` | states, derived values, handlers, optimistic updates and rollback                    |
| Stores                          | unit tests on the store's actions; reset state between tests        | transitions                                                                          |
| Views                           | React Native Testing Library, by role and label                     | each state renders, the main actions call their handlers, accessibility labels exist |
| Gestures and flows              | Maestro on a simulator or device                                    | the real interaction, end to end                                                     |

## Setting up

If the project has no test runner, ask before adding one (they're new dependencies), then:

```sh
npx expo install jest-expo jest @testing-library/react-native @types/jest --dev
```

- React Native Testing Library 14 also needs `test-renderer`, at the minor that matches the project's React: 1.3 for React 19.3, 1.2 for 19.2, 1.1 for 19.1. Add it as a dev dependency at that version. It replaces `react-test-renderer`, which is deprecated: remove that if the project has it.
- Keep the Jest version `expo install` picks for the project's SDK: Jest 30 from SDK 58. In an upgrade, move `jest`, `@types/jest` and `jest-expo` at the same time.
- `package.json`: `"jest": { "preset": "jest-expo" }` and a `"test": "jest"` script.
- `tsconfig.json`: `"jest"` in the `types` list of `compilerOptions`, beside anything already listed there. TypeScript 6 loads no global type packages unless they're listed, so without it `it` and `expect` don't typecheck.

## View-models

```tsx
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

it('loads the profile, then shows the new name', async () => {
  const { result } = await renderHook(() => useProfileScreen(), { wrapper: createWrapper() });
  await waitFor(() => expect(result.current.status).toBe('ready'));
  const ready = result.current;
  if (ready.status !== 'ready') throw new Error('The profile should have loaded.');
  await act(() => ready.onRename('Ada'));
  await waitFor(() => expect(result.current.status === 'ready' && result.current.name).toBe('Ada'));
});
```

The full test, with the session set up, is in [the worked example](../examples/profile-feature.md).

- A fresh `QueryClient` per test, made outside the wrapper's render, with retries off and `gcTime: Infinity` for queries and mutations. Tests then share no cache, wait on no retries, and leave no timers that keep Jest running after the last test.
- Keep the narrowed state in a constant (`const ready = result.current`) before using it in a callback: TypeScript forgets a check on `result.current` inside `act(() => …)`.
- In-memory repositories instead of network mocks: they behave like the real thing, so tests survive refactors.
- In React Native Testing Library 14, `render` and `renderHook` return promises; await them. Check the version the project has.

## Views

- Query by role, label and text (`getByRole('button', { name: 'Save' })`), as a person would find things, not by test IDs or styles.
- Render each state the view-model can return, with a fixed view-model value; you're testing the view, not the data.
- Check the actions a person takes call their handlers; leave the handler's logic to the view-model tests.

## What not to test

- SwipeUI's installed components: they ship with their own tests. Test how you configure them only when the configuration holds logic.
- Implementation details: state variable names, render counts (unless performance is the point), class names.
- The library: that TanStack Query caches or that Zustand updates.

## What tests can't tell you

A passing test proves the tested behaviour. It doesn't show that a screen looks right, feels responsive or works with a screen reader on a device. Look at the screen, or say you couldn't, and leave gestures, haptics and native behaviour to a device check.
