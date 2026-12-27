# Changelog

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
