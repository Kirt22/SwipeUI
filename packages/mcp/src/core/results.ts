import { toCliError } from '@repo/project-core/errors';

/** The shape MCP tools return: text blocks, and `isError` for a failed call. */
export type ToolResult = {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
};

/** A successful result made of one or more text blocks. */
export function text(...blocks: string[]): ToolResult {
  return { content: blocks.map((block) => ({ type: 'text' as const, text: block })) };
}

/** A failed call, explained for the agent: what went wrong and what to do next. */
export function failure(message: string, fix?: string): ToolResult {
  return {
    isError: true,
    content: [{ type: 'text', text: fix ? `${message}\nFix: ${fix}` : message }],
  };
}

/**
 * Turns anything a handler throws into a failure. Registry and project errors
 * already carry safe messages and fixes (they never contain a licence key);
 * anything else is reported without its stack.
 */
export function failureFrom(error: unknown): ToolResult {
  const explained = toCliError(error);
  return failure(explained.message, explained.fix);
}
