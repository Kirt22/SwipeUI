#!/usr/bin/env node
import { serveStdio } from '@modelcontextprotocol/server/stdio';

import { createRegistryAccess } from './core/registry.ts';
import { SERVER_VERSION, createServer } from './server.ts';

const HELP = `@swipeui/mcp ${SERVER_VERSION}

A read-only Model Context Protocol server for SwipeUI, over stdio.
Add it to an MCP client as a stdio server; it is not meant to be run by hand.

Tools:
  get_skill             One file of the SwipeUI design or architecture skill, or how to install a Pro skill
  search_components     Find components, blocks, themes and helpers for a job
  list_components       Browse the catalogue by category
  get_component         Guidance, props, examples and the install command for one item
  get_install_command   The CLI commands for the items you chose, with notes
  get_tokens            The project's design tokens
  get_theme             The project's presets and ThemeProvider props
  list_themes           The theme presets
  get_profile           The project's DESIGN.md and .swipeui/profile.json
  audit_screen          Check files for SwipeUI-first, architecture, accessibility and token rules

Prompts: build-screen, add-feature, review

Environment:
  SWIPEUI_REGISTRY_URL   Use another registry (default: https://swipeui.app)
  SWIPEUI_PROJECT_ROOT   The app folder (default: the folder the client starts the server in)

Options:
  -h, --help      Show this help
  -v, --version   Show the version

No telemetry. The only network requests go to the SwipeUI registry. The server
never writes files and never returns Pro source or a Pro skill.
`;

const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help')) {
  process.stdout.write(HELP);
} else if (args.includes('-v') || args.includes('--version')) {
  process.stdout.write(`${SERVER_VERSION}\n`);
} else {
  // stdout carries the protocol, so nothing else may be written to it. The client's first message
  // decides the protocol generation, and one that asks before it chooses gets a second server:
  // they share the registry, so its cache is kept.
  const registry = createRegistryAccess({ env: process.env });
  serveStdio(() => createServer({ registry }));
}
