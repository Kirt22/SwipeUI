# Recipe: the Settings kit (free)

Three screens share one schema, one set of values and one adapter:

| Screen             | Use it for                                                                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings-grouped` | The main settings screen: a glass search header, an upgrade card, grouped rows with drawn icons, links, Premium locks and a Sign out button                            |
| `settings-detail`  | Any sub-page (notifications, appearance, privacy choices, export), and the list of choices behind a select row                                                         |
| `settings-account` | Manage account: photo, name and email that edit in place, the subscription and its usage, deleting the account from a detached sheet sized to its content, with a hold |

Install: `npx @swipeui/cli add settings-grouped settings-detail settings-account`.

## Two variants

- **Full screen:** push the flow like any screen and pass `onBack` to Settings Grouped.
- **iOS modal:** present the flow as a page sheet (`useModalPresets().pageSheet`) and pass `onClose` instead: Close takes the leading corner. Wrap the sheet's stack in its own `SafeAreaProvider` (no status-bar gap) and `OverlayScope` (the sign-out dialog shows over the sheet).

## The header

Every screen draws Header search (free) over its content with the `glass` backdrop: translucent from the start, 48-point glass buttons and a centred title that stays as the content scrolls under it.

- Main screen: Back or Close, the title, and the glass search button that stretches into a field (results from every page replace the list while it has a query).
- Detail and account pages: Back (named by `backLabel`), the title and a glass theme button that flips Light and Dark (`themeButton={false}` or `headerTrailing` replace it).
- `material="opaque"` draws solid buttons; `glassStyle="clear"` draws clear glass. Reduce Transparency always gets the solid surface.

## The schema

`SettingsData` holds an optional `promo` card, `sections` for the main screen, `pages` by id for sub-pages, an optional `profile`, the `account` and a closing `caption`. Each row has an `id` (its key in the values), a `title`, a one-line `subtitle`, an `icon` and a `type`:

- `navigate` opens `page`; `detail` can be worked out from the values or the theme (`(v, { scheme }) => …`); `swatch` adds a dot; `badge` shows a count.
- `toggle` is a switch; `select` is one choice (`presentation: 'list'` opens a page of choices, `'segmented'` picks in the row).
- `link` hands off through `onOpenLink(id, href)` (default: open `href`); `external: true` shows an arrow.
- `action` runs `adapter.action(id)`, such as Export now; `destructive` does too, after its `confirm` dialog, and `presentation: 'button'` draws it as a full-width outlined button (Sign out).
- `value` is read-only text; `custom` draws anything: `render({ value, setValue, values, set, disabled })`.
- `dependsOn: '<toggle id>'` makes a master switch; `locked: true` puts a Premium pill in place of the control and calls `onUnlock(id)`.
- `icon` takes a built-in name drawn for SwipeUI (account, palette, bell, globe, lock, eye-off, export, widgets, haptics, document, document-shield, sliders, heart, megaphone, star, lifebuoy, crown, chart, bug, speaker, image, moon, clock and more) or your own node; `iconTint` is a colour token such as `--color-chart-2`. Never use an icon pack or brand logos.

Upgrades: give the schema `upgrade` words and locked rows and the promo card ask in a dialog with a gradient crown before calling `onUnlock` / `onOpenPromo` (`upgradeDialog={false}` hands over at once). The sign-out confirm shows its two buttons side by side.

An action row with `presentation: 'download'` is a Download Button: it folds into a ring while `adapter.action` runs and calls `onActionComplete` only after its done state has played, so a toast lands after the animation.

Ready-made custom rows: `settingsColorThemeRow()` (colour themes from installed presets, applied through `setPreset`; wrap the settings in `ThemeScope` to keep them inside), `settingsThemeRow()` (System, Light and Dark with swatches, applied live; pair it with `detail: (_v, { scheme }) => settingsThemeLabel(scheme)` on the row that opens it), `settingsTextSizeRow()` and `settingsTimeRangeRow({ id, title, dependsOn })`.

## Content for a consumer app

Follow the sample's naming: Account (Manage account), Personalisation (Appearance, Notifications, Language), Privacy & Data (App lock, Hide previews, Export data), More (Widgets, Haptics), About & Legal (Privacy Policy, Terms of Service, Privacy Choices, Credits), Community (Follow us, Rate the app), Support (Help Center), then Sign out. Every row gets an icon and a one-line subtitle, and nothing leads to the same place twice: no profile row next to a Manage account row.

## Values and the adapter

- Values are controlled (`values` and `onChange(id, value, all)`), shared by `SettingsProvider`, or kept by the screen. Persist them in `onChange`.
- `SettingsAdapter`: `action(id)` for action and destructive rows, `checkUsername(name, signal)` returning `{ available, suggestion? }`, `saveProfile(profile)` and `deleteAccount()`.

## Wiring with Expo Router

```tsx
// app/settings/_layout.tsx
<SettingsProvider data={settingsData} adapter={settingsAdapter} values={values} onChange={(_id, _v, all) => save(all)}>
  <Stack screenOptions={{ headerShown: false }} />
</SettingsProvider>

// app/settings/index.tsx
const open = (page: string) =>
  router.push(page === 'account' ? '/settings/account' : { pathname: '/settings/[page]', params: { page } });
<SettingsGrouped
  onBack={router.back}
  onOpenPage={open}
  onOpenSelect={open}
  onOpenLink={(_id, href) => href && Linking.openURL(href)}
  onUnlock={() => router.push('/paywall')}
  onOpenPromo={() => router.push('/paywall')}
  onActionComplete={() => router.replace('/sign-in')}
/>

// app/settings/[page].tsx
<SettingsDetail page={page} backLabel="Settings" onBack={router.back} onOpenPage={open} onOpenSelect={open} />

// app/settings/account.tsx
<SettingsAccount onBack={router.back} onDeleted={signOut} onManageSubscription={openBilling} />
```

With React Navigation, call `navigation.push('Detail', { page })` in the same callbacks.

## Props that matter

- Settings Grouped: `onBack` or `onClose`, `search`, `showPromo`, `showProfile`, `confirmDestructive`, `onOpenLink`, `onUnlock`, `onOpenPromo`, `material`, `glassStyle`.
- Settings Detail: `page`, `backLabel`, `themeButton`, `closeOnSelect` (off by default, as in the system settings), `onOpenLink`, `onUnlock`.
- Settings Account: `themeButton`, `showSubscription`, `allowDelete` and `deleteHoldDuration`; name and email save field by field through `adapter.saveProfile`, and `account.avatar` is the photo.

## Checks before calling it done

- Every navigate row's `page` exists in `pages`, or your app routes it (such as `account`); every link has an `href` or an `onOpenLink` handler.
- Row ids are unique across every page: values are keyed by them.
- Wrap the app in `OverlayProvider` (dialogs), `SheetProvider` (the delete sheet) and `FormProvider` (the account fields). In a page sheet, give the sheet fixed insets with `top: 0` (a nested `SafeAreaProvider` re-renders on every sheet movement and makes scrolling lag), and `OverlayScope` and its own toast provider inside it.
- Keep sub-page cards free of footer text. Give a row a subtitle only when its title alone can't say what it does; the sample's subtitles show the slot, so drop the ones that repeat their title.
- Open search from the header with a word only a sub-page row contains, turn a master switch off, pick a choice, flip the theme from a page, and press a locked row.
