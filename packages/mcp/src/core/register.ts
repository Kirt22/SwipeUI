import type { McpServer } from '@modelcontextprotocol/server';

import type { PromptDefinition } from '../prompts.ts';
import { failureFrom } from './results.ts';
import type { ServerContext, ToolDefinition } from './tool.ts';

/** Registers each tool; anything a handler throws comes back as a tool error, never a crash. */
export function registerTools(
  server: McpServer,
  tools: readonly ToolDefinition[],
  context: ServerContext,
) {
  for (const tool of tools) {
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
}

/** Registers each prompt as one user message. */
export function registerPrompts(server: McpServer, prompts: readonly PromptDefinition[]) {
  for (const prompt of prompts) {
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
}
