import * as z from 'zod';

import {
  SKILL_FILES,
  SKILL_FILE_NAMES,
  defaultSkillRoot,
  getSkillFile,
} from '../core/skill-files.ts';

export const GET_SKILL_NAME = 'get_skill';

/** Written for agents: when to call it, what to pass, what to do next. */
export const GET_SKILL_DESCRIPTION = [
  "Returns one file of the SwipeUI design skill: the method for composing React Native and Expo screens, the SwipeUI house style, and how to respect the project's own design.",
  'Call it before you design, build, restyle, audit or polish any UI in a project that uses SwipeUI, unless the swipeui-design skill is already installed and loaded.',
  'First call it with no arguments to get the entry point, which lists the workflows and says which reference to load for which task. Then fetch only the reference the task needs.',
  `Files: ${SKILL_FILE_NAMES.map((name) => `${name} (${SKILL_FILES[name].summary})`).join('; ')}.`,
  "The project's own design system and the user's direction take precedence over the house style.",
  'This tool is read-only. It never changes the project; make edits and installs yourself, with the SwipeUI CLI.',
].join(' ');

export const getSkillInputSchema = z.object({
  file: z
    .string()
    .max(64)
    .optional()
    .describe(
      `Which file to return. Omit it for the entry point. One of: ${SKILL_FILE_NAMES.join(', ')}.`,
    ),
});

export type GetSkillInput = z.infer<typeof getSkillInputSchema>;

/** The shape MCP tools return: text blocks, and `isError` for a failed call. */
export type ToolResult = {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
};

/**
 * Handles a `get_skill` call. Takes untrusted input, so it validates before
 * anything else and never throws for a bad request.
 */
export function getSkill(input: unknown, root: string = defaultSkillRoot()): ToolResult {
  const parsed = getSkillInputSchema.safeParse(input ?? {});
  const result = parsed.success ? getSkillFile(parsed.data.file, root) : undefined;
  if (!result?.ok) {
    const asked = result?.requested ? `"${result.requested}"` : 'That request';
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `${asked} is not a file of the SwipeUI design skill. Available: ${SKILL_FILE_NAMES.join(', ')}. Call get_skill with no arguments for the entry point.`,
        },
      ],
    };
  }
  return {
    content: [
      { type: 'text', text: `swipeui-design ${result.version} · ${result.path}` },
      { type: 'text', text: result.content },
    ],
  };
}
