import { McpServer } from '@modelcontextprotocol/server';

import { CACHE_HINTS, FIXED_LIST, SERVER_INFO } from './core/identity.ts';
import { LOCAL_INSTRUCTIONS } from './core/instructions.ts';
import { loadProjectTypeScript } from './core/project.ts';
import { createRegistryAccess } from './core/registry.ts';
import type { RegistryAccess } from './core/registry.ts';
import { registerPrompts, registerTools } from './core/register.ts';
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

export { SERVER_NAME, SERVER_VERSION } from './core/identity.ts';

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
export const SERVER_INSTRUCTIONS = LOCAL_INSTRUCTIONS;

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
  const server = new McpServer(SERVER_INFO, {
    instructions: SERVER_INSTRUCTIONS,
    capabilities: { tools: FIXED_LIST, prompts: FIXED_LIST },
    cacheHints: CACHE_HINTS,
  });
  registerTools(server, TOOLS, context);
  registerPrompts(server, PROMPTS);
  return server;
}
