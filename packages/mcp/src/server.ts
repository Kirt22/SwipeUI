import { McpServer } from '@modelcontextprotocol/server';

import { loadProjectTypeScript } from './core/project.ts';
import { createRegistryAccess } from './core/registry.ts';
import type { RegistryAccess } from './core/registry.ts';
import { failureFrom } from './core/results.ts';
import { defaultSkillsRoot } from './core/skill-files.ts';
import type { ServerContext, ToolDefinition } from './core/tool.ts';
import { PROMPTS } from './prompts.ts';
import { auditScreen } from './tools/audit-screen.ts';
import { getComponent } from './tools/get-component.ts';
import { getInstallCommand } from './tools/get-install-command.ts';
import { getProfile } from './tools/get-profile.ts';
import { getSkillTool } from './tools/get-skill.ts';
import { getTheme } from './tools/get-theme.ts';
import { getTokens } from './tools/get-tokens.ts';
import { listComponents } from './tools/list-components.ts';
import { listThemes } from './tools/list-themes.ts';
import { searchComponents } from './tools/search-components.ts';

export const SERVER_NAME = 'swipeui';
/** Kept equal to package.json's version by a test. */
export const SERVER_VERSION = '0.1.0';

/** Every tool, in the order agents usually need them. */
export const TOOLS: readonly ToolDefinition[] = [
  getSkillTool,
  searchComponents,
  listComponents,
  getComponent,
  getInstallCommand,
  getTokens,
  getTheme,
  listThemes,
  getProfile,
  auditScreen,
];

/** Shown to the agent when the server connects: when to reach for it, and the order of work. */
export const SERVER_INSTRUCTIONS = [
  'SwipeUI components, blocks, themes and guidance for React Native and Expo apps.',
  "SwipeUI first: for any UI, use an installed SwipeUI component, else find one with search_components and read it with get_component, and install it with the CLI (get_install_command). Configure it through its props, variants and tokens; edit its installed source if props aren't enough. Write new UI only when no item does the job, and say so.",
  'Before designing, building, restyling or auditing UI, call get_skill with no arguments and follow the entry point; for app structure, state and code conventions call get_skill with skill "architecture".',
  "The project's own design comes first: read get_profile and get_theme, and use get_tokens for every colour, radius and font.",
  "Screens: a risky choice that has a safer alternative (Delete, where Archive would also do) confirms in a minimal bottom sheet offering both; a simple yes or no, such as Sign out, uses a compact dialog; a row gets a subtitle only when its title alone can't say what it does.",
  "Layout: a screen holds from 320pt wide and at any text size. Text stops at the text limit (SwipeUI's Text applies it; pass maxFontSizeMultiplier from the tokens file to a raw Text or TextInput), text in a bar, chip, tab or tile has numberOfLines, and a group, card or multi-line row never takes the control radius; call get_skill with file layout.",
  "To add a SwipeUI colour palette to a project's theme, call get_skill with file palettes.",
  'Before calling work finished, run audit_screen on the changed files and fix what it reports.',
  'This server is read-only: it never edits the project. Make edits yourself, and install items with `npx @swipeui/cli add <item>`.',
].join(' ');

export type ServerOptions = {
  /** The folder holding both skill folders; tests pass a fixture. */
  skillsRoot?: string;
  /** Registry access; tests pass one over a fixture fetch. */
  registry?: RegistryAccess;
  env?: Readonly<Record<string, string | undefined>>;
  cwd?: string;
  /** The project's TypeScript compiler; tests pass the repository's. */
  loadTypeScript?: ServerContext['loadTypeScript'];
};

/**
 * The SwipeUI MCP server: ten read-only tools and three prompts. It reads the
 * registry (cached ten minutes, `SWIPEUI_REGISTRY_URL`) and the project's own
 * files, and never writes anything or returns Pro source.
 */
export function createServer(options: ServerOptions = {}): McpServer {
  const env = options.env ?? process.env;
  const context: ServerContext = {
    registry: options.registry ?? createRegistryAccess({ env }),
    env,
    cwd: options.cwd ?? process.cwd(),
    skillsRoot: options.skillsRoot ?? defaultSkillsRoot(),
    loadTypeScript: options.loadTypeScript ?? loadProjectTypeScript,
  };
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );
  for (const tool of TOOLS) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: tool.annotations,
      },
      async (input) => {
        try {
          return await tool.run(input, context);
        } catch (error) {
          return failureFrom(error);
        }
      },
    );
  }
  for (const prompt of PROMPTS) {
    server.registerPrompt(
      prompt.name,
      { title: prompt.title, description: prompt.description, argsSchema: prompt.argsSchema },
      (args: Record<string, string>) => ({
        messages: [
          { role: 'user' as const, content: { type: 'text' as const, text: prompt.message(args) } },
        ],
      }),
    );
  }
  return server;
}
