# SwipeUI

Open-source React Native components for Expo and React Native apps: tab bars, sheets, cards, inputs, charts and more, with shared themes, motion and haptics. You copy the source into your project, so every file is yours to change.

[Live demos](https://swipeui.app/components) · [Documentation](https://swipeui.app/docs) · [MIT License](LICENSE)

## Get started

Add SwipeUI to an Expo SDK 57 or 58 app, or a React Native 0.82+ app with Expo modules, using the New Architecture:

```sh
npx @swipeui/cli init
npx @swipeui/cli add button
```

`init` sets up [Uniwind](https://docs.uniwind.dev), the theme file, `components.json` and the `cn` helper. `add` copies a component and the items it depends on into `components/swipeui/`, then installs the matching native packages with `npx expo install`. Browse every component in the [catalogue](https://swipeui.app/components); each page has a live preview, the props and examples.

**With the shadcn CLI.** The registry is shadcn-compatible. After `init`, or with this in your `components.json`:

```json
{ "registries": { "@swipeui": "https://swipeui.app/r/{name}.json" } }
```

you can run `npx shadcn add @swipeui/button`. The SwipeUI CLI is still the recommended route: it sets up the theme and Uniwind, and it keeps the version line at the top of each file that future updates rely on.

## For AI coding agents

[`skills/swipeui-design`](skills/swipeui-design) is the SwipeUI design skill, an Agent Skill that teaches your coding agent how to compose screens, choose components and check its work. See [AI tooling](https://swipeui.app/docs/ai).

## What is in this repository

- [`registry/free`](registry/free): the source of every free component, hook and shared library, in the installed form the CLI writes (imports use `@/components/swipeui/…`).
- [`registry.json`](registry.json): the registry manifest, with each item's files, dependencies and version.
- [`skills/swipeui-design`](skills/swipeui-design): the design skill.

This is a snapshot of the free components as of 2026-11-23 (127 items). It is refreshed as new versions ship; the [changelog on each component page](https://swipeui.app/components) says what changed.

To rebuild the installable JSON yourself, with Node 24:

```sh
npx shadcn@4.22.1 build registry.json --output ./r
```

## Contributing

Bug reports and component requests are welcome in [Issues](https://github.com/Kirt22/SwipeUI/issues). Please include your Expo SDK or React Native version, the platform, the component and its version (the `// swipeui:<item>@<version>` line at the top of the file), and the smallest code that shows the problem.

The files here are generated from SwipeUI's main source, so pull requests can't be merged directly. If you have a fix, open an issue with the change and we will bring it in, with credit.

Security problems: email security@swipeui.app instead of opening a public issue.

If SwipeUI helps you build your app, give the repo a star.
