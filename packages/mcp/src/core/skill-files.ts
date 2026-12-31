import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BLOCK_FAMILIES } from '@repo/registry-core';

import { echoSkillRequest, normaliseSkillRequest } from './skill-names.ts';
import type { SkillSnapshot } from './skill-snapshot.ts';

export type SkillFile = { path: string; summary: string };

/**
 * The files of the design skill this server may serve, by name, apart from the
 * kit recipes (which follow `BLOCK_FAMILIES`, below).
 *
 * This is an allowlist. A request can only ever select one of these entries; the
 * path that is read comes from here and never from the request. Adding a file to
 * a skill folder means adding it here too (a test fails otherwise).
 */
const DESIGN_FILES = {
  skill: {
    path: 'SKILL.md',
    summary:
      'Entry point: the three layers, the workflows, the reference index and the never-do list',
  },
  instructions: {
    path: 'INSTRUCTIONS.md',
    summary: 'Short always-on rules to paste into AGENTS.md, CLAUDE.md or editor rules',
  },
  foundations: {
    path: 'references/foundations.md',
    summary:
      'What to settle before any component: the order, the sheet, and numbers for gaps, side margins, edges and corners',
  },
  'type-and-colour': {
    path: 'references/type-and-colour.md',
    summary: 'Faces, text sizes by job, where the one bright colour goes, dark mode and contrast',
  },
  refine: {
    path: 'references/refine.md',
    summary:
      'Making a plain screen look finished: the passes, plain parts and what they become, twelve checks and an example',
  },
  composition: {
    path: 'references/composition.md',
    summary:
      'Hierarchy, grouping, density, states, structure that carries meaning and the template tells to avoid',
  },
  writing: {
    path: 'references/writing.md',
    summary: 'Interface words: buttons, titles, errors, empty states, labels and sample content',
  },
  components: {
    path: 'references/components.md',
    summary:
      'Choosing, installing, configuring and editing components; SwipeUI first; free and Pro',
  },
  checklist: {
    path: 'references/checklist.md',
    summary: 'The build, inspect, refine loop and the two audit lists (provable and judgement)',
  },
  'house-style': {
    path: 'references/house-style.md',
    summary: 'SwipeUI defaults and presets, for when the project has no opinion',
  },
  header: {
    path: 'references/header.md',
    summary:
      'The app header: one minimal glass header on every screen, and how to build it with Header search',
  },
  'tab-bars': {
    path: 'references/tab-bars.md',
    summary:
      'The bottom bar: native tabs, plugging a bar in, the shared collapse, action and fly-to-tab behaviours, and an index of the bars',
  },
  'tab-bar-looks': {
    path: 'references/tab-bar-looks.md',
    summary:
      "Each custom tab bar's look: when to use it, its props and defaults, its folded form and its height helper",
  },
  palettes: {
    path: 'references/palettes.md',
    summary:
      "Starting an app's colours from a SwipeUI palette: where its colour lines are and how to apply them",
  },
  seasons: {
    path: 'references/seasons.md',
    summary:
      'A seasonal look over any preset: turning it on, the seasonal prop and where to hold it back',
  },
  effects: {
    path: 'references/effects.md',
    summary:
      'Confetti and snowfall over a screen: one effect per moment, how to fire it and what it costs',
  },
  'icon-effects': {
    path: 'references/icon-effects.md',
    summary:
      'Icons that perform when tapped: when to use one, which effect for which job, and how to wire it',
  },
  island: {
    path: 'references/island.md',
    summary:
      "The iPhone's Dynamic Island: setting it up once, the rules all the Island components share, and which one fits which job",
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
  'social-media': {
    path: 'references/social-media.md',
    summary:
      'Single pieces of a photo app from the Social media group, such as the double-tap like',
  },
  catalogue: {
    path: 'references/catalogue.md',
    summary: 'Every listed SwipeUI item, by category, with its tier and the job it does',
  },
} as const satisfies Record<string, SkillFile>;

/** The architecture skill's files: the same allowlist rule. */
const ARCHITECTURE_FILES = {
  skill: {
    path: 'SKILL.md',
    summary:
      'Entry point: the three layers, the workflows, the reference index and the never-do list',
  },
  instructions: {
    path: 'INSTRUCTIONS.md',
    summary: 'Short always-on rules to paste into AGENTS.md, CLAUDE.md or editor rules',
  },
  structure: {
    path: 'references/structure.md',
    summary: 'Feature folders, where code goes, who may import whom, names',
  },
  mvvm: {
    path: 'references/mvvm.md',
    summary: 'Views, view-model hooks and models: what each holds',
  },
  state: {
    path: 'references/state.md',
    summary: 'Where each piece of state lives: Zustand, TanStack Query, local, persisted, secrets',
  },
  data: {
    path: 'references/data.md',
    summary: 'The HTTP client, repositories, zod at boundaries, errors and storage',
  },
  navigation: {
    path: 'references/navigation.md',
    summary: 'Thin routes, layouts that own headers and providers, params, tabs and modals',
  },
  kits: {
    path: 'references/kits.md',
    summary: 'SwipeUI kits on real data: adapters as repositories, providers in layouts',
  },
  conventions: {
    path: 'references/conventions.md',
    summary: 'TypeScript, names, components, styling, motion, comments and dependencies',
  },
  principles: {
    path: 'references/principles.md',
    summary:
      'The coding principles behind the rest: thin entry points, one home per fact, no extra layers',
  },
  performance: {
    path: 'references/performance.md',
    summary: 'Re-renders, lists, animation, images, start-up and network',
  },
  testing: {
    path: 'references/testing.md',
    summary: "What to test at which level, view-model tests, what tests can't tell you",
  },
  checklist: {
    path: 'references/checklist.md',
    summary: 'Provable checks and judgement before finishing, and the report',
  },
  'profile-feature': {
    path: 'examples/profile-feature.md',
    summary: 'A worked feature from route to repository, with a test',
  },
} as const satisfies Record<string, SkillFile>;

/** The skills this server serves, by the name `get_skill` takes. */
export const SKILLS = {
  design: {
    folder: 'swipeui-design',
    files: DESIGN_FILES as Record<string, SkillFile>,
    aliases: {
      entry: 'skill',
      index: 'skill',
      // The specification's name for tokens, presets and the house look.
      design: 'house-style',
      audit: 'checklist',
      'profile-schema': 'profile',
    } as Record<string, string>,
    kits: true,
  },
  architecture: {
    folder: 'swipeui-architecture',
    files: ARCHITECTURE_FILES as Record<string, SkillFile>,
    aliases: {
      entry: 'skill',
      index: 'skill',
      audit: 'checklist',
      review: 'checklist',
      example: 'profile-feature',
      folders: 'structure',
    } as Record<string, string>,
    kits: false,
  },
} as const;

export type SkillName = keyof typeof SKILLS;
export const SKILL_NAMES = Object.keys(SKILLS) as SkillName[];

/** Files every installed skill carries that are not instructions (never served, always packaged). */
export const SKILL_EXTRA_FILES = ['LICENSE'] as const;

/**
 * Where the skills are: the folder holding `swipeui-design/` and
 * `swipeui-architecture/`. A built package carries its own copies in
 * `skills/` beside the bundle (see `packageSkills`); in this repository the
 * canonical sources are read directly, so the server and installed skills can't drift.
 */
export function defaultSkillsRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const packaged = path.join(here, 'skills');
  if (existsSync(path.join(packaged, SKILLS.design.folder, 'SKILL.md'))) return packaged;
  return path.resolve(here, '../../../../skills');
}

