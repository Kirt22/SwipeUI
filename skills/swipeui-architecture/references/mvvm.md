# MVVM: views, view-models and models

Every screen has three parts. Keeping them apart is what lets you restyle a screen without touching its logic, test its logic without rendering it, and change an API without touching either.

| Part           | Is                                                      | Holds                                                             | Never                                           |
| -------------- | ------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------- |
| **View**       | a component: `profile-screen.tsx`                       | layout, SwipeUI components, bindings from the view-model to props | I/O, business rules, derived data worth testing |
| **View-model** | a hook: `use-profile-screen.ts`                         | screen state, derived values, handlers, calls into the data layer | JSX, components, styling                        |
| **Model**      | types, schemas, repositories, queries, stores, adapters | data, validation, I/O, rules that don't depend on a screen        | React rendering                                 |

## The view

```tsx
export function ProfileScreen({ onEdit }: { onEdit: () => void }) {
  const vm = useProfileScreen();
  if (vm.status === 'loading') return <SkeletonLayout preset="profile" />;
  if (vm.status === 'error')
    return <EmptyState preset="load-failed" action={{ label: 'Try again', onPress: vm.retry }} />;
  return (
    <ListSection>
      <ListRow title={vm.name} chevron onPress={onEdit} />
      <ListRow title="Email" trailing={<Text variant="callout">{vm.email}</Text>} />
    </ListSection>
  );
}
```

- It reads one view-model and renders it with SwipeUI components (here `SkeletonLayout`, `EmptyState`, `ListSection`, `ListRow` and `Text`). Read each one's real props, from `get_component` or the installed source, before using them; the props here are real at the time of writing.
- It takes navigation as callbacks from the route (`onEdit`); it doesn't import the router.
- Every state the view-model can be in has a branch: loading, empty, error, ready.
- Small pure formatting is fine in a view (`vm.count.toLocaleString()`); anything with a rule or a test belongs in the view-model or the model.

## The view-model

```ts
export function useProfileScreen() {
  const userId = useSessionStore((s) => s.userId);
  const { profile } = useRepositories();
  const query = useQuery({
    ...profileQueries.detail(profile, userId ?? ''),
    enabled: userId !== null,
  });
  if (query.isPending) return { status: 'loading' } as const;
  if (query.isError) return { status: 'error', retry: () => void query.refetch() } as const;
  return {
    status: 'ready',
    name: displayName(query.data),
    email: query.data.email,
  } as const;
}
```

- It returns a plain object: state, derived values and handlers, typed by a discriminated union when the screen has distinct states. The view switches on `status`.
- It derives during render instead of copying into state (`displayName(query.data)`, not a `useState` kept in sync by an effect).
- Handlers are named for what the user did (`onSave`, `retry`, `toggleNotifications`), not for what they call.
- It talks to the data layer through queries, mutations and stores. It never calls `fetch` itself.
- It imports no components. If it seems to need one, the decision belongs in the view.

## When to skip the view-model

A component that only renders props, or holds one `useState` for a toggle, needs no view-model. Add one when the logic is non-trivial: data loading, more than one piece of state, derived values worth testing, or handlers that call the data layer. Don't create empty layers for symmetry.

## Shared view-models

- **Keep it per screen.** Two screens that share logic share a hook from `features/<f>/hooks/` (`use-profile.ts`), each screen's own view-model calling it.
- **Kits bring their own.** SwipeUI kits already split this way. Each screen ships with its own `use-<kit>-<screen>.ts` view-model and reads a provider; you supply data and an adapter (see [kits.md](kits.md)). Don't wrap a kit screen in a second view-model that duplicates its state.

## Common mistakes

| Mistake                                                     | Fix                                                        |
| ----------------------------------------------------------- | ---------------------------------------------------------- |
| A screen with `useEffect(() => { fetch(...) })`             | A query in the view-model                                  |
| A view-model returning JSX or class names                   | Return state; the view chooses components and tokens       |
| State copied from props or a query into `useState`          | Derive it; keep a draft in state only while the user edits |
| A "god" view-model shared by five screens                   | One per screen, sharing a smaller hook                     |
| A view importing a repository "just for one call"           | Move the call into the view-model                          |
| Business rules (pricing, permissions, validation) in a view | A pure function in `model/`, tested on its own             |
