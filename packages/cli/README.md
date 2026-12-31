# @swipeui/cli

[![@swipeui/cli on npm](https://img.shields.io/npm/v/%40swipeui%2Fcli?style=flat-square&label=%40swipeui%2Fcli&color=111111)](https://www.npmjs.com/package/@swipeui/cli) [![MIT licence](https://img.shields.io/badge/license-MIT-111111?style=flat-square)](https://github.com/Kirt22/SwipeUI/blob/main/LICENSE)

![SwipeUI: React Native and Expo components with motion built in](https://raw.githubusercontent.com/Kirt22/SwipeUI/main/.github/assets/banner-light.webp)

Add SwipeUI components and blocks to your Expo or React Native app. The CLI copies the source into your project, so you own and can edit every file.

```sh
npx @swipeui/cli init
npx @swipeui/cli add button
```

Requirements: Node 20.12 or later, Expo SDK 57 or 58 (or React Native 0.82+ with Expo modules), and the New Architecture. Components are styled with [Uniwind](https://docs.uniwind.dev).

## Commands

| Command                     | What it does                                                                                                                                                                              |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `init`                      | Installs Uniwind and Tailwind, wraps `metro.config.js`, imports the owned `swipeui-theme.css` from `global.css`, writes `components.json`, adds the `cn` helper and ignores `.env*.local` |
| `add <items…>`              | Adds items and the items they depend on, then installs their packages                                                                                                                     |
| `list`                      | Lists every item. `--family <family>` and `--tier free\|pro` filter it                                                                                                                    |
| `theme list/add/set/remove` | Lists and manages presets in the owned theme file                                                                                                                                         |
| `doctor`                    | Checks your setup and prints a fix for each problem                                                                                                                                       |
| `skills list`               | Lists the agent skills, their versions and what is installed here                                                                                                                         |
| `skills add [names…]`       | Installs agent skills into `.claude/skills/` and `.agents/skills/`; without names, every skill your key allows                                                                            |

Options: `--cwd <path>`, `-y, --yes` (no prompt), `--dry-run` (show the plan, change nothing), `--overwrite` (replace files that differ from the registry), `--dir <path>` (`skills`: use this one folder), `--skip-install` (print the install command instead of running it), `--json`, `-h, --help`, `-v, --version`.

## What it changes

- Files go to `components/swipeui/…`, under `src/` when your alias or project uses it. Each file starts with a `// swipeui:<item>@<version>` line so future updates can be tracked; keep it.
- Imports between SwipeUI files use your tsconfig alias (such as `@/`) in Expo projects. In apps started with the React Native CLI, whose Metro doesn't read tsconfig paths, they are relative.
- Packages install with `npx expo install` when your project depends on `expo`, so versions match your SDK, and with your package manager otherwise.
- `init` only adds theme tokens that are missing, so your values always win. It recognises shadcn-style tokens and derives the SwipeUI extras from them; when another component library already defines theme variables, it maps the SwipeUI tokens onto them.
- If a file differs from the registry, because you edited it or a newer version is out, `add` leaves it alone and tells you; `--overwrite` replaces it.
- TypeScript learns `className` from `uniwind-types.d.ts`, which Uniwind writes when Metro starts. When that file is missing, `init` writes it with your project's Uniwind (`uniwind generate-artifacts`), so a typecheck works before Metro has run.

Use this CLI rather than `npx shadcn add`. The registry is in shadcn's format, so the shadcn CLI can read it with the `components.json` that `init` writes, but in an Expo app it removes the version line, asks whether to overwrite `cn.ts`, and installs native packages without matching them to your Expo SDK. After that, the next `shadcn add` can fail on a version conflict.

## Agent skills

Skills teach a coding agent how to build with SwipeUI. The Design and Architecture skills are free and need no key; the others come with SwipeUI Pro.

```sh
npx @swipeui/cli skills list
npx @swipeui/cli skills add                  # every skill your key allows
npx @swipeui/cli skills add swipeui-design   # only the ones you name
```

`skills add` works in any folder, before `init` too. It writes each skill to `.claude/skills/<name>/` and `.agents/skills/<name>/`, or only to `<path>/<name>/` with `--dir <path>`. If a skill folder differs from the registry, because you edited it or a newer version is out, it is left alone until you pass `--overwrite`; that replaces the whole folder and lists any files it removes. Pro skills are licensed to you, so keep them out of public repositories.

## For agents and scripts

`--json` prints exactly one JSON object on stdout:

```json
{
  "ok": true,
  "command": "add",
  "dryRun": false,
  "project": {
    "kind": "expo",
    "expoSdk": 58,
    "reactNative": "0.88.2",
    "packageManager": "npm",
    "importStyle": "alias",
    "componentsDir": "src/components/swipeui"
  },
  "files": [{ "path": "src/components/swipeui/ui/button.tsx", "action": "create" }],
  "dependencies": { "installed": ["expo-haptics"], "command": "npx expo install expo-haptics" },
  "notes": [],
  "nextSteps": [],
  "items": [{ "name": "button", "version": "2.5.0" }]
}
```

Some commands add fields of their own, such as `checks` for `doctor`. File actions are `create`, `update`, `skip` and `unchanged`. Errors look like `{ "ok": false, "command": "add", "error": { "code": "not-found", "message": "…", "fix": "…" } }`. Exit codes: 0 success, 1 error, 2 when `doctor` finds problems.

## Environment

| Variable               | Purpose                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| `SWIPEUI_REGISTRY_URL` | Use another registry, such as a local one. The default is `https://swipeui.app`                                 |
| `SWIPEUI_LICENSE_KEY`  | Pro licence key. Keep it in `.env.local`; never use an `EXPO_PUBLIC_` name, which would ship it inside your app |

Pro items and Pro skills need a SwipeUI Pro licence key; see [swipeui.app/pricing](https://swipeui.app/pricing). Free items and the two free skills install without one.

The CLI sends no telemetry. It talks only to the registry and runs your package manager.

Bundled third-party licences are in `dist/THIRD_PARTY_LICENSES.md`.

## Theme presets

`init --theme <ink|cinema|ride|tempo|cupertino>` (Ink is the default) creates `swipeui-theme.css` beside the detected global stylesheet and imports it once. Re-running init preserves edited values. It migrates the old inline SwipeUI block and canonical global token definitions while leaving unrelated selectors and utilities intact.

```sh
npx @swipeui/cli init --theme cinema
npx @swipeui/cli theme list
npx @swipeui/cli theme add ride tempo
npx @swipeui/cli theme set cupertino
npx @swipeui/cli theme remove ride
```

Theme commands support `--json`, `--dry-run`, `--cwd` and `--overwrite`. `theme set` changes unchanged preset values and keeps edits; `--overwrite` replaces those edits. The base preset cannot be removed. The CLI touches only the managed theme block and a recognized literal `extraThemes` list; dynamic Metro configurations get a manual step. Restart Metro with `--clear` after adding or removing themes.

The file includes static metadata for the base name and system font aliases. Editing `--font-display`, `--font-sans` or `--font-mono` changes that role across platforms; the internal aliases select system font names on Android. No font is downloaded. For hand-authored files, `ThemeProvider basePreset` can supply the base name explicitly.

`doctor` checks the file and its import, complete variable sets per scheme and registered extra themes. When another component library already defines `muted` and `accent`, they keep that library's meanings, so they can look different from SwipeUI-only projects. Theme presets are written with these CLI commands, not `shadcn add`.

## Developing

In the [SwipeUI repository](https://github.com/Kirt22/SwipeUI), with Node 22.13 or later and pnpm (through corepack):

```sh
pnpm install
pnpm --filter @swipeui/cli build   # also test, typecheck and lint
node packages/cli/dist/index.mjs init --dry-run --cwd <your-app>
```

Set `SWIPEUI_REGISTRY_URL` to try it against another registry. Changes are listed in [CHANGELOG.md](./CHANGELOG.md).
