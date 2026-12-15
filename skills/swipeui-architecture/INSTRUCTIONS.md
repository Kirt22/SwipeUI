# SwipeUI architecture: always-on rules

Paste this into `AGENTS.md`, `CLAUDE.md` or your editor's rules file. It is the short version of the `swipeui-architecture` skill.

- For any feature, screen, state or data work in this project, use the `swipeui-architecture` skill. If it isn't installed and the SwipeUI MCP server is connected, call `get_skill` with `skill: "architecture"` first.
- This project's existing architecture and libraries come first. Use the skill's defaults (feature folders, Zustand, TanStack Query, Expo Router) only where the project has no opinion.
- Build UI from SwipeUI components first: an installed one, else one from the catalogue installed with `npx @swipeui/cli add <item>`. Configure and edit it; write new UI only when no item does the job.
- Routes are thin. Views render props and pass events on. A screen's state, derived values and handlers live in its view-model hook (`use-<screen>.ts`). I/O lives in repositories.
- Server data lives in TanStack Query, app-wide client state in a Zustand store per domain, read through selectors. Never copy server data into a store, and never load it in an effect.
- Validate every boundary with zod: API responses, storage, route params, deep links.
- Strict TypeScript, no `any` without a comment, kebab-case files, `use-*.ts` hooks.
- Before finishing, run the typecheck, lint, tests and the audit, and tell me what you couldn't verify. Ask before adding a dependency.
