# SwipeUI design: always-on rules

Paste this into `AGENTS.md`, `CLAUDE.md` or your editor's rules file. It is the short version of the `swipeui-design` skill.

- For any UI work in this project, use the `swipeui-design` skill. If the skill isn't installed and the SwipeUI MCP server is connected, call `get_skill` with no arguments first, then fetch only the reference the task needs.
- This project's design comes first: follow what I ask, then `DESIGN.md` and `.swipeui/profile.json`, then the conventions already in the code. Use SwipeUI's house style only where the project has no opinion.
- Use tokens from the project's theme file. No raw colours, and no spacing or radii off the scale.
- Prefer installed SwipeUI components over new UI. Add missing ones with `npx @swipeui/cli add <item>`.
- Never invent components, props, variants or tokens. Read the item's page or its installed source first.
- Cover loading, empty, error and disabled states. Keep touch targets at 44pt or more and give every control a label.
- Before finishing, run the checklist, look at the result, and tell me what you assumed and what you couldn't verify.
- Ask before changing `DESIGN.md`, `.swipeui/profile.json` or the theme file. Learn from my edits only when I ask.
