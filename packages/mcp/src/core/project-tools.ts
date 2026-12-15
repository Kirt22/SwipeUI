import { inspectTheme } from '@repo/project-core/theme-file';
import * as z from 'zod';
import { readProjectFiles, resolveProjectRoot } from './project.ts';
import type { ProjectFiles } from './project.ts';
import { failure } from './results.ts';
import type { ToolResult } from './results.ts';
import type { ServerContext } from './tool.ts';

/** Every project tool takes the same optional sub-folder, for monorepos. */
export const projectInput = z
  .string()
  .max(200)
  .optional()
  .describe(
    'A folder inside the workspace that holds the app, such as apps/mobile. Omit it when the server runs in the app folder.',
  );

/** Reads the project for a tool, or explains why it can't. */
export function openProject(
  project: string | undefined,
  context: ServerContext,
): { ok: true; files: ProjectFiles } | { ok: false; result: ToolResult } {
  const root = resolveProjectRoot(context.env, context.cwd, project);
  if (!root.ok) return { ok: false, result: failure(root.message, root.fix) };
  return { ok: true, files: readProjectFiles(root.root) };
}

export type ThemeReading =
  { ok: true; theme: ReturnType<typeof inspectTheme> } | { ok: false; reason: string };

/** The project's SwipeUI theme file, parsed, or why there isn't one. */
export function readTheme(files: ProjectFiles): ThemeReading {
  if (files.themeSource === undefined) {
    return {
      ok: false,
      reason: `No SwipeUI theme file at ${files.themeFile}. Run \`npx @swipeui/cli init\` to add one, or keep the project's own tokens${files.globalCss ? ` in ${files.globalCss}` : ''}.`,
    };
  }
  try {
    return { ok: true, theme: inspectTheme(files.themeSource) };
  } catch (error) {
    return {
      ok: false,
      reason: `${files.themeFile} couldn't be read: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
