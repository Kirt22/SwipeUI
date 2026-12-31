import { McpServer, createMcpHandler } from '@modelcontextprotocol/server';
import type { McpHttpHandler } from '@modelcontextprotocol/server';

import { CACHE_HINTS, FIXED_LIST, SERVER_INFO } from './core/identity.ts';
import { REMOTE_INSTRUCTIONS } from './core/instructions.ts';
import type { RegistryAccess } from './core/registry.ts';
import { registerTools } from './core/register.ts';
import { snapshotSkillSource } from './core/skill-snapshot.ts';
import type { SkillSnapshot } from './core/skill-snapshot.ts';
import {
  GET_SKILL_NAME,
  getSkillDescription,
  getSkillInputSchema,
  runGetSkill,
} from './core/skill-tool.ts';
import { READ_ONLY_LOCAL, defineTool } from './core/tool.ts';
import type { ServerContext, ToolDefinition } from './core/tool.ts';
import { getComponent } from './tools/get-component.ts';
import { getInstallCommand } from './tools/get-install-command.ts';
import { listComponents } from './tools/list-components.ts';
import { listThemes } from './tools/list-themes.ts';
import { searchComponents } from './tools/search-components.ts';

// This module is the hosted server's entry. It must never import server.ts, skill-files.ts or
// project.ts: those read the disk, and the hosted server has none. A test walks its imports.

/** The tools only the npm server has, because they read the project's own files. */
export const LOCAL_ONLY_TOOLS = ['get_tokens', 'get_theme', 'get_profile', 'audit_screen'] as const;

/** The largest request body the hosted server reads; tool inputs are a few hundred bytes. */
export const REMOTE_MAX_BODY_BYTES = 64 * 1024;

function remoteSkillTool(skills: SkillSnapshot): ToolDefinition {
  const source = snapshotSkillSource(skills);
  return defineTool({
    name: GET_SKILL_NAME,
    title: 'Get a SwipeUI skill',
    description: getSkillDescription({
      design: source.names('design'),
      architecture: source.names('architecture'),
    }),
    inputSchema: getSkillInputSchema,
    annotations: READ_ONLY_LOCAL,
    run: (input) => runGetSkill(input, source),
  });
}

/** The hosted server's tools: every tool that doesn't read the project, in the npm server's order. */
export function remoteTools(skills: SkillSnapshot): readonly ToolDefinition[] {
  return [
    remoteSkillTool(skills),
    searchComponents,
    listComponents,
    getComponent,
    getInstallCommand,
    listThemes,
  ];
}

export type RemoteServerOptions = {
  registry: RegistryAccess;
  skills: SkillSnapshot;
};

/**
 * The hosted SwipeUI server: the catalogue, install commands, theme presets and both skills,
 * read-only. It never sees a project, never takes a licence key and never returns Pro source.
 */
export function createRemoteServer({ registry, skills }: RemoteServerOptions): McpServer {
  // No tool here reads the project, so these project fields are never used.
  const context: ServerContext = {
    registry,
    env: {},
    cwd: '/',
    skillsRoot: '',
    loadTypeScript: () => undefined,
  };
  const server = new McpServer(SERVER_INFO, {
    instructions: REMOTE_INSTRUCTIONS,
    capabilities: { tools: FIXED_LIST },
    cacheHints: CACHE_HINTS,
  });
  registerTools(server, remoteTools(skills), context);
  return server;
}

export type RemoteHandlerOptions = {
  /**
   * Registry access for one request (the HTTP request when the SDK passes it), so a host can
   * serve its own registry and bind access to its request context.
   */
  registry: (request: Request | undefined) => RegistryAccess;
  skills: SkillSnapshot;
  /** Reports errors the handler has already answered; it never changes a response. */
  onerror?: (error: Error) => void;
};

/**
 * A web-standard handler (`fetch(request)` resolves with the response) for the hosted server:
 * stateless, a fresh server for each request and a small body limit. It serves protocol revision
 * 2026-07-28 with JSON answers, and the revisions before it from the same server.
 */
export function createRemoteHandler({
  registry,
  skills,
  onerror,
}: RemoteHandlerOptions): McpHttpHandler {
  return createMcpHandler(
    (context) => createRemoteServer({ registry: registry(context.requestInfo), skills }),
    {
      responseMode: 'json',
      maxRequestBodySize: REMOTE_MAX_BODY_BYTES,
      ...(onerror ? { onerror } : {}),
    },
  );
}
