# Navigation: routes, layouts and headers

Expo Router turns the `app/` folder into the app's navigation. Routes stay thin: a route reads its params, renders one feature screen and passes navigation in as callbacks. Layouts own providers and headers. With React Navigation instead, the same split applies: navigators in `navigation/`, screens from features.

## Thin routes

```tsx
// app/(tabs)/profile/index.tsx
import { router } from 'expo-router';
import { ProfileScreen } from '@/features/profile';

export default function ProfileRoute() {
  return <ProfileScreen onEdit={() => router.push('/profile/edit')} />;
}
```

- A route file has no state, no data loading and no styling beyond what the screen needs to fill the page.
- Screens take navigation as callbacks (`onEdit`, `onDone`), so they work in any navigator, a modal or a test.
- Read params with `useLocalSearchParams()` in the route and validate them with zod before passing them on: a deep link can carry anything.

```tsx
const params = z.object({ id: z.string().min(1) }).safeParse(useLocalSearchParams());
if (!params.success) return <Redirect href="/" />;
return <ItemScreen id={params.data.id} />;
```

## Layouts own the header and the providers

Each stack's `_layout.tsx` sets its header once, in `screenOptions`, so every screen pushed onto it has the same header. That's how a flow stays consistent: a pushed page never picks its own header style.

```tsx
// app/(tabs)/profile/_layout.tsx
export default function ProfileLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
```

- When the screens draw their own header from a SwipeUI header component (as SwipeUI's kits do), set `headerShown: false` here and use the same header component on every screen of the stack. Otherwise, use the native header with the same options for the whole stack.
- Per-screen options are for the title only, set from the screen's data.
- Providers that a flow shares go in that flow's layout; providers the whole app shares go in the root layout.

## The root layout

The root layout composes the app-wide providers, outermost first: gesture root and safe-area provider, then theme, then data (`QueryClientProvider`), then overlays (sheets, toasts) and the root `Stack`. SwipeUI's overlay hosts and providers are mounted once here; `get_install_command` and each item's notes say which an item needs.

## Typed routes

Turn on typed routes in the app config (`experiments.typedRoutes`). `router.push` and `<Link href>` then reject paths that don't exist. Keep route strings in routes and layouts; screens get callbacks.

## Tabs, modals and sheets

- **Tabs:** start from native tabs (SwipeUI's `native-tabs-preset` themes them). A tab's root has a large title at most; its pushed pages don't (see the design skill's screens-and-flows principles).
- **Modals and form sheets** are routes with `presentation` options in the parent layout, so they have URLs and survive deep links. Use SwipeUI's `modal-presets` for the iOS sheet presentations.
- **A short task on the current screen** (pick a value, confirm an action) is a SwipeUI sheet or dialog component, not a route.

## Guards

Guard signed-in screens once, in the root layout, from the session store. Don't check the session in every screen.

```tsx
const signedIn = useSessionStore((s) => s.userId !== null);

return (
  <Stack screenOptions={{ headerShown: false }}>
    <Stack.Protected guard={signedIn}>
      <Stack.Screen name="(app)" />
    </Stack.Protected>
    <Stack.Protected guard={!signedIn}>
      <Stack.Screen name="sign-in" />
    </Stack.Protected>
  </Stack>
);
```

- When a guard turns false, its screens close and leave the history, and the router opens a screen that is still allowed.
- `Stack.Protected` needs Expo SDK 53 or later. On an older SDK, return `<Redirect href="/sign-in" />` from the signed-in group's layout instead.
- **A guard only hides screens.** It runs on the device, so the server must still authorise every request.