/** One skill's folder inside the skills root. */
export function skillRootOf(skill: SkillName, skillsRoot: string = defaultSkillsRoot()) {
  return path.join(skillsRoot, SKILLS[skill].folder);
}

/** The design skill's folder (the default skill). */
export function defaultSkillRoot(): string {
  return skillRootOf('design');
}

/** `kit-settings` → "Settings". */
const titleOf = (family: string) => family.charAt(0).toUpperCase() + family.slice(1);

/** What each shipped kit's recipe covers; a new kit gets a generic summary until it's added here. */
const KIT_SUMMARIES: Partial<Record<string, string>> = {
  settings: 'The free Settings kit: the schema, values, adapter, routes and props that matter',
  chat: 'Messaging screens, adapters and voice notes',
  assistant:
    'AI assistant screens: the provider, the drawer, switching chats in place and the adapter',
  social: 'Photo feeds, story receipts and follow state',
  music: 'Music screens, queue ordering and playback adapters',
};

/**
 * A skill's full allowlist under `root`: its fixed files and, for the design
 * skill, one recipe per kit family that has `references/kit-<family>.md`. The
 * kit names come from `BLOCK_FAMILIES`, never from a request, so every kit's
 * recipe is served as soon as it ships.
 */
export function skillTable(skill: SkillName, root: string): Record<string, SkillFile> {
  const table: Record<string, SkillFile> = { ...SKILLS[skill].files };
  if (SKILLS[skill].kits) {
    for (const family of BLOCK_FAMILIES) {
      const relative = `references/kit-${family}.md`;
      if (existsSync(path.join(root, relative)))
        table[`kit-${family}`] = {
          path: relative,
          summary:
            KIT_SUMMARIES[family] ??
            `The ${titleOf(family)} kit: its screens, data, adapter, routes and the props that matter`,
        };
    }
  }
  return table;
}

