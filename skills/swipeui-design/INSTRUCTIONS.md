# SwipeUI design: always-on rules

Paste this into `AGENTS.md`, `CLAUDE.md` or your editor's rules file. It is the short version of the `swipeui-design` skill.

- For any UI work in this project, use the `swipeui-design` skill. With SwipeUI's Pro skills installed, open the one whose description fits the request instead, and `swipeui-guide` (Pro) when none clearly does or several do. If the skill isn't installed and the SwipeUI MCP server is connected, call `get_skill` with no arguments first, then fetch only the reference the task needs.
- This project's design comes first: follow what I ask, then `DESIGN.md` and `.swipeui/profile.json`, then the conventions already in the code. Use SwipeUI's house style only where the project has no opinion.
- Settle a screen before choosing its parts. Write down what comes first, the gaps, side margin, corners, text sizes and where the one bright colour goes, then choose components, then measure the screen against it (the skill's `foundations` and `refine` chapters).
- Use tokens from the project's theme file. No raw colours, and no spacing or radii off the scale.
- SwipeUI first: use an installed SwipeUI component, else add one with `npx @swipeui/cli add <item>`. Configure it through its props and tokens, edit its installed source if props aren't enough, and write new UI only when no item does the job.
- Never invent components, props, variants or tokens. Read the item's page or its installed source first.
- Give every app screen the same minimal header, unless the project already has its own: SwipeUI's `header-search` with a glass circle button at the start (back or close), the title centred and one glass circle button at the end. No extra top block, no row of icons.
- Confirm with the right weight: a risky choice with a safer alternative (Delete, where Archive would also do) asks in a minimal bottom sheet offering both; a simple yes or no, such as Sign out, uses a compact dialog. Give a row a subtitle only when its title alone can't say what it does.
- Buttons say what they do ("Save changes", not "Submit"), errors say what happened and what to do next, and nothing on screen is template filler.
- Cover loading, empty, error and disabled states. Keep touch targets at 44pt or more on iOS and 48dp or more on Android, and give every control a label.
- Keep layouts whole at any text size and width: text stops at the text limit (SwipeUI's `Text` applies it; a raw text or input passes `maxFontSizeMultiplier`), text in a box that can't grow has `numberOfLines`, and sizes come from the parent's width, never the device.
- Before finishing, run the checklist, look at the result, and tell me what you assumed and what you couldn't verify.
- Ask before changing `DESIGN.md`, `.swipeui/profile.json` or the theme file. Learn from my edits only when I ask.
