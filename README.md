<p align="center">
  <a href="https://swipeui.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/banner-dark.webp">
      <img alt="SwipeUI: React Native and Expo components with motion built in. Free and open source." src="./.github/assets/banner-light.webp" width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-111111?style=flat-square"></a>
  <a href="https://www.npmjs.com/package/@swipeui/cli"><img alt="@swipeui/cli on npm" src="https://img.shields.io/npm/v/%40swipeui%2Fcli?style=flat-square&label=%40swipeui%2Fcli&color=111111"></a>
  <a href="https://www.npmjs.com/package/@swipeui/mcp"><img alt="@swipeui/mcp on npm" src="https://img.shields.io/npm/v/%40swipeui%2Fmcp?style=flat-square&label=%40swipeui%2Fmcp&color=111111"></a>
  <a href="https://github.com/Kirt22/SwipeUI/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Kirt22/SwipeUI/ci.yml?branch=main&style=flat-square&label=CI"></a>
  <img alt="106 components" src="https://img.shields.io/badge/components-106-2b54e0?style=flat-square">
  <img alt="Expo SDK 57 and 58" src="https://img.shields.io/badge/Expo%20SDK-57%20%7C%2058-111111?style=flat-square">
  <img alt="iOS and Android" src="https://img.shields.io/badge/platforms-iOS%20%7C%20Android-111111?style=flat-square">
</p>

<p align="center">
  <a href="https://swipeui.app/docs"><b>Docs</b></a>
  &nbsp;·&nbsp;
  <a href="https://swipeui.app/components"><b>Components</b></a>
  &nbsp;·&nbsp;
  <a href="#install"><b>Install</b></a>
  &nbsp;·&nbsp;
  <a href="#ai-tools"><b>AI tools</b></a>
  &nbsp;·&nbsp;
  <a href="https://swipeui.app/pricing"><b>Pro</b></a>
</p>

