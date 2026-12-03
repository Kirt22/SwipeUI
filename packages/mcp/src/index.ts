#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';

import { SERVER_VERSION, createServer } from './server.ts';

const HELP = `@swipeui/mcp ${SERVER_VERSION}

A read-only Model Context Protocol server for SwipeUI, over stdio.
Add it to an MCP client as a stdio server; it is not meant to be run by hand.

Tools:
  get_skill   One file of the SwipeUI design skill (omit "file" for the entry point)

Options:
  -h, --help      Show this help
  -v, --version   Show the version

No telemetry. This server makes no network requests and never writes files.
`;

const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help')) {
  process.stdout.write(HELP);
} else if (args.includes('-v') || args.includes('--version')) {
  process.stdout.write(`${SERVER_VERSION}\n`);
} else {
  // stdout carries the protocol, so nothing else may be written to it.
  await createServer().connect(new StdioServerTransport());
}
