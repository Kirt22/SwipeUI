# Changelog

## 0.1.0

First release.

- Ten read-only tools: `get_skill`, `search_components`, `list_components`, `get_component`, `get_install_command`, `list_themes`, `get_theme`, `get_tokens`, `get_profile` and `audit_screen`.
- Three prompts: `build-screen`, `add-feature` and `review`.
- Ships the SwipeUI design skill 0.4.2 and architecture skill 0.1.1, served through `get_skill`.
- `audit_screen` also checks text size safety when the project has SwipeUI's text or tokens: a raw text without the text limit, a layout sized from the raw font scale, and text without a line limit in a fixed-height box.
- Reads only named files inside your project and the paths you audit. It never opens `.env` files, never writes, and never returns Pro source.
- MCP protocol revision 2025-11-25 over stdio. Needs Node 22.13 or later.