SwipeUI is a library of React Native and Expo components with motion built in. Every item is TypeScript source that you own: styled with [Uniwind](https://docs.uniwind.dev) classes on a small set of theme tokens and animated on the UI thread with Reanimated 4, with gestures, haptics, light and dark, right-to-left layouts, accessibility roles and labels, and a reduced-motion path. Add anything with the SwipeUI CLI or the shadcn CLI, or copy the files by hand. This repository holds the free, open-source part: **106 components, 3 screens and 5 theme presets**, plus the hooks and libraries they share, the CLI, the MCP server and the design and architecture skills for coding agents. Every component has a live preview at [swipeui.app](https://swipeui.app/components).

## Contents

- [Showcase](#showcase)
- [Install](#install)
- [Usage](#usage)
- [Theming](#theming)
- [Components](#components)
- [Screens](#screens)
- [Hooks and libraries](#hooks-and-libraries)
- [AI tools](#ai-tools)
- [Troubleshooting](#troubleshooting)
- [How updates work](#how-updates-work)
- [Repository layout](#repository-layout)
- [SwipeUI Pro](#swipeui-pro)
- [Contributing](#contributing)
- [License](#license)

## Showcase

A few favourites, recorded from the live previews at [swipeui.app](https://swipeui.app/components). Items marked <sup>Pro</sup> are part of [SwipeUI Pro](https://swipeui.app/pricing) and aren't in this repository; everything else installs from here for free.

<table>
<tr>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/slider"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/slider-dark.webp">
<img alt="Slider: Momentum and snapping, a bubble that rides the thumb and a readout that rolls." src="./.github/assets/showcase/slider-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/slider"><b>Slider</b></a><br>
<sub>Momentum and snapping, a bubble that rides the thumb and a readout that rolls.</sub>
</td>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/billing-toggle"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/billing-toggle-dark.webp">
<img alt="Billing toggle: Plan cards with a gliding ring, savings that roll into the price and a button that follows." src="./.github/assets/showcase/billing-toggle-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/billing-toggle"><b>Billing toggle</b></a><br>
<sub>Plan cards with a gliding ring, savings that roll into the price and a button that follows.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/calendar"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/calendar-dark.webp">
<img alt="Calendar: Months that slide under your finger, and ranges you pick with one hold and drag." src="./.github/assets/showcase/calendar-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/calendar"><b>Calendar</b></a><br>
<sub>Months that slide under your finger, and ranges you pick with one hold and drag.</sub>
</td>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/download-button"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/download-button-dark.webp">
<img alt="Download button: Get folds into a stop ring while the download runs, then settles on done or retry." src="./.github/assets/showcase/download-button-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/download-button"><b>Download button</b></a><br>
<sub>Get folds into a stop ring while the download runs, then settles on done or retry.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/morph-select"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/morph-select-dark.webp">
<img alt="Morph select: A pill that grows into its own list and folds back around your choice." src="./.github/assets/showcase/morph-select-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/morph-select"><b>Morph select</b></a><br>
<sub>A pill that grows into its own list and folds back around your choice.</sub>
</td>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/metric-card"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/metric-card-dark.webp">
<img alt="Metric card: A key number that counts to each new value, with its trend chip and history drawn behind." src="./.github/assets/showcase/metric-card-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/metric-card"><b>Metric card</b></a><br>
<sub>A key number that counts to each new value, with its trend chip and history drawn behind.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/text-field"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/text-field-dark.webp">
<img alt="Text field: A focus ring and halo, floating labels, clear with undo and messages that rise in." src="./.github/assets/showcase/text-field-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/text-field"><b>Text field</b></a><br>
<sub>A focus ring and halo, floating labels, clear with undo and messages that rise in.</sub>
</td>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/header-search"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/header-search-dark.webp">
<img alt="Header search: A glass search button that stretches into a live field and blurs on scroll." src="./.github/assets/showcase/header-search-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/header-search"><b>Header search</b></a><br>
<sub>A glass search button that stretches into a live field and blurs on scroll.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/seat-map"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/seat-map-dark.webp">
<img alt="Seat map: A whole cabin from your layout data: assign seats, switch decks and pinch to zoom." src="./.github/assets/showcase/seat-map-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/seat-map"><b>Seat map</b></a> <sup><a href="https://swipeui.app/pricing">Pro</a></sup><br>
<sub>A whole cabin from your layout data: assign seats, switch decks and pinch to zoom.</sub>
</td>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/receipt-printer"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/receipt-printer-dark.webp">
<img alt="Receipt printer: A receipt that feeds out of a printer slot, tears off with a drag and takes a signature." src="./.github/assets/showcase/receipt-printer-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/receipt-printer"><b>Receipt printer</b></a> <sup><a href="https://swipeui.app/pricing">Pro</a></sup><br>
<sub>A receipt that feeds out of a printer slot, tears off with a drag and takes a signature.</sub>
</td>
</tr>
<tr>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/donut-chart"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/donut-chart-dark.webp">
<img alt="Donut chart: A ring of shares with a readout in the middle." src="./.github/assets/showcase/donut-chart-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/donut-chart"><b>Donut chart</b></a> <sup><a href="https://swipeui.app/pricing">Pro</a></sup><br>
<sub>A ring of shares with a readout in the middle.</sub>
</td>
<td width="50%" valign="top">
<a href="https://swipeui.app/components/slide-to-confirm"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/slide-to-confirm-dark.webp">
<img alt="Slide to confirm: Drag to confirm, with detents, an elastic release and the outcome in place." src="./.github/assets/showcase/slide-to-confirm-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/components/slide-to-confirm"><b>Slide to confirm</b></a> <sup><a href="https://swipeui.app/pricing">Pro</a></sup><br>
<sub>Drag to confirm, with detents, an elastic release and the outcome in place.</sub>
</td>
</tr>
<tr>
<td colspan="2" valign="top">
<a href="https://swipeui.app/blocks/settings-grouped"><picture>
<source media="(prefers-color-scheme: dark)" srcset="./.github/assets/showcase/settings-kit-dark.webp">
<img alt="Settings kit: Three free screens from one schema: grouped settings with a glass search header, detail pages and an account page." src="./.github/assets/showcase/settings-kit-light.webp" width="100%">
</picture></a>
<br><a href="https://swipeui.app/blocks/settings-grouped"><b>Settings kit</b></a><br>
<sub>Three free screens from one schema: grouped settings with a glass search header, detail pages and an account page.</sub>
</td>
</tr>
</table>

## Install

### Requirements

- Expo SDK 57 or 58, or React Native 0.82 or later with Expo modules, on the New Architecture.
- iOS and Android. React Native Web isn't supported.
- Node 20.12 or later for the CLI.
- [Uniwind](https://docs.uniwind.dev) for styling. `init` sets it up; NativeWind isn't supported.

### With the SwipeUI CLI

```sh
npx @swipeui/cli init
npx @swipeui/cli add button switch list-row
```

`init` lists every change and asks before it writes. It sets up Uniwind and Metro, adds `swipeui-theme.css` with the Ink preset, writes `components.json` and adds the `cn` helper. Restart Metro with `npx expo start --clear` afterwards.

`add` copies each item, and the items it depends on, into `components/swipeui/`, then installs the packages they need with `npx expo install`, so the versions match your SDK. Every file starts with a version line such as `// swipeui:button@2.4.0`. Keep it: updates rely on it.

| Command                              | What it does                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------- |
| `init`                               | Sets up Uniwind, Metro, the theme file, `components.json` and the `cn` helper |
| `add <items…>`                       | Copies items and the items they depend on, then installs their packages       |
| `list`                               | Lists every item; `--family <family>` and `--tier free` narrow it             |
| `theme list`, `add`, `set`, `remove` | Manages the presets in your theme file                                        |
| `doctor`                             | Checks your setup and prints a fix for each problem                           |
| `skills list`, `add`                 | Lists the agent skills and adds them to your project                          |

Options include `--dry-run` to see the plan without changing anything, and `--json` for scripts and agents. See the [CLI docs](https://swipeui.app/docs/cli).

### With the shadcn CLI

The registry is in shadcn's format, so the shadcn CLI can read it once it is in `components.json`, where `init` puts it:

```json
{ "registries": { "@swipeui": "https://swipeui.app/r/{name}.json" } }
```

In an Expo app, use the SwipeUI CLI instead. `shadcn add` installs native packages without matching them to your Expo SDK, and the next one you run can stop on a version conflict. It also drops each file's version line, and it doesn't set up the theme or Uniwind.

### Copy and paste

1. Run `npx @swipeui/cli init` once, or set up Uniwind and copy a theme preset into your stylesheet yourself.
2. Copy an item's files from `registry/free/` to the `target` path that [`registry.json`](registry.json) gives each one, together with the items in its `registryDependencies`.
3. Install the packages in its `dependencies` with `npx expo install`.

SwipeUI files import each other through the `@/components/swipeui/…` alias, so keep the `@/*` path alias that Expo projects start with.

<details>
<summary><b>Starting a new Expo app</b></summary>

```sh
npx create-expo-app@latest my-app
cd my-app
npx @swipeui/cli init
npx @swipeui/cli add button
npx expo start --clear
```

When the CLI installs a new native package, rebuild your development build with `npx expo run:ios` or `npx expo run:android`. It tells you when.

</details>

<details>
<summary><b>Bare React Native apps</b></summary>

The same commands work, with three differences:

1. Install Expo modules first: `npx install-expo-modules@latest`.
2. With `@react-native/babel-preset`, add `react-native-worklets/plugin` as the last Babel plugin.
3. Metro doesn't read path aliases outside Expo's CLI, so the CLI writes relative imports.

After new native packages, run `pod install` in `ios/` and rebuild.

</details>

## Usage

Import components from `@/components/swipeui/…` and use them like any of your own:

```tsx
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Avatar } from '@/components/swipeui/ui/avatar';
import { Button } from '@/components/swipeui/ui/button';
import { ListRow } from '@/components/swipeui/ui/list-row';
import { SegmentedControl } from '@/components/swipeui/ui/segmented-control';
import { Switch } from '@/components/swipeui/ui/switch';
import { Text } from '@/components/swipeui/ui/text';

type Range = 'day' | 'week' | 'month';

export default function SettingsScreen() {
  const [notifications, setNotifications] = useState(true);
  const [range, setRange] = useState<Range>('week');

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="gap-6 p-4">
      <View className="flex-row items-center gap-3">
        <Avatar name="Ada Lovelace" size="lg" />
        <View className="flex-1">
          <Text variant="title-2">Ada Lovelace</Text>
          <Text variant="subheadline" className="text-muted-foreground">
            ada@example.com
          </Text>
        </View>
      </View>

      <SegmentedControl<Range>
        accessibilityLabel="Summary range"
        options={[
          { value: 'day', label: 'Day' },
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
        ]}
        value={range}
        onValueChange={setRange}
      />

      <View className="rounded-card border border-border overflow-hidden">
        <ListRow
          title="Notifications"
          trailing={
            <Switch
              accessibilityLabel="Notifications"
              value={notifications}
              onValueChange={setNotifications}
            />
          }
        />
        <ListRow title="Privacy" subtitle="Who can see your activity" onPress={() => {}} />
      </View>

      <Button onPress={() => {}}>Save changes</Button>
    </ScrollView>
  );
}
```

The code is yours: change it, rename it or move it. There's no runtime package to keep in sync.

## Theming

Components read theme tokens, never raw colours. Tokens are CSS variables that Uniwind turns into classes such as `bg-primary`, `rounded-card` and `text-headline`, so changing one restyles everything that uses it, in light and dark.

| Preset      | Look                                                                              |
| ----------- | --------------------------------------------------------------------------------- |
| `ink`       | Pure black and white surfaces, hairline separators and blue actions (the default) |
| `cinema`    | True-black surfaces, rose-red actions and compact corners                         |
| `cupertino` | Grouped neutral surfaces, blue actions and continuous corners                     |
| `ride`      | Clear black-and-white hierarchy, blue actions and generous targets                |
| `tempo`     | Forest-black surfaces, fresh green actions and capsule controls                   |

```sh
npx @swipeui/cli init --theme cinema   # a new project
npx @swipeui/cli theme add tempo       # install another preset
npx @swipeui/cli theme set tempo       # make it the base
```

```tsx
import { ThemeProvider } from '@/components/swipeui/lib/theme';

<ThemeProvider preset="cinema" scheme="system">
  <App />
</ThemeProvider>;
```

- **Motion:** every animation names its job (a role such as `press`, `select` or `overlay`), and your app picks its feel: `smooth`, `snappy`, `springy`, `bouncy` or `none`. Animations run on the UI thread with Reanimated 4, and any interactive item takes a `motion` prop.
- **Reduce Motion and Reduce Transparency:** the system settings always win. Movement turns into short fades, and glass turns into solid surfaces.
- **Your own theme:** `init` keeps the tokens you already have and adds only what's missing.

More in the [theming](https://swipeui.app/docs/theming) and [motion](https://swipeui.app/docs/motion) docs, and on a live phone in the [theme studio](https://swipeui.app/themes).

## Components

106 free components, grouped as on the site. Each name links to its live preview and docs.

[Actions](#actions) (16) · [Inputs](#inputs) (14) · [Selection and pickers](#selection-and-pickers) (22) · [Feedback](#feedback) (13) · [Text and motion](#text-and-motion) (8) · [Effects](#effects) (3) · [Island](#island) (1) · [Cards](#cards) (9) · [Lists and data display](#lists-and-data-display) (8) · [Overlays and iOS modals](#overlays-and-ios-modals) (5) · [Navigation](#navigation) (6) · [Special](#special) (1)

### Actions

| Component                                                                       | Description                                                                                                                                                                                                              | Install                                       |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| [Button](https://swipeui.app/components/button)                                 | A pressable button in five styles and four tones, with a light rim on solid fills, an optional glow, a press wash, labels that morph while the width springs, and loading in place.                                      | `npx @swipeui/cli add button`                 |
| [Button group](https://swipeui.app/components/button-group)                     | Related actions joined on one surface: a shared highlight glides under your finger (slide across to pick), hairlines fade beside it, labels confirm in place without shifting the row, and a chevron opens more actions. | `npx @swipeui/cli add button-group`           |
| [Checkout button](https://swipeui.app/components/checkout-button)               | A full-width checkout action with an exact rolling total and centered payment feedback.                                                                                                                                  | `npx @swipeui/cli add checkout-button`        |
| [Confirm morph](https://swipeui.app/components/confirm-morph)                   | Centered split, second-tap and hold confirmation with colored countdown outlines, asynchronous feedback and timed Undo.                                                                                                  | `npx @swipeui/cli add confirm-morph`          |
| [Copy button](https://swipeui.app/components/copy-button)                       | Copy text, generate a share link or reveal a masked value, with pending and outcome feedback on the control.                                                                                                             | `npx @swipeui/cli add copy-button`            |
| [Download button](https://swipeui.app/components/download-button)               | Caller-owned transfer progress that folds Get into a stop ring, then Success or Retry.                                                                                                                                   | `npx @swipeui/cli add download-button`        |
| [Expanding button group](https://swipeui.app/components/expanding-button-group) | Icon segments where only the selected one shows its label and the rest make room, with Button group's gliding highlight and slide-to-choose.                                                                             | `npx @swipeui/cli add expanding-button-group` |
| [Floating action button](https://swipeui.app/components/fab)                    | A floating action whose extended label can fold separately from scroll hiding.                                                                                                                                           | `npx @swipeui/cli add fab`                    |
| [Hold to confirm](https://swipeui.app/components/hold-to-confirm)               | A continuous intentional hold with a tone fill, detents and safe async confirmation.                                                                                                                                     | `npx @swipeui/cli add hold-to-confirm`        |
| [Icon button](https://swipeui.app/components/icon-button)                       | The Button palette in an icon target with selection morphs, icons that perform, badge counts and three shapes.                                                                                                           | `npx @swipeui/cli add icon-button`            |
| [Icon morph](https://swipeui.app/components/icon-morph)                         | Twenty-five original icon morphs, three level sequences and shared-value scrubbing, with an API for your own geometry.                                                                                                   | `npx @swipeui/cli add icon-morph`             |
| [Quantity button](https://swipeui.app/components/quantity-button)               | A centered Add action that becomes an adjustable stepper with accelerating hold repeat and safe async rollback.                                                                                                          | `npx @swipeui/cli add quantity-button`        |
| [Resend button](https://swipeui.app/components/resend-button)                   | A resend action with an absolute cooldown, rolling time and capped backoff.                                                                                                                                              | `npx @swipeui/cli add resend-button`          |
| [Split button](https://swipeui.app/components/split-button)                     | A joined main action and stable chevron menu, with hold-drag alternatives and optional remembered selection.                                                                                                             | `npx @swipeui/cli add split-button`           |
| [State button](https://swipeui.app/components/state-button)                     | An explicit state graph on a shared Button surface, with optimistic rollback, confirmation and three pending presentations.                                                                                              | `npx @swipeui/cli add state-button`           |
| [Theme switch](https://swipeui.app/components/theme-switch)                     | A light, dark and system scheme control wired to the theme provider: a sliding choice or a morphing icon, with an optional full-screen ripple or bars transition.                                                        | `npx @swipeui/cli add theme-switch`           |

### Inputs

| Component                                                             | Description                                                                                                                                                                    | Install                                  |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| [Expanding search](https://swipeui.app/components/expanding-search)   | A search circle that stretches into a field toward either side, with a cross, a tick or both beside it.                                                                        | `npx @swipeui/cli add expanding-search`  |
| [Field](https://swipeui.app/components/field)                         | The shared field language: a label, a filled surface with a focus ring and halo, and a message row that springs open for helper, error, success and counter text.              | `npx @swipeui/cli add field`             |
| [Form](https://swipeui.app/components/form)                           | A shared keyboard provider, focused-input scroll view and token-coloured keyboard toolbar.                                                                                     | `npx @swipeui/cli add form`              |
| [Inline edit](https://swipeui.app/components/inline-edit)             | A saved text value becomes an editor in place with explicit Save and Cancel actions.                                                                                           | `npx @swipeui/cli add inline-edit`       |
| [Money input](https://swipeui.app/components/money-input)             | Locale-aware currency entry that reports exact integer minor units while retaining incomplete drafts.                                                                          | `npx @swipeui/cli add money-input`       |
| [Number field](https://swipeui.app/components/number-field)           | Bounded numeric entry with step buttons, cancellable hold-repeat and a UI-thread scrub variant.                                                                                | `npx @swipeui/cli add number-field`      |
| [OTP input](https://swipeui.app/components/otp-input)                 | Visual digit cells backed by one native text input for paste and system one-time-code autofill.                                                                                | `npx @swipeui/cli add otp-input`         |
| [Password field](https://swipeui.app/components/password-field)       | Secure entry with an accessible reveal action and platform-specific password-manager hints.                                                                                    | `npx @swipeui/cli add password-field`    |
| [Password strength](https://swipeui.app/components/password-strength) | A local meter of length and character hints with an optional application estimator.                                                                                            | `npx @swipeui/cli add password-strength` |
| [Phone input](https://swipeui.app/components/phone-input)             | Local as-you-type phone formatting, a searchable country dropdown and validated E.164 output.                                                                                  | `npx @swipeui/cli add phone-input`       |
| [Search field](https://swipeui.app/components/search-field)           | Filled search entry with an internal clear icon and an explicit Search submission callback.                                                                                    | `npx @swipeui/cli add search-field`      |
| [Tag input](https://swipeui.app/components/tag-input)                 | Text becomes trimmed unique chips with named removal actions and optional count limits.                                                                                        | `npx @swipeui/cli add tag-input`         |
| [Text field](https://swipeui.app/components/text-field)               | Labelled text entry on a soft filled surface: a primary ring and halo on focus, inset or floating labels, icons, clear with undo, a rolling counter and messages that rise in. | `npx @swipeui/cli add text-field`        |
| [Textarea](https://swipeui.app/components/textarea)                   | A multiline text field that grows to a maximum height, then scrolls.                                                                                                           | `npx @swipeui/cli add textarea`          |

### Selection and pickers

| Component                                                                       | Description                                                                                                                                                                                                            | Install                                       |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| [Billing toggle](https://swipeui.app/components/billing-toggle)                 | A paywall footer: plan cards side by side with a gliding ring and corner check, savings that turn into the amount, a button that follows the plan, and Restore · Terms · Privacy.                                      | `npx @swipeui/cli add billing-toggle`         |
| [Calendar](https://swipeui.app/components/calendar)                             | A month in an elevated card: a chosen-day circle that pulls across to the next pick, months that slide under the finger, today's dot, ranges with week bars, and hold-and-drag picking that turns months at the edges. | `npx @swipeui/cli add calendar`               |
| [Checkbox](https://swipeui.app/components/checkbox)                             | A box that fills and draws its check on, morphs to a dash when mixed, sits on the label's first line, and a group with a tri-state parent, a limit and hold-and-drag ticking.                                          | `npx @swipeui/cli add checkbox`               |
| [Chip](https://swipeui.app/components/chip)                                     | A compact chip in the button language (variants, tones, sizes, shapes) that toggles with a drawn check or acts as a plain button.                                                                                      | `npx @swipeui/cli add chip`                   |
| [Chip group](https://swipeui.app/components/chip-group)                         | Chips that wrap with gliding neighbours, fold behind "+N more" without hiding chosen ones, or scroll in one soft-edged row; single or multiple, with a limit and long-press "only this".                               | `npx @swipeui/cli add chip-group`             |
| [Combobox](https://swipeui.app/components/combobox)                             | A text input whose results open under it: accent-insensitive ranked matching with bold matches, recent picks, server results with a spinner, a create row, keys, and results that stay above the keyboard.             | `npx @swipeui/cli add combobox`               |
| [Date picker](https://swipeui.app/components/date-picker)                       | Shared date API for the OS native picker or a token-aware calendar sheet.                                                                                                                                              | `npx @swipeui/cli add date-picker`            |
| [Date range picker](https://swipeui.app/components/date-range-picker)           | A field that opens a calendar for a range: hold a day and drag (turning months at the edge), shortcuts, a draft until Apply, length limits and a rolling "5 nights".                                                   | `npx @swipeui/cli add date-range-picker`      |
| [Dropdown](https://swipeui.app/components/dropdown)                             | A field that opens its options in an anchored popover or a sheet, with a gliding highlight, drawn checks, a rolling value, hold-drag-release and swipe to cycle.                                                       | `npx @swipeui/cli add dropdown`               |
| [Elastic slider](https://swipeui.app/components/elastic-slider)                 | A slider that stretches with resistance past its ends, grows its thumb, trails a leaning value tag and holds on detents; the end icon swells with the pull.                                                            | `npx @swipeui/cli add elastic-slider`         |
| [Morph select](https://swipeui.app/components/morph-select)                     | A pill that grows into its own option list and folds back, with a gliding highlight, a label that flies back into the pill, automatic search, hold-drag-release and swipe down to close.                               | `npx @swipeui/cli add morph-select`           |
| [Multi select](https://swipeui.app/components/multi-select)                     | A field that opens a list for several choices: chips with a rolling "+N", drawn checks, chosen first, Select all and Clear, a limit, a draft until Done, search and hold-and-drag ticking.                             | `npx @swipeui/cli add multi-select`           |
| [Radio cards](https://swipeui.app/components/radio-cards)                       | Selectable radio cards with a measured sliding selection ring.                                                                                                                                                         | `npx @swipeui/cli add radio-cards`            |
| [Radio group](https://swipeui.app/components/radio-group)                       | Mutually exclusive named choices with rows or card presentation.                                                                                                                                                       | `npx @swipeui/cli add radio-group`            |
| [Range histogram slider](https://swipeui.app/components/range-histogram-slider) | A range slider over a histogram of results: bars inside the range tinted, heights that spring with new data, a rolling "N results" and a tick per bar crossed.                                                         | `npx @swipeui/cli add range-histogram-slider` |
| [Rating](https://swipeui.app/components/rating)                                 | Animated star selection with accessible increment and decrement actions, and a small still row of the same stars for reviews and lists.                                                                                | `npx @swipeui/cli add rating`                 |
| [Segmented control](https://swipeui.app/components/segmented-control)           | Backwards-compatible tab segments with a draggable UI-thread indicator and shared selection motion.                                                                                                                    | `npx @swipeui/cli add segmented-control`      |
| [Slider](https://swipeui.app/components/slider)                                 | A slider with momentum and snapping, a bubble over the thumb, a rolling readout, pressable marks, limit strain, a range gap, end icons and fine scrubbing.                                                             | `npx @swipeui/cli add slider`                 |
| [Switch](https://swipeui.app/components/switch)                                 | An accessible switch with a draggable, stretching thumb and optimistic setting updates.                                                                                                                                | `npx @swipeui/cli add switch`                 |
| [Time picker](https://swipeui.app/components/time-picker)                       | OS-native time entry or accessible custom snap wheels with explicit wall-clock values.                                                                                                                                 | `npx @swipeui/cli add time-picker`            |
| [Toggle group](https://swipeui.app/components/toggle-group)                     | Connected state choices for editing tools, layouts and filters.                                                                                                                                                        | `npx @swipeui/cli add toggle-group`           |
| [Week strip](https://swipeui.app/components/week-strip)                         | Seven days in a row to choose from, with paging by swipe or button, marker dots and a tinted or solid chosen day.                                                                                                      | `npx @swipeui/cli add week-strip`             |

### Feedback

| Component                                                                   | Description                                                                                          | Install                                     |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| [Alert](https://swipeui.app/components/alert)                               | Compact or detailed wrapping status with independent pill/cross controls and a pushing banner.       | `npx @swipeui/cli add alert`                |
| [Avatar](https://swipeui.app/components/avatar)                             | A round photo with an initials fallback when there's no image or it fails to load.                   | `npx @swipeui/cli add avatar`               |
| [Badge](https://swipeui.app/components/badge)                               | A compact status or count label with semantic tones.                                                 | `npx @swipeui/cli add badge`                |
| [Countdown](https://swipeui.app/components/countdown)                       | Deadline-based countdown with rolling digits and a single completion confetti burst.                 | `npx @swipeui/cli add countdown`            |
| [Empty state](https://swipeui.app/components/empty-state)                   | Intrinsic illustration, message and next-action layout.                                              | `npx @swipeui/cli add empty-state`          |
| [Onboarding checklist](https://swipeui.app/components/onboarding-checklist) | Application-owned setup tasks with drawn checks and a completion summary.                            | `npx @swipeui/cli add onboarding-checklist` |
| [Page dots](https://swipeui.app/components/page-dots)                       | Expanding current-page markers with optional named page navigation.                                  | `npx @swipeui/cli add page-dots`            |
| [Progress](https://swipeui.app/components/progress)                         | Determinate linear, circular and segmented progress driven on UI.                                    | `npx @swipeui/cli add progress`             |
| [Skeleton](https://swipeui.app/components/skeleton)                         | Token placeholder shimmer with reduced-motion, background and viewport pause.                        | `npx @swipeui/cli add skeleton`             |
| [Snackbar](https://swipeui.app/components/snackbar)                         | Single-action notifications sharing the toast queue.                                                 | `npx @swipeui/cli add snackbar`             |
| [Spinner](https://swipeui.app/components/spinner)                           | Continuous fading comet with constant rotation and configurable speed.                               | `npx @swipeui/cli add spinner`              |
| [Stepper](https://swipeui.app/components/stepper)                           | Flow position and completion states with optional named step navigation.                             | `npx @swipeui/cli add stepper`              |
| [Toast](https://swipeui.app/components/toast)                               | Compact status notifications with an icon, title, detail and close control at either safe-area edge. | `npx @swipeui/cli add toast`                |

### Text and motion

| Component                                                           | Description                                                                                                                  | Install                                 |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| [Animated counter](https://swipeui.app/components/animated-counter) | UI-thread numeric interpolation with serializable locale formatting and final-value accessibility.                           | `npx @swipeui/cli add animated-counter` |
| [Expandable text](https://swipeui.app/components/expandable-text)   | Line-clamped text with an explicitly labelled disclosure, shown only when needed.                                            | `npx @swipeui/cli add expandable-text`  |
| [Fade in view](https://swipeui.app/components/fade-in-view)         | UI-scroll-linked reveal measured from a separate static wrapper.                                                             | `npx @swipeui/cli add fade-in-view`     |
| [Slot text](https://swipeui.app/components/slot-text)               | Exact display strings roll through staggered reels while preserving shaped scripts and right-to-left text.                   | `npx @swipeui/cli add slot-text`        |
| [Text](https://swipeui.app/components/text)                         | Text on the SwipeUI type scale, with headings announced to screen readers and a context that lets parents set label colours. | `npx @swipeui/cli add text`             |
| [Text morph](https://swipeui.app/components/text-morph)             | Per-character label replacement with intrinsic width transitions and shaped-run fades.                                       | `npx @swipeui/cli add text-morph`       |
| [Text reveal](https://swipeui.app/components/text-reveal)           | A restrained staggered line with whole-run shaping fallbacks.                                                                | `npx @swipeui/cli add text-reveal`      |
| [Text shimmer](https://swipeui.app/components/text-shimmer)         | Token-colour text sweep with viewport/background/reduced-motion pause.                                                       | `npx @swipeui/cli add text-shimmer`     |

### Effects

| Component                                                 | Description                                                                                                                                            | Install                            |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| [Confetti](https://swipeui.app/components/confetti)       | A burst of paper confetti in your theme's colours, from the top, the bottom or both corners.                                                           | `npx @swipeui/cli add confetti`    |
| [Icon effect](https://swipeui.app/components/icon-effect) | An icon that performs when it is tapped: a heart that swallows a drop, a bell that swings and rings. Use the two that come with it, or write your own. | `npx @swipeui/cli add icon-effect` |
| [Snowfall](https://swipeui.app/components/snowfall)       | Soft snow at six depths over any screen, with wind, three intensities and a light and dark palette.                                                    | `npx @swipeui/cli add snowfall`    |

### Island

| Component                                                         | Description                                                                               | Install                                |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------- |
| [Island progress](https://swipeui.app/components/island-progress) | Upload or download progress on the Dynamic Island: a ring, a line or steps, with a retry. | `npx @swipeui/cli add island-progress` |

### Cards

| Component                                                           | Description                                                                                                                                                                     | Install                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| [Card stack](https://swipeui.app/components/card-stack)             | A swipeable stack of cards with three layers showing, Pass, Keep and Reset centred below, and a deck that springs back with a stagger.                                          | `npx @swipeui/cli add card-stack`       |
| [Expandable card](https://swipeui.app/components/expandable-card)   | A square tile that opens into a full-width card, in a grid whose other tiles reflow around it and return when it closes.                                                        | `npx @swipeui/cli add expandable-card`  |
| [Flip card](https://swipeui.app/components/flip-card)               | Two faces of one card that turn over in 3D, with the flip button centred below the card instead of on it.                                                                       | `npx @swipeui/cli add flip-card`        |
| [Food card](https://swipeui.app/components/food-card)               | A food category: a round cutout with a soft plate shadow and a centred label, plain or on an outline, filled or elevated surface.                                               | `npx @swipeui/cli add food-card`        |
| [Info card](https://swipeui.app/components/info-card)               | A topic, its description, a chip and a chevron on a deep, softly curved surface, in large, medium and small sizes.                                                              | `npx @swipeui/cli add info-card`        |
| [Metric card](https://swipeui.app/components/metric-card)           | A key number with its trend: a muted title, a tinted trend chip, a very large value that counts to each new number, a description and the metric's history as a line behind it. | `npx @swipeui/cli add metric-card`      |
| [Minimal listing card](https://swipeui.app/components/listing-card) | A minimal listing: a rounded photo that pages sideways with dots, a heart to save it, then the title, price line and a star rating.                                             | `npx @swipeui/cli add listing-card`     |
| [Table card](https://swipeui.app/components/table-card)             | Label and value rows with wrapping text, hairline separators and optional row actions.                                                                                          | `npx @swipeui/cli add table-card`       |
| [Time-of-day card](https://swipeui.app/components/time-of-day-card) | A daily summary over morning, afternoon and night skies that follow the local device clock.                                                                                     | `npx @swipeui/cli add time-of-day-card` |

### Lists and data display

| Component                                                           | Description                                                                                                         | Install                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| [Accordion](https://swipeui.app/components/accordion)               | In-flow disclosure with explicit expanded state and no hidden focusable children.                                   | `npx @swipeui/cli add accordion`        |
| [Carousel](https://swipeui.app/components/carousel)                 | Native paging with overlay navigation, thumbnails and opt-in automatic playback.                                    | `npx @swipeui/cli add carousel`         |
| [Filter bar](https://swipeui.app/components/filter-bar)             | Quick filter chips with inline or sheet-based additional controls.                                                  | `npx @swipeui/cli add filter-bar`       |
| [List row](https://swipeui.app/components/list-row)                 | A row for lists and settings screens with a title, subtitle, leading and trailing content, and an optional chevron. | `npx @swipeui/cli add list-row`         |
| [List section](https://swipeui.app/components/list-section)         | A labelled group of independently accessible rows.                                                                  | `npx @swipeui/cli add list-section`     |
| [Reorderable list](https://swipeui.app/components/reorderable-list) | Variable-height reordering for bounded collections; parent owns scrolling, without edge autoscroll.                 | `npx @swipeui/cli add reorderable-list` |
| [Timeline](https://swipeui.app/components/timeline)                 | Activity history with explicit status text and a reading-direction-aware rail.                                      | `npx @swipeui/cli add timeline`         |
| [Usage meter](https://swipeui.app/components/usage-meter)           | Allowance progress and written category contributions with explicit near/exceeded status.                           | `npx @swipeui/cli add usage-meter`      |

### Overlays and iOS modals

| Component                                                        | Description                                                                                            | Install                              |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------ |
| [Bottom Sheet](https://swipeui.app/components/sheet)             | Present compact tasks, an inset iOS sheet, a blurred backdrop, or a scrollable panel with snap points. | `npx @swipeui/cli add sheet`         |
| [Dialog](https://swipeui.app/components/dialog)                  | Ask for a decision with clear primary and secondary actions, including pending and retry states.       | `npx @swipeui/cli add dialog`        |
| [iOS Native Modal](https://swipeui.app/components/modal-presets) | A themed screen and typed presentation options for a system iOS modal.                                 | `npx @swipeui/cli add modal-presets` |
| [Menu](https://swipeui.app/components/menu)                      | Open the same action collection from a tap, a hold, an anchored panel or an action sheet.              | `npx @swipeui/cli add menu`          |
| [Popover](https://swipeui.app/components/popover)                | Show interactive details or a short hint by anchoring content to a trigger.                            | `npx @swipeui/cli add popover`       |

### Navigation

| Component                                                                             | Description                                                                                                                   | Install                                          |
| ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| [Basic tab bar](https://swipeui.app/components/tab-bar-basic)                         | A clean, standard tab bar with labels, badges and the safe-area inset, for Expo Router and React Navigation.                  | `npx @swipeui/cli add tab-bar-basic`             |
| [Header collapsing](https://swipeui.app/components/header-collapsing)                 | Large title folds into a compact title with UI-thread scroll.                                                                 | `npx @swipeui/cli add header-collapsing`         |
| [Header large title preset](https://swipeui.app/components/header-large-title-preset) | Token-based native-stack large-title options for both routers.                                                                | `npx @swipeui/cli add header-large-title-preset` |
| [Header search](https://swipeui.app/components/header-search)                         | A top bar with a centred title and a glass search button that stretches into a live field; on scroll it turns into a blur.    | `npx @swipeui/cli add header-search`             |
| [Native tabs preset](https://swipeui.app/components/native-tabs-preset)               | SwipeUI's tint, label and badge tokens and a matched SF Symbol and Material Symbol icon set for Expo Router's native tabs.    | `npx @swipeui/cli add native-tabs-preset`        |
| [Top tabs](https://swipeui.app/components/top-tabs)                                   | Tabs for sections inside a screen: a label strip with icons, badges and an underline or pill indicator, over swipeable pages. | `npx @swipeui/cli add top-tabs`                  |

### Special

| Component                                                     | Description                                                                                                                                           | Install                              |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| [Signature pad](https://swipeui.app/components/signature-pad) | A pad you sign with a finger: ink that thins with speed, undo and clear, strokes as data, one SVG path and an image through your own capture adapter. | `npx @swipeui/cli add signature-pad` |

## Screens

3 free screens from the Settings kit, built from one schema that your app owns.

| Screen                                                          | Description                                                                                                                                                       | Install                                 |
| --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| [Settings](https://swipeui.app/blocks/settings-grouped)         | The main settings screen: a glass header with search, an upgrade card, grouped rows with drawn icons, links and Premium locks, and Sign out behind a dialog.      | `npx @swipeui/cli add settings-grouped` |
| [Settings detail](https://swipeui.app/blocks/settings-detail)   | Any settings sub-page from the schema, with a glass Back and theme button, master switches, the theme list and choice lists.                                      | `npx @swipeui/cli add settings-detail`  |
| [Account settings](https://swipeui.app/blocks/settings-account) | Manage account: the photo, name and email that edit in place, the subscription, and deleting the account from a detached sheet sized to its content, with a hold. | `npx @swipeui/cli add settings-account` |

## Hooks and libraries

The shared code under every component. `add` brings in what an item needs, so you rarely install these yourself.

| Name                                                                            | Description                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Ambient motion lifecycle](https://swipeui.app/docs/hooks#use-ambient-motion)   | UI viewport sampling and background/reduced-motion pause for shared ambient effects.                                                                                                                                                                                                                                                                                                        |
| [Chart core](https://swipeui.app/docs/hooks#chart-core)                         | Measured chart geometry, readonly data, formatting, SVG motion and accessible value selection.                                                                                                                                                                                                                                                                                              |
| [cn](https://swipeui.app/docs/hooks#cn)                                         | Joins conditional class names and resolves conflicting Tailwind utilities, including the SwipeUI type scale.                                                                                                                                                                                                                                                                                |
| [Date utilities](https://swipeui.app/docs/hooks#date-utils)                     | Local calendar-day arithmetic and inclusive bounds without UTC day conversion.                                                                                                                                                                                                                                                                                                              |
| [Effects core](https://swipeui.app/docs/hooks#effects-core)                     | Seeded randomness, a one-shot or looping effect clock, measured layout, dot fields and theme tones for full-screen effects.                                                                                                                                                                                                                                                                 |
| [Feedback core](https://swipeui.app/docs/hooks#feedback-core)                   | Typed notice presets, semantic colours and original status glyphs.                                                                                                                                                                                                                                                                                                                          |
| [Island core](https://swipeui.app/docs/hooks#island-core)                       | Shows your own content on the iPhone's Dynamic Island: its place on each phone, one black layer above every screen, and one owner at a time.                                                                                                                                                                                                                                                |
| [Motion](https://swipeui.app/docs/motion)                                       | Shared role springs, generated CSS curves, reduced-motion fallbacks and app-wide feels.                                                                                                                                                                                                                                                                                                     |
| [Overlay host](https://swipeui.app/docs/hooks#overlay-host)                     | Shared modal compositor with scoped hosts, exit retention, topmost dismissal and focus restoration.                                                                                                                                                                                                                                                                                         |
| [Quick actions](https://swipeui.app/docs/hooks#quick-actions)                   | Quick-action rows, the runner behind them and a bottom sheet of them: one action at a time, progress in its row, a retry in place after a failure, shared by menus and sheets.                                                                                                                                                                                                              |
| [Responsive layout](https://swipeui.app/docs/hooks#responsive-layout)           | Container measurement and adaptive composition policy for phones and tablets.                                                                                                                                                                                                                                                                                                               |
| [Season](https://swipeui.app/docs/theming#seasons)                              | A seasonal look worn over any preset: snow on buttons and cards, candy-cane borders on pills, holly and a bell, and snow falling over the app, with the theme underneath untouched.                                                                                                                                                                                                         |
| [Selection core](https://swipeui.app/docs/hooks#selection-core)                 | The selection language: one option shape, a gliding highlight, drawn checks, option rows, matching, keys, paint-select, press-drag-release, roll direction, presentation and per-part haptics.                                                                                                                                                                                              |
| [Tab bar core](https://swipeui.app/docs/components/tab-bars)                    | The headless model behind every SwipeUI tab bar: routes, the active tab, badges, accessibility, haptics, hiding for the keyboard, collapse on scroll with control from code, a selection indicator a finger can drag, a slide along any bar, a one-time centre action, fly-to-tab targets, the phone's tilt and full-screen effects between two tabs, for Expo Router and React Navigation. |
| [Tab bar icon](https://swipeui.app/docs/components/tab-bars)                    | A tab's icon with its badge, and the shared tab (icon, one-line label, press and spoken name) that SwipeUI tab bars render.                                                                                                                                                                                                                                                                 |
| [Text segments](https://swipeui.app/docs/hooks#text-segments)                   | Conservative shaping-safe motion segmentation with whole-run fallbacks.                                                                                                                                                                                                                                                                                                                     |
| [Theme](https://swipeui.app/docs/theming#presets)                               | App and subtree presets, light/dark/system schemes, runtime brand overrides and preset haptics.                                                                                                                                                                                                                                                                                             |
| [Tokens](https://swipeui.app/docs/hooks#tokens)                                 | SwipeUI's colour token names, radii, type scale, text limit and touch-target size as TypeScript values, for styles that can't use class names.                                                                                                                                                                                                                                              |
| [useAsyncAction](https://swipeui.app/docs/hooks#use-async-action)               | Latest-run async state with minimum pending time, reset timing and unmount-safe callbacks.                                                                                                                                                                                                                                                                                                  |
| [useControllableState](https://swipeui.app/docs/hooks#use-controllable-state)   | State that works both controlled (value and onValueChange) and uncontrolled (defaultValue), for switches, segmented controls and chips.                                                                                                                                                                                                                                                     |
| [useHaptics](https://swipeui.app/docs/hooks#use-haptics)                        | Selection, impact and notification haptics from expo-haptics, with an off switch that components wire to their haptics prop.                                                                                                                                                                                                                                                                |
| [useReduceTransparency](https://swipeui.app/docs/hooks#use-reduce-transparency) | Tracks the iOS Reduce Transparency setting, so glass and blur surfaces can fall back to solid colours.                                                                                                                                                                                                                                                                                      |

## AI tools

SwipeUI is built to be used from coding agents.

- **MCP server:** `@swipeui/mcp` lets your agent search the catalogue, read each component's guidance and props, get the install commands, read your project's theme and audit the screens it writes. It's read-only, runs on your machine and needs no account or key. Apps that can't run commands can use it [by URL](https://swipeui.app/docs/ai#url).

  ```sh
  claude mcp add swipeui -- npx -y @swipeui/mcp
  ```

  Codex, Cursor, VS Code and other clients start the same `npx -y @swipeui/mcp`; see [AI and MCP](https://swipeui.app/docs/ai) for each one's setup.

- **Claude Code plugin:** `/plugin marketplace add Kirt22/SwipeUI`, then `/plugin install swipeui@swipeui`, adds both skills and the MCP server together. `claude plugin update swipeui@swipeui` brings a newer version.
- **Skills:** `npx skills add Kirt22/SwipeUI` adds [`swipeui-design`](skills/swipeui-design), which teaches an agent to compose screens from SwipeUI's components, put your project's own design first and check its work, and [`swipeui-architecture`](skills/swipeui-architecture), which teaches where an app's code goes: feature folders, view-model hooks, state and data.
- **Docs for AI:** [`llms.txt`](https://swipeui.app/llms.txt) indexes everything, [`llms-full.txt`](https://swipeui.app/llms-full.txt) has all the docs in one file, and every page has a markdown version.
- **The CLI for agents:** `npx @swipeui/cli add <item> --json` prints one JSON object and never waits for a prompt.

Setup for each client is in the [AI and MCP docs](https://swipeui.app/docs/ai).

## Troubleshooting

Start with `npx @swipeui/cli doctor`. It checks your SDK, Uniwind, the theme file, Reanimated and every package your SwipeUI files import, and prints a fix for each problem.

<details>
<summary><b>Components render without styles</b></summary>

Your root layout (or `App.tsx`) must import `global.css`, and Metro must restart with a clear cache: `npx expo start --clear`. The same restart applies after adding or removing a theme preset.

</details>

<details>
<summary><b>TypeScript says <code>className</code> doesn't exist</b></summary>

TypeScript learns `className` from `uniwind-types.d.ts`, which Uniwind writes when Metro starts. Start Metro once, or write it now with `npx uniwind generate-artifacts --css ./global.css` (your CSS path).

</details>

<details>
<summary><b>Animations don't run, or Reanimated reports a missing plugin</b></summary>

Expo's Babel preset adds the worklets plugin for you. In a bare React Native app, add `react-native-worklets/plugin` as the last Babel plugin and restart Metro with a clear cache. If Reduce Motion is on, SwipeUI swaps movement for short fades on purpose; Reanimated reads that setting when the app starts.

</details>

<details>
<summary><b>A native module is missing after <code>add</code></b></summary>

The CLI installed a new native package. Rebuild your development build with `npx expo run:ios` or `npx expo run:android`, or `pod install` in `ios/` for a bare app.

</details>

<details>
<summary><b>Glass looks solid</b></summary>

Liquid Glass needs iOS 26. Earlier iOS versions, Android and Reduce Transparency get the blur or solid fallback, by design.

</details>

<details>
<summary><b>An item installed with shadcn has no version line</b></summary>

shadcn drops the `// swipeui:<item>@<version>` line that updates rely on. Reinstall with `npx @swipeui/cli add <item> --overwrite`.

</details>

<details>
<summary><b>The CLI asks for a licence key</b></summary>

That item is part of SwipeUI Pro. Put your key in `SWIPEUI_LICENSE_KEY` in `.env.local`, and never in a variable that starts with `EXPO_PUBLIC_`, which would ship it inside your app. Free items never need a key.

</details>

## How updates work

New components and fixes ship a few at a time. Each update refreshes the registry at swipeui.app and this repository together, so the code here is what the CLI installs, and [CHANGELOG.md](CHANGELOG.md) lists what changed. Every file's version line says which version you have, and `npx @swipeui/cli add <item> --overwrite` brings one up to date. Star or watch the repository to hear about new components.

## Repository layout

```text
registry/free/               components, screens, hooks and libraries, as the CLI installs them
registry.json                the registry manifest: every item's files, dependencies and version
packages/cli/                @swipeui/cli
packages/mcp/                @swipeui/mcp
packages/registry-core/      the registry schemas and client the CLI and MCP server share
packages/project-core/       the project readers and audit rules the CLI and MCP server share
packages/config/             shared TypeScript, ESLint and Prettier settings
skills/swipeui-design/       the design skill for coding agents
skills/swipeui-architecture/ the architecture skill for coding agents
scripts/check-registry.mjs   checks registry/ against registry.json
```

## SwipeUI Pro

[SwipeUI Pro](https://swipeui.app/pricing) adds 120 more components and 23 screens on top of this library: screen kits for Messaging, AI assistant, Social, Music, Habit tracker, Stocks, Shop and Water tracker; icon effects for 26 icons, from a like to a send button; 13 Living Island components for the iPhone's Dynamic Island; richer charts; and special pieces such as seat maps and receipt printers. They follow the same rules as everything here: plain source you own, both themes, accessibility and a reduced-motion path. They install with the same CLI and a licence key.

Everything in this repository stays free and MIT licensed.

## Contributing

Bug reports, fixes and component ideas are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first, and please follow the [code of conduct](CODE_OF_CONDUCT.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 SwipeUI
