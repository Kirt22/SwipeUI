import * as z from 'zod';
import type { ToolResult } from '../core/results.ts';
import {
  SKILLS,
  SKILL_NAMES,
  defaultSkillsRoot,
  getSkillFile,
  skillRootOf,
  skillTable,
} from '../core/skill-files.ts';
import type { SkillName } from '../core/skill-files.ts';
import { READ_ONLY_LOCAL, defineTool } from '../core/tool.ts';

export type { ToolResult } from '../core/results.ts';

export const GET_SKILL_NAME = 'get_skill';

const fileList = (skill: SkillName) =>
  Object.keys(skillTable(skill, skillRootOf(skill))).join(', ');

/** Written for agents: when to call it, what to pass, what to do next. */
export const GET_SKILL_DESCRIPTION = [
  'Returns one file of a SwipeUI skill. The design skill (default) is the method for composing React Native and Expo screens from SwipeUI components, the screens-and-flows principles, the SwipeUI house style, and how to respect the project\'s own design. The architecture skill (skill: "architecture") is where code goes: feature folders, MVVM with view-model hooks, Zustand and TanStack Query, repositories, navigation and conventions.',
  'Call it before you design, build, restyle, audit or polish any UI in a project that uses SwipeUI (and the architecture skill before adding a feature or state), unless the skill is already installed and loaded.',
  'First call it with no arguments to get the entry point, which lists the workflows and says which reference to load for which task. Then fetch only the reference the task needs.',
  `Design files: ${fileList('design')}.`,
  `Architecture files: ${fileList('architecture')}.`,
  "The project's own design system and the user's direction take precedence over the house style.",
  'This tool is read-only. It never changes the project; make edits and installs yourself, with the SwipeUI CLI.',
].join(' ');

export const getSkillInputSchema = z.object({
  skill: z
    .enum(SKILL_NAMES as [SkillName, ...SkillName[]])
    .optional()
    .describe('Which skill: "design" (default) or "architecture".'),
  file: z
    .string()
    .max(64)
    .optional()
    .describe(
      'Which file to return. Omit it for the entry point. The file names are listed above.',
    ),
});

export type GetSkillInput = z.infer<typeof getSkillInputSchema>;

/**
 * Handles a `get_skill` call. Takes untrusted input, so it validates before
 * anything else and never throws for a bad request. `skillsRoot` holds both skill folders.
 */
export function getSkill(input: unknown, skillsRoot: string = defaultSkillsRoot()): ToolResult {
  const parsed = getSkillInputSchema.safeParse(input ?? {});
  const skill: SkillName = parsed.success ? (parsed.data.skill ?? 'design') : 'design';
  const root = skillRootOf(skill, skillsRoot);
  const result = parsed.success ? getSkillFile(parsed.data.file, root, skill) : undefined;
  if (!result?.ok) {
    const asked = result?.requested ? `"${result.requested}"` : 'That request';
    const available = result?.available ?? Object.keys(skillTable(skill, root));
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `${asked} is not a file of the SwipeUI ${skill} skill. Available: ${available.join(', ')}. Call get_skill with no arguments for the design skill's entry point, or with skill "architecture" for the architecture skill's.`,
        },
      ],
    };
  }
  return {
    content: [
      { type: 'text', text: `${SKILLS[skill].folder} ${result.version} · ${result.path}` },
      { type: 'text', text: result.content },
    ],
  };
}

export const getSkillTool = defineTool({
  name: GET_SKILL_NAME,
  title: 'Get a SwipeUI skill',
  description: GET_SKILL_DESCRIPTION,
  inputSchema: getSkillInputSchema,
  annotations: READ_ONLY_LOCAL,
  run: (input, context) => getSkill(input, context.skillsRoot),
});
