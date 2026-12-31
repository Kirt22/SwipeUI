# Kits: SwipeUI screens on real data

A SwipeUI kit (Settings, Messaging and the others) is a set of finished screens that already follow MVVM: each screen is a view with its own view-model hook, and the kit's core holds the types, sample data and a provider. Your job is the model side: give the kit data, and implement its adapter on top of your repositories and stores. Don't rebuild a kit screen, and don't wrap it in a second view-model that copies its state.

For the screens themselves (which kit, which props, which variant), read the design skill's Blocks chapter and the kit's recipe.

## How the parts map

| Kit part                                                                  | Your architecture                                                       |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `<kit>-<screen>.tsx` (view) and its `use-<kit>-<screen>.ts` (view-model)  | Installed as they are; configure them through props                     |
| The kit's `data` prop                                                     | Content you own: from a query, a store or a constant                    |
| The kit's adapter (`SettingsAdapter`, …)                                  | A repository: an object of async methods that do the I/O                |
| The kit's mock adapter (`createMockSettingsAdapter`; its recipe names it) | An in-memory repository: start here, and keep it for previews and tests |
| The kit's provider (`SettingsProvider`, …)                                | Shared state for the flow, mounted in the flow's layout                 |
| Callbacks (`onOpenPage`, `onBack`)                                        | Navigation, passed from the route                                       |

## Wiring, step by step

1. **Install the screens** with the CLI; the core and every component come with them.
2. **Mount the provider in the flow's layout,** around the stack, so every screen in the flow shares one session. One provider per flow, never one per screen.
3. **Start from the mock adapter.** The flow works with sample data before anything is wired.
4. **Implement the adapter one method at a time** on top of your repository. Each method validates its input, calls the repository and lets errors reject: the kit shows its own pending and failure states.
5. **Feed `data` from your model,** a query's data or a store, not a copy kept in sync.
6. **Persist values in `onChange`** when the kit reports changes (Settings does): write them to the store or a mutation there, and pass them back as `values`.

## Example: Settings on a preferences store

```tsx
// app/settings/_layout.tsx
export default function SettingsLayout() {
  const values = usePreferencesStore((s) => s.settings);
  const setSettings = usePreferencesStore((s) => s.setSettings);
  const adapter = useSettingsAdapterImpl(); // your SettingsAdapter, built on repositories
  return (
    <SettingsProvider
      adapter={adapter}
      data={SETTINGS_DATA}
      values={values}
      onChange={(_id, _value, all) => setSettings(all)}
    >
      <Stack screenOptions={{ headerShown: false }} />
    </SettingsProvider>
  );
}
```

```ts
// features/settings/data/settings.adapter.ts
export function createSettingsAdapter(account: AccountRepository): SettingsAdapter {
  return {
    action: async (id, signal) => {
      if (id === 'sign-out') await account.signOut(signal); // a row id from your own Settings data
    },
    checkUsername: (username, signal) => account.checkUsername(username, signal),
    saveProfile: (profile, signal) => account.saveProfile(profile, signal),
    deleteAccount: (signal) => account.delete(signal),
  };
}
```

`useSettingsAdapterImpl` is yours: a small hook that builds the adapter once (`useMemo`) from your repositories and, where a change must show elsewhere, invalidates the matching queries. The adapter's methods and the provider's props here are the Settings kit's real API; for another kit, read its recipe and its installed core before writing anything.

## Rules

- **Keep the kit's state in the kit.** A chat thread's messages, a queue's order or a feed's likes belong to the kit's session. Read them through the kit's hooks if another screen needs them; don't mirror them into a store.
- **The adapter does I/O only.** No navigation, no UI and no secrets in it: call your own server, which holds the keys.
- **Honour cancellation.** Pass the kit's `AbortSignal` through to your repository.
- **Configure, then edit, then compose.** Use props first. If the kit needs something its props don't offer, edit the installed screen (keep its stamp line). Build a new screen only for something no kit does.
