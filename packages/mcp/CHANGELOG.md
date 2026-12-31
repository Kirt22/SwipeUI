# Changelog

## 0.1.4

- Ships the SwipeUI design skill 0.11.1 and architecture skill 0.1.4. The design skill settles a screen before it chooses components: gaps, corners, side margins, text sizes and colour go on a short sheet first, and the finished screen is measured against it. New through `get_skill`: `foundations`, `type-and-colour` and `refine` (for a screen that works and looks plain).
- The connect-time instructions and the `build-screen` prompt carry the same order.
- `get_skill` knows two more Pro skills for a task by name: `swipeui-guide`, which says which skill to use and what comes next, and `swipeui-polish`.
- The connect-time instructions send an agent to the skills installed in the project first, and to `get_skill` where there are none.
- `get_skill` knows the new Pro skills, one for each component group: where its components normally go in an app and how they are set up there. Ask for one by its name (`swipeui-charts`, or `charts`), its title ("Living Island") or in plain words ("tab bar", "button"), and it answers with a summary and the CLI command that installs it.
- `get_skill`'s description names the Pro skills for a task and says that there is one for each component group, without listing them all. A test keeps every tool's description within the 2,048 characters some clients keep.

## 0.1.3

- Ships the SwipeUI design skill 0.10.0 and architecture skill 0.1.3. New through `get_skill` since design skill 0.8.4: `icon-effects` (icons that play their own animation) and `island` (components for the iPhone's Dynamic Island).
- The supporting items that `search_components` and `list_components` leave out follow the current catalogue.
- `search_components` reads a plural that ends in -ies as its singular: "stories" finds the story tray.
- Speaks MCP protocol revision 2026-07-28 over stdio, as the hosted server does. Clients on an earlier revision, back to 2024-11-05, connect as before.
- Introduces itself with a title, a description, its website and an icon, for clients that show them.
- Tells clients on the new revision that its tool and prompt lists hold for an hour, and no longer promises to announce changes to them: they are fixed for a release, so no client needs to keep a connection open to hear about one.
- The hosted server's connect-time instructions are shorter, so a client that keeps only the first 2,048 characters gets all of them.

## 0.1.2

- `get_skill` knows the Pro skills by name. Ask for one (`swipeui-select`, or `select`) and it says what the skill does and gives the CLI command that installs it with your licence key. The server never holds, fetches or returns a Pro skill's text. The design and architecture skills stay free and are served as before.
- `get_skill` also takes the free skills' full names (`swipeui-design`, `swipeui-architecture`), and a name it doesn't know is answered with the skills it serves.
- Ships the SwipeUI design skill 0.8.4 and architecture skill 0.1.2.

## 0.1.1

- Fixed: `search_components`, `list_components`, `get_component`, `get_install_command`, `list_themes` and `get_theme` answered "The registry's catalog.json isn't valid" once the registry added the Effects category. The catalogue is now read entry by entry: a category or a field added after a release is accepted, and one entry a release can't read never hides the others.
- Ships the SwipeUI design skill 0.6.1. New through `get_skill`: `header` (one minimal glass header on every app screen, built with the free Header search), `seasons` (with the falling snow chosen screen by screen), `effects`, and the Habit tracker and Stocks kit recipes (`kit-habit`, `kit-stocks`).
- The connect-time instructions and the `build-screen` prompt carry the header rule: a glass circle button at the start, the title centred, one glass circle button at the end, and nothing else at the top of a screen.
- The MCP Registry listing also names the hosted server, `https://swipeui.app/api/mcp`, for clients that connect by URL.

## 0.1.0

First release.

- Ten read-only tools: `get_skill`, `search_components`, `list_components`, `get_component`, `get_install_command`, `list_themes`, `get_theme`, `get_tokens`, `get_profile` and `audit_screen`.
- Three prompts: `build-screen`, `add-feature` and `review`.
- Ships the SwipeUI design skill 0.4.2 and architecture skill 0.1.1, served through `get_skill`.
- `audit_screen` also checks text size safety when the project has SwipeUI's text or tokens: a raw text without the text limit, a layout sized from the raw font scale, and text without a line limit in a fixed-height box.
- Reads only named files inside your project and the paths you audit. It never opens `.env` files, never writes, and never returns Pro source.
- MCP protocol revision 2025-11-25 over stdio. Needs Node 22.13 or later.
