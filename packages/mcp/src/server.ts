import { McpServer } from '@modelcontextprotocol/server';

import { defaultSkillRoot } from './core/skill-files.ts';
import {
  GET_SKILL_DESCRIPTION,
  GET_SKILL_NAME,
  getSkill,
  getSkillInputSchema,
} from './tools/get-skill.ts';

export const SERVER_NAME = 'swipeui';
/** Kept equal to package.json's version by a test. */
export const SERVER_VERSION = '0.1.0';

/** Shown to the agent when the server connects: when to reach for it. */
export const SERVER_INSTRUCTIONS = [
  'SwipeUI design guidance for React Native and Expo apps.',
  'Before designing, building, restyling, auditing or polishing UI in a project that uses SwipeUI, call get_skill with no arguments and follow the entry point it returns; then fetch only the references the task needs.',
  "The project's own design system and the user's direction come before SwipeUI's house style.",
  'This server is read-only: it never edits the project. Install components with `npx @swipeui/cli add <item>`.',
].join(' ');

/**
 * The SwipeUI MCP server. This version registers one tool, `get_skill`.
 * `skillRoot` is for tests; a real server reads its packaged or repository copy.
 */
export function createServer(skillRoot: string = defaultSkillRoot()): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );
  server.registerTool(
    GET_SKILL_NAME,
    {
      title: 'Get the SwipeUI design skill',
      description: GET_SKILL_DESCRIPTION,
      inputSchema: getSkillInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    (input) => getSkill(input, skillRoot),
  );
  return server;
}
