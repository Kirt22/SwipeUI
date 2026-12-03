# @swipeui/mcp

A read-only [Model Context Protocol](https://modelcontextprotocol.io) server for SwipeUI.

**Status:** a working stdio server with one tool, `get_skill`. It runs from this repository; it is not published to npm yet, so `npx @swipeui/mcp` does not work. The other tools in the specification (`search_components`, `get_component` and the rest) are not built.

## Run it from the repository

Needs Node 24 (the source runs through Node's built-in TypeScript support). In your MCP client, add a stdio server whose command is `node` and whose single argument is the absolute path to `packages/mcp/src/index.ts`. Check your client's documentation for where that goes.

```sh
node packages/mcp/src/index.ts --help
```

The server sends its instructions when a client connects: call `get_skill` with no arguments before UI work, then fetch only the references the task needs.

## `get_skill`

Returns one file of the SwipeUI design skill (`skills/swipeui-design`): the method for composing React Native and Expo screens, the SwipeUI house style, and how to respect a project's own design.

| Input                    |                                         |
| ------------------------ | --------------------------------------- |
| `file` (optional string) | Which file. Omit it for the entry point |

Files: `skill` (the entry point), `instructions`, `composition`, `components`, `checklist`, `house-style`, `profile`, `accessibility`, `motion`, `layout`, `init`, `learn`, `authoring`. The file name (`motion.md`) and the skill path (`references/motion.md`) work too. `entry` and `index` mean `skill`; `design` means `house-style`; `audit` means `checklist`.

The result is two text blocks: a header with the skill version and path (`swipeui-design 0.1.0 · references/motion.md`), then the file exactly as the installed skill has it. An unknown name returns an error that lists the available files.

- **One source.** The server reads the same files the installed skill ships. A build copies only the allowlisted files into the package.
- **Allowlist only.** A request selects an entry in a fixed table; the path that is read never comes from the request, so `../` and absolute paths are just unknown names.
- **Read-only.** The server never writes to a project. Agents make edits and install components themselves, with `npx @swipeui/cli`.
- **No telemetry, no network.** The server makes no requests and writes nothing but protocol messages to stdout.

## Development

```sh
pnpm --filter @swipeui/mcp test
pnpm --filter @swipeui/mcp typecheck
pnpm --filter @swipeui/mcp lint
```
