import type * as z from 'zod';
import type { TypeScript } from '@repo/project-core/audit/types';
import type { RegistryAccess } from './registry.ts';
import type { ToolResult } from './results.ts';

/** What every tool can reach. Tests build one with fixtures. */
export type ServerContext = {
  registry: RegistryAccess;
  env: Readonly<Record<string, string | undefined>>;
  /** The folder the client started the server in. */
  cwd: string;
  /** The folder holding both skill folders (packaged or in the repository). */
  skillsRoot: string;
  /** The project's own TypeScript compiler, for the audit. */
  loadTypeScript(root: string): TypeScript | undefined;
};

export type ToolAnnotations = {
  readOnlyHint: true;
  destructiveHint: false;
  idempotentHint: true;
  /** True for tools that call the registry. */
  openWorldHint: boolean;
};

/**
 * One MCP tool: its name, an input schema, a description written for agents
 * (when to use it and what to do next) and a thin handler. Handlers parse
 * nothing themselves; the SDK validates input against the schema first.
 */
export type ToolDefinition<Schema extends z.ZodObject = z.ZodObject> = {
  name: string;
  title: string;
  description: string;
  inputSchema: Schema;
  annotations: ToolAnnotations;
  run(input: z.infer<Schema>, context: ServerContext): Promise<ToolResult> | ToolResult;
};

/** Keeps each tool's input type while letting the server hold them in one list. */
export function defineTool<Schema extends z.ZodObject>(tool: ToolDefinition<Schema>) {
  return tool as unknown as ToolDefinition;
}

export const READ_ONLY_LOCAL: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const READ_ONLY_REGISTRY: ToolAnnotations = { ...READ_ONLY_LOCAL, openWorldHint: true };
