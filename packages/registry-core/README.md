# @repo/registry-core

The one definition of the SwipeUI registry format, shared by `pnpm registry:build`, the website, the CLI and the MCP server. It is internal and consumed as TypeScript source; the CLI and MCP server bundle it.

- `schemas/item.ts`: zod schemas for `item.json` (a shadcn registry item plus SwipeUI's `meta`) and for built items with file contents.
- `schemas/catalogue.ts`: `/r/index.json`, which lists free and Pro items without source.
- `imports.ts`: finds and rewrites module specifiers. The build rewrites item imports to `@/components/swipeui/...`; the CLI rewrites them again to the buyer's alias or to relative paths.
- `stamp.ts`: writes and reads the `// swipeui:<item>@<version>` first line.
- `client.ts`: fetches the catalogue, free items (`/r/{name}.json`) and Pro items (`/api/r/pro/{name}` with a Bearer key). It uses `fetch` only, passes on the server's message for 401, 403 and 429, and never repeats the licence key.
- `palettes/` (`@repo/registry-core/palettes`): colour palettes and what they give a theme. It holds the collections, colour maths (OKLab, WCAG contrast), the `--color-*` tokens a palette sets in light and dark, and the copyable theme code. Status colours and the scrim keep the theme's values.
- `config.ts`: the default registry URL. `SWIPEUI_REGISTRY_URL` overrides it through `resolveRegistryUrl(env)`.

Imports use explicit `.ts` extensions and erasable syntax only, so Node 24 can run the source directly.
