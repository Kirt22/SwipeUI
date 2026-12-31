# Choosing and configuring components

## Choose by the job

Name the job in plain words ("pick one of three plans", "confirm a destructive action", "show progress through setup") and look for the item built for it. Don't choose by appearance.

Where to look, in order of what the environment offers:

1. **The SwipeUI MCP server,** if the client has its catalogue tools (`search_components`, `get_component`). Use whichever tools are actually listed; don't call one that isn't.
2. **The CLI:** `npx @swipeui/cli list` (add `--family <family>`, `--tier free|pro` or `--json`).
3. **The website:** each item has a page with when to use it, when not to, interactions, accessibility and layout notes, examples and a settings table.
4. **The project itself:** `components/swipeui/` (or `src/components/swipeui/`) holds what is already installed. An installed component is the first choice when it fits.

Read "when not to use" before settling. It usually names the better item.

Some jobs have their own chapter: the bottom bar and an effect between tabs ([tab-bars.md](tab-bars.md)), the top of a screen ([header.md](header.md)), a whole screen ([blocks.md](blocks.md)), one piece of a photo app ([social-media.md](social-media.md)), a like, save, follow, send or download button whose icon performs ([icon-effects.md](icon-effects.md)), a celebration ([effects.md](effects.md)), the iPhone's island ([island.md](island.md)) and a holiday look ([seasons.md](seasons.md)).

## Read the real API before writing code

For every item you are about to use, read one of: its installed source file (the exported props type and its doc comments are the API), its item page, or its registry entry. Then use only what you read.

If the information isn't available (the item isn't installed, the page isn't reachable, the tool isn't connected):

- Say so plainly, and name what you couldn't check.
- Install the item and read its source, or ask the user, or choose an item whose API you can read.
- Do not guess a prop name because it would be reasonable. A plausible invented prop is the most common way these builds fail.

## Install, don't rewrite

- Add items with `npx @swipeui/cli add <item>` (several names at once is fine). The CLI copies source into the project and installs native packages with the right versions. Use `--dry-run` to see the plan first.
- The installed files are the user's to edit. Keep the `// swipeui:<item>@<version>` line at the top of each one.
- If the user has edited a file, `add` leaves it alone. Don't pass `--overwrite` without asking.
- Prefer configuring an installed component through its props over wrapping it. Write new UI only when no item does the job, and say that you did.

## Customise, don't replace

SwipeUI components are built to be changed. When one is close but not right, change it rather than writing a new one:

1. **Props and variants first.** Behaviours are separate props, so most changes are one prop.
2. **Then tokens and the theme.** Colour, corners, type and motion come from the theme file and the theme provider; `className` adds layout and spacing.
3. **Then the source.** If props and tokens can't do it, edit its installed source in `components/swipeui/`. Keep the stamp line, change only what the screen needs, and say what you changed. `add` won't overwrite an edited file without `--overwrite`.
4. **New UI last,** composed from SwipeUI parts, and only when no item does the job. Say so in your summary.

Never wrap a component in a new one just to rename or preset its props, and never rebuild one from React Native primitives because its props weren't read first.

## Configure with restraint

- Start from the defaults. Change a prop because the screen needs it, not because it exists.
- Use the variant the project's profile prefers (`preferredVariants`) when there is one.
- Behaviours are separate props in SwipeUI components; turn off what the screen doesn't need rather than hiding it with layout.
- In an app, don't build a configuration layer on top of a component "for flexibility". Pass the props where it is used.

## Free and Pro

- Free items are open source; their code is in the public registry and you can read and install them freely.
- Pro items need a licence. With the user's licence key configured in the environment, the CLI installs them like any other item. Never ask the user to paste a key into the chat, never write it into a file that is committed, and never put it in an `EXPO_PUBLIC_` variable.
- Without a key you can still read a Pro item's public page (what it does, its props and guidance) and recommend it. You cannot reproduce its implementation: don't reconstruct it from the web demo, and don't write a look-alike and present it as the Pro item.
- If a Pro item is the best fit and there is no key, say so, name the closest free item, and let the user choose.
- Don't pick Pro where a free item does the job equally well.

## Theme and feel

Components read tokens from the project's theme file (`swipeui-theme.css`, imported from `global.css`) and motion from the theme provider's feel. Changing how the whole app looks is a theme change (`npx @swipeui/cli theme list|add|set|remove`), not a per-component override. See [house-style.md](house-style.md) for the presets and [motion.md](motion.md) for feels.

## Overlays

Choose Bottom Sheet (`sheet`) for a short task on the current screen, Menu (`menu`) for a set of actions, iOS Native Modal (`modal-presets`) for a separate screen, Dialog (`dialog`) for a decision, and Popover (`popover`) for details or a short hint. See [Sheets and modals](https://swipeui.app/docs/guides/sheets-and-modals) for installable recipes and Spotlight Tour setup.
