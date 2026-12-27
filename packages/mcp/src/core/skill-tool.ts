import * as z from 'zod';

import { findProSkill, proSkillAnswer, proSkillsLine } from './pro-skills.ts';
import { failure } from './results.ts';
import type { ToolResult } from './results.ts';
import { SKILL_NAME_LIST, echoSkillRequest, resolveSkillName } from './skill-names.ts';
import type { SkillNameLiteral } from './skill-names.ts';

export const GET_SKILL_NAME = 'get_skill';

/** Written for agents: when to call it, what to pass, what to do next. */
export function getSkillDescription(
  files: Readonly<Record<SkillNameLiteral, readonly string[]>>,
): string {
  return [
    'Returns one file of a SwipeUI skill. The design skill (default) is the method for composing React Native and Expo screens from SwipeUI components, the screens-and-flows principles, the SwipeUI house style, and how to respect the project\'s own design. The architecture skill (skill: "architecture") is where code goes: feature folders, MVVM with view-model hooks, Zustand and TanStack Query, repositories, navigation and conventions.',
    'Call it before you design, build, restyle, audit or polish any UI in a project that uses SwipeUI (and the architecture skill before adding a feature or state), unless the skill is already installed and loaded.',
    'First call it with no arguments to get the entry point, which lists the workflows and says which reference to load for which task. Then fetch only the reference the task needs.',
    `Design files: ${files.design.join(', ')}.`,
    `Architecture files: ${files.architecture.join(', ')}.`,
    proSkillsLine(),
    "The project's own design system and the user's direction take precedence over the house style.",
    'This tool is read-only. It never changes the project; make edits and installs yourself, with the SwipeUI CLI.',
  ].join(' ');
}

export const getSkillInputSchema = z.object({
  skill: z
    .string()
    .max(64)
    .optional()
    .describe(
      'Which skill: "design" (default) or "architecture". A Pro skill\'s name returns how to install it.',
    ),
  file: z
    .string()
    .max(64)
    .optional()
    .describe(
      'Which file to return. Omit it for the entry point. The file names are listed above.',
    ),
});

export type GetSkillInput = z.infer<typeof getSkillInputSchema>;

/** One skill file, or the files the skill has when the request names none of them. */
export type SkillLookup =
  | { ok: true; folder: string; version: string; path: string; content: string }
  | { ok: false; requested: string; available: string[] };

/**
 * Where `get_skill` reads: the skill folders on disk (the npm server) or a snapshot of them
 * taken at build time (the hosted server, which has no disk to read).
 */
export type SkillSource = {
  read(skill: SkillNameLiteral, request: string | undefined): SkillLookup;
  names(skill: SkillNameLiteral): string[];
};

/**
 * Handles a `get_skill` call. Takes untrusted input, so it validates before anything else and
 * never throws for a bad request.
 */
export function runGetSkill(input: unknown, source: SkillSource): ToolResult {
  const parsed = getSkillInputSchema.safeParse(input ?? {});
  const request = parsed.success ? (parsed.data.skill ?? '') : '';
  const skill = resolveSkillName(request);
  if (skill === undefined) {
    const pro = findProSkill(request);
    if (pro) return proSkillAnswer(pro);
    return failure(
      `"${echoSkillRequest(request)}" is not a SwipeUI skill. Available: ${SKILL_NAME_LIST.join(', ')}.`,
    );
  }
  const result = parsed.success ? source.read(skill, parsed.data.file) : undefined;
  if (!result?.ok) {
    const asked = result?.requested ? `"${result.requested}"` : 'That request';
    const available = result?.available ?? source.names(skill);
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
      { type: 'text', text: `${result.folder} ${result.version} · ${result.path}` },
      { type: 'text', text: result.content },
    ],
  };
}