/** The names a skill serves under `root`, in table order. */
export function skillFileNames(skill: SkillName, root: string) {
  return Object.keys(skillTable(skill, root));
}

/** The design skill's files in this installation, for code that lists them. */
export const SKILL_FILES = skillTable('design', defaultSkillRoot());
export const SKILL_FILE_NAMES = Object.keys(SKILL_FILES);

/**
 * Maps a requested name to an allowlisted one, or `undefined`.
 *
 * Accepts the bare name (`motion`), the file name (`motion.md`) and the
 * skill-relative path (`references/motion.md`), in any case. Everything else is
 * unknown, including anything that still looks like a path after that.
 */
export function resolveSkillFileName(
  request: string | undefined,
  skill: SkillName = 'design',
  root: string = skillRootOf(skill),
): string | undefined {
  const name = normaliseSkillRequest(request);
  if (name === undefined) return undefined;
  const table = skillTable(skill, root);
  if (Object.hasOwn(table, name)) return name;
  const aliases = SKILLS[skill].aliases;
  return Object.hasOwn(aliases, name) ? aliases[name] : undefined;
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
  const entry = readAllowlisted(root, 'SKILL.md');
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
  | { ok: true; name: string; path: string; version: string; content: string }
  | { ok: false; requested: string; available: string[] };

/** Reads one allowlisted skill file. Unknown names are a result, not an exception. */
export function getSkillFile(
  request?: string,
  root: string = defaultSkillRoot(),
  skill: SkillName = 'design',
): SkillFileResult {
  const table = skillTable(skill, root);
  const name = resolveSkillFileName(request, skill, root);
  const entry = name ? table[name] : undefined;
  if (!name || !entry) {
    return { ok: false, requested: echoSkillRequest(request), available: Object.keys(table) };
  }
  return {
    ok: true,
    name,
    path: entry.path,
    version: readSkillVersion(root),
    content: readAllowlisted(root, entry.path),
  };
}

/**
 * Copies one skill's allowlisted files (and the licence) into a folder.
 * Nothing that isn't listed is copied, so a stray file in the source folder
 * can't ship. The build of the published server calls this.
 */
export function packageSkill(
  sourceRoot: string,
  outRoot: string,
  skill: SkillName = 'design',
): string[] {
  const files = [
    ...Object.values(skillTable(skill, sourceRoot)).map((file) => file.path),
    ...SKILL_EXTRA_FILES,
  ];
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

/** Copies every skill into `outSkillsRoot/<folder>/`. */
export function packageSkills(sourceSkillsRoot: string, outSkillsRoot: string) {
  return Object.fromEntries(
    SKILL_NAMES.map((skill) => [
      skill,
      packageSkill(skillRootOf(skill, sourceSkillsRoot), skillRootOf(skill, outSkillsRoot), skill),
    ]),
  ) as Record<SkillName, string[]>;
}

/**
 * Both skills' allowlisted files with their contents, for a server with no disk to read: the
 * hosted endpoint reads this at build time. Nothing outside the allowlist is included.
 */
export function buildSkillSnapshot(skillsRoot: string = defaultSkillsRoot()): SkillSnapshot {
  const entry = (skill: SkillName) => {
    const root = skillRootOf(skill, skillsRoot);
    const files = Object.fromEntries(
      Object.entries(skillTable(skill, root)).map(([name, file]) => [
        name,
        { path: file.path, summary: file.summary, content: readAllowlisted(root, file.path) },
      ]),
    );
    return {
      folder: SKILLS[skill].folder,
      version: readSkillVersion(root),
      aliases: { ...SKILLS[skill].aliases },
      files,
    };
  };
  return { design: entry('design'), architecture: entry('architecture') };
}
