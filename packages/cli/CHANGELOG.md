# Changelog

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
