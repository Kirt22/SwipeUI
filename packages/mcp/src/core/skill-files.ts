import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The design skill files this server may serve, by name.
 *
 * This is an allowlist. A request can only ever select one of these entries; the
 * path that is read comes from here and never from the request. Adding a file to
 * `skills/swipeui-design/` means adding it here too (a test fails otherwise).
 */
export const SKILL_FILES = {
  skill: {
    path: 'SKILL.md',
    summary:
      'Entry point: the three layers, the workflows, the reference index and the never-do list',
  },
  instructions: {
    path: 'INSTRUCTIONS.md',
    summary: 'Short always-on rules to paste into AGENTS.md, CLAUDE.md or editor rules',
  },
  composition: {
    path: 'references/composition.md',
    summary: 'Hierarchy, grouping, density and states for any screen or component',
  },
  components: {
    path: 'references/components.md',
    summary: 'Choosing, installing and configuring components; free and Pro; never inventing APIs',
  },
  checklist: {
    path: 'references/checklist.md',
    summary: 'The build, inspect, refine loop and the two audit lists (provable and judgement)',
  },
  'house-style': {
    path: 'references/house-style.md',
    summary: 'SwipeUI defaults and presets, for when the project has no opinion',
  },
  profile: {
    path: 'references/profile.md',
    summary: 'The project profile, DESIGN.md, precedence and the rules for changing them',
  },
  accessibility: {
    path: 'references/accessibility.md',
    summary: 'Roles, labels, touch targets, text size, gestures and announcements',
  },
  motion: {
    path: 'references/motion.md',
    summary: 'What motion is for, feels and roles, reduced motion',
  },
  layout: {
    path: 'references/layout.md',
    summary: 'Small phones, tablets, safe areas, the keyboard, right-to-left and resizing',
  },
  init: {
    path: 'references/init.md',
    summary: 'Creating a project profile: infer first, propose, write after approval',
  },
  learn: {
    path: 'references/learn.md',
    summary: 'Proposing profile changes from deliberate edits, only when asked',
  },
  authoring: {
    path: 'references/authoring.md',
    summary: 'Building and polishing reusable components and component groups',
  },
  blocks: {
    path: 'references/blocks.md',
    summary: 'Whole app screens from a kit: which kit, data, adapters, routes and providers',
  },
  'kit-music': {
    path: 'references/kit-music.md',
    summary: 'Music screens, queue ordering and playback adapters',
  },
  'kit-social': {
    path: 'references/kit-social.md',
    summary: 'Photo feeds, story receipts and follow state',
  },
  'kit-chat': {
    path: 'references/kit-chat.md',
    summary: 'Messaging screens, adapters and voice notes',
  },
  'kit-assistant': {
    path: 'references/kit-assistant.md',
    summary:
      'AI assistant screens: the provider, the drawer, switching chats in place and the adapter',
  },
  'kit-settings': {
    path: 'references/kit-settings.md',
    summary: 'The free Settings kit: the schema, values, adapter, routes and props that matter',
  },
} as const satisfies Record<string, { path: string; summary: string }>;

export type SkillFileName = keyof typeof SKILL_FILES;

export const SKILL_FILE_NAMES = Object.keys(SKILL_FILES) as SkillFileName[];

/** Other names an agent might reasonably ask for. Each maps to an allowlisted name. */
const ALIASES: Record<string, SkillFileName> = {
  entry: 'skill',
  index: 'skill',
  // The specification's name for tokens, presets and the house look.
  design: 'house-style',
  audit: 'checklist',
  'profile-schema': 'profile',
};

/** Files the installed skill carries that are not instructions (never served, always packaged). */
export const SKILL_EXTRA_FILES = ['LICENSE'] as const;

const MAX_REQUEST_LENGTH = 64;

/**
 * Maps a requested name to an allowlisted one, or `undefined`.
 *
 * Accepts the bare name (`motion`), the file name (`motion.md`) and the skill-relative
 * path (`references/motion.md`), in any case. Everything else is unknown, including
 * anything that still looks like a path after that.
 */
