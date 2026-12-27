/** The skills `get_skill` serves, by the name it takes. */
export const SKILL_NAME_LIST = ['design', 'architecture'] as const;
export type SkillNameLiteral = (typeof SKILL_NAME_LIST)[number];

/**
 * The served skill a request names: `design` or its full name `swipeui-design`, in any case. No
 * name is the design skill, the default; a skill this server doesn't serve is `undefined`.
 */
export function resolveSkillName(request: string): SkillNameLiteral | undefined {
  const name = request
    .trim()
    .toLowerCase()
    .replace(/^swipeui-/, '');
  return name === '' ? 'design' : SKILL_NAME_LIST.find((skill) => skill === name);
}

/** The longest file request `get_skill` reads. */
export const MAX_SKILL_REQUEST_LENGTH = 64;

/**
 * Normalises a requested skill file: the bare name (`motion`), the file name (`motion.md`) and
 * the skill-relative path (`references/motion.md`), in any case. No request, or an empty one,
 * is the entry point, `skill`. Anything that still looks like a path afterwards is `undefined`.
 */
export function normaliseSkillRequest(request: string | undefined): string | undefined {
  if (request === undefined) return 'skill';
  if (request.length > MAX_SKILL_REQUEST_LENGTH) return undefined;
  let name = request.trim().toLowerCase();
  if (name === '') return 'skill';
  for (const prefix of ['references/', 'examples/'])
    if (name.startsWith(prefix)) name = name.slice(prefix.length);
  if (name.endsWith('.md')) name = name.slice(0, -'.md'.length);
  return /^[a-z]+(-[a-z]+)*$/.test(name) ? name : undefined;
}

/** A bounded, single-line copy of what was asked for, never a path that was tried. */
export function echoSkillRequest(request: string | undefined): string {
  return (request ?? '').slice(0, MAX_SKILL_REQUEST_LENGTH).replace(/[^\x20-\x7e]/g, '?');
}
