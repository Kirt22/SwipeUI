# Contributing to SwipeUI

Thanks for helping make SwipeUI better. Bug reports, fixes, accessibility improvements and component ideas are all welcome, and so are fixes to the CLI, the MCP server and the agent skills.

## How this repository works

- **It's generated.** SwipeUI is built in a private repository, where the free and Pro components share one source and the checks that keep Pro code private. Each update of this repository is exported from there as one commit on top of `main`, and [CHANGELOG.md](CHANGELOG.md) lists what it brought.
- **Pull requests are ported, not merged.** When we accept a change, we apply it to the source, and it arrives here with the next update, with you credited as a co-author of that commit. We then close the pull request with a link to it.
- **Open an issue first** for anything bigger than a small fix, so we can agree on the approach before you spend time on it.
- **Search the existing issues** before you open a new one.

Pro components aren't in this repository. Please don't paste Pro source into issues or pull requests; write to [support@swipeui.app](mailto:support@swipeui.app) about them instead.

## Reporting a bug

Use the [bug report form](https://github.com/Kirt22/SwipeUI/issues/new?template=bug_report.yml). The reports we can act on fastest include:

- the component and its version, from the first line of every SwipeUI file, such as `// swipeui:slider@2.1.1`;
- your Expo SDK or React Native version, the platform and OS version, and whether you use a development build or Expo Go;
- the smallest code that shows the problem, and a screen recording for anything about motion or gestures.

## Requesting a component

Use the [component request form](https://github.com/Kirt22/SwipeUI/issues/new?template=component_request.yml). Tell us the job it does and where it sits in your app, and link to apps or designs that do it well.

## Making a change

You need Node 24 (see `.node-version`) and pnpm through Corepack.

```sh
git clone https://github.com/Kirt22/SwipeUI.git
cd SwipeUI
corepack enable pnpm
pnpm install
pnpm test
pnpm typecheck
pnpm lint
pnpm registry:check
```

What's where:

- `registry/free/` holds the components as the CLI installs them. Imports use `@/components/swipeui/…`, and each file starts with its version line; keep it.
- `packages/cli` and `packages/mcp` are the CLI and the MCP server. They share `packages/registry-core` (the registry schemas and client) and `packages/project-core` (reading an app's project and theme, and the audit rules). `packages/config` holds the shared TypeScript, ESLint and Prettier settings.
- `skills/swipeui-design` and `skills/swipeui-architecture` are the design and architecture skills for coding agents.

### Guidelines

- Keep each pull request to one component, block or tool.
- Style with Uniwind classes and the theme tokens only: no raw colours, no spacing or radii off the scale, and corners through the radius roles, so every theme preset applies.
- Run animations on the UI thread with Reanimated. Take springs and durations from `useMotion(role)` rather than literals, and give every animation a reduced-motion path. Glass needs a fallback for Reduce Transparency and for iOS before 26.
- Give interactive parts a role, a label and their state. Keep touch targets at 44 points or more, and support right-to-left layouts and large text sizes.
- Give each behaviour its own prop, with a sensible default and TSDoc that names it.
- Check light and dark, iOS and Android.
- Write copy in sentence case.

`pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm registry:check` run on every pull request.

## Licensing

By contributing, you agree that your contribution is licensed under the [MIT License](LICENSE).

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md). By taking part, you agree to uphold it.
