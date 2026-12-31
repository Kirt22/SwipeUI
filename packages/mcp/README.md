# @swipeui/mcp

[![@swipeui/mcp on npm](https://img.shields.io/npm/v/%40swipeui%2Fmcp?style=flat-square&label=%40swipeui%2Fmcp&color=111111)](https://www.npmjs.com/package/@swipeui/mcp) [![MIT licence](https://img.shields.io/badge/license-MIT-111111?style=flat-square)](https://github.com/Kirt22/SwipeUI/blob/main/LICENSE)

A read-only [Model Context Protocol](https://modelcontextprotocol.io) server for SwipeUI. It gives coding agents the SwipeUI catalogue, install commands, your project's theme and an audit, and the SwipeUI design and architecture skills, so they build your React Native and Expo screens from SwipeUI components instead of writing new UI.

It runs on your machine over stdio, started by your agent with `npx`. It needs Node 22.13 or later and no account, and it reads the project it starts in.

## Setup

### Claude Code

From your app's folder:

```sh
claude mcp add swipeui -- npx -y @swipeui/mcp
```

Add `--scope project` to share it with your team through `.mcp.json`. SwipeUI's Claude Code plugin adds this server and both skills in one step; see [swipeui.app/docs/ai](https://swipeui.app/docs/ai).

### Codex

```sh
codex mcp add swipeui -- npx -y @swipeui/mcp
```

Or add it to `~/.codex/config.toml`:

```toml
[mcp_servers.swipeui]
command = "npx"
args = ["-y", "@swipeui/mcp"]
```

### Cursor, VS Code and other clients

Most clients take the same entry under `mcpServers`: Cursor in `.cursor/mcp.json`, VS Code in `.mcp.json` at the workspace root. Older VS Code versions read `.vscode/mcp.json`, with `servers` in place of `mcpServers`.

```json
{
  "mcpServers": {
    "swipeui": {
      "command": "npx",
      "args": ["-y", "@swipeui/mcp"]
    }
  }
}
```

Client formats change from time to time, so check your client's MCP docs if a field doesn't match. Any client that runs stdio servers works with the command `npx` and the arguments `-y @swipeui/mcp`.

### In a monorepo

If your client starts servers at the repository root, set `SWIPEUI_PROJECT_ROOT` to your app's folder, for example `"env": { "SWIPEUI_PROJECT_ROOT": "apps/mobile" }`. The project tools also take a `project` sub-folder.

To check it works, ask your agent which SwipeUI components it would use for a settings screen. It should call `search_components` and answer with real item names and install commands.

## What it makes agents do

- **SwipeUI first.** For any UI, use an installed SwipeUI component, else find one in the catalogue and install it with the CLI. Configure it through its props, variants and tokens, and edit its installed source if props aren't enough. Write new UI only when no item does the job.
- **Your design first.** Read your `DESIGN.md`, `.swipeui/profile.json` and theme before SwipeUI's house style.
- **Install through the CLI,** never by copying code, so native packages and dependencies come out right.
- **Audit before finishing:** SwipeUI first, architecture, accessibility and your tokens.

## Tools

| Tool                  | What it returns                                                                                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_skill`           | One file of the SwipeUI design skill (default) or the architecture skill (`skill: "architecture"`). For a Pro skill, its summary and install command                       |
| `search_components`   | Items for a job described in words, free first, each with its install command                                                                                              |
| `list_components`     | The catalogue by category, filtered by category, family, tier or kind                                                                                                      |
| `get_component`       | When to use an item and when not to, examples, props, accessibility, motion and the install command. `source: true` adds a free item's files; Pro source is never returned |
| `get_install_command` | The CLI commands for the items you chose, with notes on development builds, native packages, providers and the Pro licence key                                             |
| `get_tokens`          | Your project's design tokens from `swipeui-theme.css`, with the class to use for each                                                                                      |
| `get_theme`           | Your base and extra presets, Metro's registered themes, and the `ThemeProvider` and `MotionProvider` props in your root layout                                             |
| `list_themes`         | The theme presets, with the commands to add or switch them                                                                                                                 |
| `get_profile`         | Your `DESIGN.md` and a checked `.swipeui/profile.json`                                                                                                                     |
| `audit_screen`        | Provable problems in a file or folder, each with file, line and fix                                                                                                        |

**Prompts:** `build-screen`, `add-feature` and `review`. Clients that support prompts show them as commands; each one runs the workflow above.

## Guarantees

- **Read-only.** It never writes to your project. Agents make edits and install items themselves, with `npx @swipeui/cli`.
- **Never Pro source.** Pro items get their public guide and install command, and Pro skills get a one-line summary and theirs; the CLI delivers both with your licence key. The server doesn't read your `.env` files.
- **Confined.** It reads only named project files and the paths you audit, inside the project folder, and never follows a link out of it.
- **No telemetry.** Its only network requests go to the SwipeUI registry, cached for ten minutes and timed out after eight seconds.
- **Your compiler.** The audit uses your project's own `typescript`; the server bundles none.

## Environment

| Variable               | What it does                                                          |
| ---------------------- | --------------------------------------------------------------------- |
| `SWIPEUI_PROJECT_ROOT` | Your app folder (default: the folder the client starts the server in) |
| `SWIPEUI_REGISTRY_URL` | Another registry's address (default `https://swipeui.app`)            |

The server speaks MCP protocol revision 2026-07-28, and the earlier revisions back to 2024-11-05. Your client picks the one it knows; there is nothing to set.

## Developing

In the [SwipeUI repository](https://github.com/Kirt22/SwipeUI), with Node 24 and pnpm (through corepack):

```sh
pnpm install
pnpm --filter @swipeui/mcp build        # also test, typecheck and lint
node packages/mcp/dist/index.mjs --help
pnpm --filter @swipeui/mcp test:live    # read-only checks against SWIPEUI_REGISTRY_URL (production by default)
```

To try a change in a client, add a stdio server whose command is `node` and whose argument is the absolute path to `packages/mcp/dist/index.mjs`. Changes are listed in [CHANGELOG.md](./CHANGELOG.md), and the licences of the bundled packages are in `dist/THIRD_PARTY_LICENSES.md`.
