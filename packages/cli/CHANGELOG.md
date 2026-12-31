# Changelog

## 0.2.2

- When the registry's network limit stops a download, as when `skills add` runs twice in a row, the CLI waits for it to pass and tries again, up to two more times. It used to stop at once.
- An error never prints a web page. When the answer isn't the registry's own message, the CLI says what happened in its own words.
- Without a licence key, `skills add` names three of the Pro skills and says how many more there are, instead of listing every one.
- After `skills add` installs `swipeui-guide`, the skill that says which of the others to use, it says how to ask for it, and where the three lines are that make an agent open the right skill by itself.

## 0.2.1

- `doctor` no longer tells an app on a newer Expo SDK to go back to an older one. It warns that the SDK is newer than the ones this CLI was tested with.
- When an extra preset lacks variables, `doctor` names it and says to run `theme add <preset>`. It used to say `init`, which completes the base preset only.
- `add` stops with the fix when `components.json` is broken or has no SwipeUI registry, as in a project set up for shadcn only, and in NativeWind projects. It used to add files that couldn't work there.
- `add` names the items in your project that are an older version than what you add may need, with the command that updates them.
- `add` says when an item needs a newer Expo SDK than your project has.
- In a bare React Native app, `add` says when the packages it installs need the worklets Babel plugin or Expo modules.
- Clearer next steps: where your licence key is, the presets when `--theme` or `theme add` gets an unknown one, the families when `list --family` matches none, and how to install when `skills list` finds no skill.
- The supporting items that `list` leaves out follow the current catalogue.

## 0.2.0

- New `skills list` and `skills add [names…]`: agent skills for Claude Code and other coding agents that read `SKILL.md` files. The Design and Architecture skills install without a key; the others come with SwipeUI Pro and use the same `SWIPEUI_LICENSE_KEY` as Pro items.
- `skills add` writes real files to `.claude/skills/` and `.agents/skills/`, or to the folder you pass with `--dir`. A skill folder that differs from the registry is left alone unless you pass `--overwrite`, and the files that removes are listed.
- `skills list` shows each skill's tier and version, and which installed ones have an update.

## 0.1.1

- Reads registry items in any category, so items in categories added after a release, such as AI and Social media, still install.
- `list` leaves out the kits' internal libraries (`screen-core`, `chat-core`, `assistant-core`, `music-core`, `social-core`, `settings-core`, `habit-core` and `stocks-core`). `add` still installs them when a kit needs them.
- Reads the registry's item list entry by entry, so a field the registry adds after a release is ignored instead of stopping `list`, `add` and `theme`.
- When your project already uses another component library's theme, `init` now says "SwipeUI tokens mapped onto your component library's theme variables".
- `init` writes `uniwind-types.d.ts` with your project's own Uniwind (1.8 or later) when the file is missing, so TypeScript knows `className` before Metro first starts. When Uniwind isn't installed yet, as with `--skip-install`, it prints the command instead.
- The package names its source repository, so npm can show where it was built, and packing it always builds the bundle first.

## 0.1.0

- First release: `init`, `add`, `list`, `theme` and `doctor`, with `--json` output for agents and scripts, and `--dry-run` on every command that changes files.
- Copies each item's source into `components/swipeui/`, stamped with its name and version, and installs native packages with `npx expo install` in Expo projects.
- Writes an owned `swipeui-theme.css` with the Ink, Cinema, Ride, Tempo and Cupertino presets, and keeps the token values you already have.
