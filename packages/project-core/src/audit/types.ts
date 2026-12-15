import type ts from 'typescript';

/**
 * The TypeScript compiler module. Callers pass it in rather than this package
 * importing it, so the MCP server can use the buyer project's own compiler and
 * bundle none.
 */
export type TypeScript = typeof ts;

/** One problem in one file. `line` is 1-based. */
export type Finding = { file: string; line: number; rule: string; message: string };
