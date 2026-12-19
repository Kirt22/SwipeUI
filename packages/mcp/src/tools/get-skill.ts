import type { ToolResult } from '../core/results.ts';
import {
  SKILLS,
  defaultSkillsRoot,
  getSkillFile,
  skillRootOf,
  skillTable,
} from '../core/skill-files.ts';
import type { SkillName } from '../core/skill-files.ts';
import {
  GET_SKILL_NAME,
  getSkillDescription,
  getSkillInputSchema,
  runGetSkill,
} from '../core/skill-tool.ts';
import type { SkillSource } from '../core/skill-tool.ts';
import { READ_ONLY_LOCAL, defineTool } from '../core/tool.ts';

export type { ToolResult } from '../core/results.ts';
export type { GetSkillInput } from '../core/skill-tool.ts';
export { GET_SKILL_NAME, getSkillInputSchema };

const fileList = (skill: SkillName) => Object.keys(skillTable(skill, skillRootOf(skill)));

/** Written for agents: when to call it, what to pass, what to do next. */
export const GET_SKILL_DESCRIPTION = getSkillDescription({
  design: fileList('design'),
  architecture: fileList('architecture'),
});

/** The skill folders on disk under `skillsRoot`, which holds both of them. */
export function fileSkillSource(skillsRoot: string = defaultSkillsRoot()): SkillSource {
  return {
    read(skill, request) {
      const result = getSkillFile(request, skillRootOf(skill, skillsRoot), skill);
      return result.ok
        ? {
            ok: true,
            folder: SKILLS[skill].folder,
            version: result.version,
            path: result.path,
            content: result.content,
          }
        : result;
    },
    names: (skill) => Object.keys(skillTable(skill, skillRootOf(skill, skillsRoot))),
  };
}

/**
 * Handles a `get_skill` call. Takes untrusted input, so it validates before
 * anything else and never throws for a bad request. `skillsRoot` holds both skill folders.
 */
export function getSkill(input: unknown, skillsRoot: string = defaultSkillsRoot()): ToolResult {
  return runGetSkill(input, fileSkillSource(skillsRoot));
}

export const getSkillTool = defineTool({
  name: GET_SKILL_NAME,
  title: 'Get a SwipeUI skill',
  description: GET_SKILL_DESCRIPTION,
  inputSchema: getSkillInputSchema,
  annotations: READ_ONLY_LOCAL,
  run: (input, context) => getSkill(input, context.skillsRoot),
});