export function resolveSkillFileName(request: string | undefined): SkillFileName | undefined {
  if (request === undefined) return 'skill';
  if (request.length > MAX_REQUEST_LENGTH) return undefined;
  let name = request.trim().toLowerCase();
  if (name === '') return 'skill';
  if (name.startsWith('references/')) name = name.slice('references/'.length);
  if (name.endsWith('.md')) name = name.slice(0, -'.md'.length);
  if (!/^[a-z]+(-[a-z]+)*$/.test(name)) return undefined;
  if (Object.hasOwn(SKILL_FILES, name)) return name as SkillFileName;
  return Object.hasOwn(ALIASES, name) ? ALIASES[name] : undefined;
}

/**
 * Where the skill files are.
 *
 * A built package carries its own copy in `skill/` beside the bundle (see
 * `packageSkill`). In this repository the canonical source is read directly, so
 * the server and an installed skill can't drift.
 */
export function defaultSkillRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const packaged = path.join(here, 'skill');
  if (existsSync(path.join(packaged, SKILL_FILES.skill.path))) return packaged;
  return path.resolve(here, '../../../../skills/swipeui-design');
}

function readAllowlisted(root: string, relative: string): string {
  const rootReal = realpathSync(root);
  const target = path.join(rootReal, relative);
  // Defence in depth: the path is ours, but a symlink planted in the folder isn't.
  if (lstatSync(target).isSymbolicLink())
    throw new Error(`Refusing to read a symbolic link: ${relative}`);
  const targetReal = realpathSync(target);
  if (!targetReal.startsWith(rootReal + path.sep)) {
    throw new Error(`Refusing to read outside the skill folder: ${relative}`);
  }
  return readFileSync(targetReal, 'utf8');
}

/** The skill's version, from `metadata.version` in SKILL.md's frontmatter. */
export function readSkillVersion(root: string = defaultSkillRoot()): string {
  const entry = readAllowlisted(root, SKILL_FILES.skill.path);
  const frontmatter = /^---\n([\s\S]*?)\n---\n/.exec(entry)?.[1];
  const version =
    frontmatter &&
    /\nmetadata:\n(?:[ \t]+[^\n]*\n)*?[ \t]+version:[ \t]*["']?(\d+\.\d+\.\d+)["']?[ \t]*\n/.exec(
      `\n${frontmatter}\n`,
    )?.[1];
  if (!version) throw new Error('SKILL.md has no metadata.version in its frontmatter.');
  return version;
}

export type SkillFileResult =
  | { ok: true; name: SkillFileName; path: string; version: string; content: string }
  | { ok: false; requested: string; available: SkillFileName[] };

/** Reads one allowlisted skill file. Unknown names are a result, not an exception. */
export function getSkillFile(request?: string, root: string = defaultSkillRoot()): SkillFileResult {
  const name = resolveSkillFileName(request);
  if (!name) {
    // Echo a bounded, single-line version of what was asked for, never a path we tried.
    const requested = (request ?? '').slice(0, MAX_REQUEST_LENGTH).replace(/[^\x20-\x7e]/g, '?');
    return { ok: false, requested, available: SKILL_FILE_NAMES };
  }
  const relative = SKILL_FILES[name].path;
  return {
    ok: true,
    name,
    path: relative,
    version: readSkillVersion(root),
    content: readAllowlisted(root, relative),
  };
}

/**
 * Copies the allowlisted skill files (and the licence) into a package folder.
 * Nothing that isn't listed is copied, so a stray file in the source folder
 * can't ship. The build of the published server calls this.
 */
export function packageSkill(sourceRoot: string, outRoot: string): string[] {
  const files = [...SKILL_FILE_NAMES.map((name) => SKILL_FILES[name].path), ...SKILL_EXTRA_FILES];
  for (const relative of files) {
    const from = path.join(sourceRoot, relative);
    if (lstatSync(from).isSymbolicLink())
      throw new Error(`Refusing to package a symbolic link: ${relative}`);
    const to = path.join(outRoot, relative);
    mkdirSync(path.dirname(to), { recursive: true });
    cpSync(from, to);
  }
  return files;
}
