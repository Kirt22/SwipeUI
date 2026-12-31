import path from 'node:path';
import { DEFAULT_REGISTRY_URL, RegistryError, createRegistryClient } from '@repo/registry-core';
import type { SkillBundle, SkillIndex } from '@repo/registry-core';
import { licenseKey, registryUrl } from '@repo/project-core/env';
import { CliError } from '@repo/project-core/errors';
import { isOlderVersion } from '@repo/project-core/items';
import type { FileAction } from '@repo/project-core/items';
import { ENV_FILES } from '@repo/project-core/project';
import { readFiles } from '../io/fs.ts';
import {
  hasContent,
  isFolder,
  readInstalledSkill,
  realFolder,
  replaceSkillFolder,
  skillFile,
} from '../io/skill-folders.ts';
import type { Context } from './context.ts';

/** Where agents look for a project's skills: Claude Code reads the first, other agents the second. */
const SKILL_FOLDERS = ['.claude/skills', '.agents/skills'];

type IndexEntry = SkillIndex['skills'][number];

/** The skill that says which of the others to use. */
const GUIDE = 'swipeui-guide';

/** What `skills add` does to one skill in one place. */
type FolderPlan = {
  skill: SkillBundle;
  folder: string;
  action: FileAction;
  detail: string;
  files: { path: string; action: FileAction }[];
  /** Files there now that the skill doesn't have; they go when the folder is replaced. */
  removed: string[];
};

const count = (amount: number, noun: string) => `${amount} ${noun}${amount === 1 ? '' : 's'}`;

/** Up to three titles in full; past that, the first three and how many more there are. */
function titleList(titles: readonly string[]) {
  if (titles.length <= 3) return titles.join(', ');
  return `${titles.slice(0, 3).join(', ')} and ${count(titles.length - 3, 'other')}`;
}

/** `skills list` shows what there is and what is installed; `skills add` installs it. */
export async function skills(args: readonly string[], context: Context) {
  const [action, ...names] = args;
  if ((action !== 'list' && action !== 'add') || (action === 'list' && names.length > 0))
    throw new CliError(
      'usage',
      'Use skills list or skills add [names…].',
      'npx @swipeui/cli skills add',
    );
  if (!(await isFolder(context.cwd)))
    throw new CliError('no-project', `${context.cwd} isn't a folder.`, 'Check --cwd.');
  context.output.intro(`swipeui skills ${action}`);
  return action === 'list' ? listSkills(context) : addSkills([...new Set(names)], context);
}

/** The registry client, and whether a licence key was found. The key itself goes no further. */
async function connect(context: Context) {
  const files = await readFiles(context.cwd, ['components.json', ...ENV_FILES]);
  const key = licenseKey(context.env, files);
  const client = createRegistryClient({
    baseUrl: registryUrl(context.env, files.get('components.json')),
    ...(key ? { licenseKey: key } : {}),
    ...(context.fetch ? { fetch: context.fetch } : {}),
  });
  return { client, hasKey: key !== undefined };
}

/** A missing skill or list needs its own advice: the usual one is about items. */
async function withSkillFix<T>(task: Promise<T>, fix: string): Promise<T> {
  return task.catch((error: unknown) => {
    if (error instanceof RegistryError && error.code === 'not-found')
      throw new CliError(error.code, error.message, fix);
    throw error;
  });
}

function fetchIndex(context: Context, client: ReturnType<typeof createRegistryClient>) {
  return context.output.task(
    'Fetching the list of skills',
    () =>
      withSkillFix(
        client.getSkillIndex(),
        'This registry has no skills. Check SWIPEUI_REGISTRY_URL and components.json.',
      ),
    () => 'Fetched the list of skills',
  );
}

/** The folders that hold skill folders, each place once even when one links to the other. */
async function skillRoots({ cwd, flags }: Context) {
  const roots = new Map<string, string>();
  for (const dir of flags.dir === undefined ? SKILL_FOLDERS : [flags.dir]) {
    const root = path.resolve(cwd, dir);
    const real = await realFolder(root);
    if (!roots.has(real)) roots.set(real, root);
  }
  return [...roots.values()];
}

/** A path as printed: relative inside the project, absolute outside it. */
function shown(cwd: string, target: string) {
  const relative = path.relative(cwd, target);
  const outside = relative === '..' || relative.startsWith(`..${path.sep}`);
  return (outside || path.isAbsolute(relative) ? target : relative).split(path.sep).join('/');
}

async function listSkills(context: Context) {
  const { output, flags, cwd } = context;
  const { client } = await connect(context);
  const index = await fetchIndex(context, client);
  const roots = await skillRoots(context);
  const items = await Promise.all(
    index.skills.map(async (skill) => {
      const installed: { path: string; version: string | null }[] = [];
      for (const root of roots) {
        const folder = path.join(root, skill.name);
        const found = await readInstalledSkill(folder);
        if (found?.paths.includes('SKILL.md'))
          installed.push({ path: shown(cwd, folder), version: found.version ?? null });
      }
      const outdated = installed.flatMap(({ version }) =>
        version !== null && isOlderVersion(version, skill.version) ? [version] : [],
      );
      return { ...skill, installed, updateAvailable: outdated.length > 0, outdated };
    }),
  );
  const nameWidth = Math.max(0, ...items.map((item) => item.name.length));
  const versionWidth = Math.max(0, ...items.map((item) => item.version.length));
  output.lines(
    items.map((item) => {
      const status = item.updateAvailable
        ? `update available (${[...new Set(item.outdated)].join(', ')} installed)`
        : item.installed.length > 0
          ? 'installed'
          : 'not installed';
      return `${item.name.padEnd(nameWidth)}  ${item.version.padEnd(versionWidth)}  ${item.tier === 'pro' ? 'Pro ' : 'Free'}  ${status}`;
    }),
  );
  const updates = items.filter((item) => item.updateAvailable).map((item) => item.name);
  const dir = flags.dir === undefined ? '' : ` --dir ${JSON.stringify(flags.dir)}`;
  const free = items.filter((item) => item.tier === 'free').length;
  output.done(
    {
      command: 'skills list',
      dryRun: false,
      project: null,
      files: [],
      dependencies: { installed: [], command: null },
      notes: [],
      nextSteps:
        updates.length > 0
          ? [`Update: npx @swipeui/cli skills add ${updates.join(' ')} --overwrite${dir}`]
          : items.every((item) => item.installed.length === 0)
            ? [`Install: npx @swipeui/cli skills add${dir}`]
            : [],
      items: items.map(({ name, title, summary, tier, version, installed, updateAvailable }) => ({
        name,
        title,
        summary,
        tier,
        version,
        installed,
        updateAvailable,
      })),
    },
    `${free} free, ${items.length - free} Pro`,
  );
  return 0;
}

/** The skills asked for, or every one the key allows. Explains unknown names and a missing key. */
function chooseSkills(index: SkillIndex, names: readonly string[], hasKey: boolean): IndexEntry[] {
  if (names.length === 0) return index.skills.filter((skill) => hasKey || skill.tier === 'free');
  const unknown = names.filter((name) => !index.skills.some((skill) => skill.name === name));
  if (unknown.length > 0)
    throw new CliError(
      'not-found',
      `${unknown.map((name) => `"${name}"`).join(', ')} ${unknown.length === 1 ? "isn't a SwipeUI skill" : "aren't SwipeUI skills"}. The skills are ${index.skills.map((skill) => skill.name).join(', ')}.`,
      'npx @swipeui/cli skills list',
    );
  const chosen = index.skills.filter((skill) => names.includes(skill.name));
  const pro = chosen.filter((skill) => skill.tier === 'pro').map((skill) => skill.name);
  if (pro.length > 0 && !hasKey)
    throw new CliError(
      'unauthorized',
      `${pro.join(', ')} ${pro.length === 1 ? 'is a Pro skill and needs' : 'are Pro skills and need'} your licence key in SWIPEUI_LICENSE_KEY.`,
      `Put the key from ${DEFAULT_REGISTRY_URL}/account in .env.local, or get Pro at ${DEFAULT_REGISTRY_URL}/pricing.`,
    );
  return chosen;
}

async function planFolder(
  skill: SkillBundle,
  folder: string,
  overwrite: boolean,
): Promise<FolderPlan> {
  const label = `${skill.version}, ${count(skill.files.length, 'file')}`;
  // Every path is checked before anything is written.
  for (const file of skill.files) skillFile(folder, file.path);
  const current = await readInstalledSkill(folder);
  if (!current || (!current.foreign && current.paths.length === 0))
    return {
      skill,
      folder,
      action: 'create',
      detail: label,
      files: skill.files.map((file) => ({ path: file.path, action: 'create' })),
      removed: [],
    };
  const files = await Promise.all(
    skill.files.map(async (file): Promise<{ path: string; action: FileAction }> => {
      if (!current.paths.includes(file.path)) return { path: file.path, action: 'create' };
      const same = await hasContent(folder, file.path, file.content);
      return { path: file.path, action: same ? 'unchanged' : 'update' };
    }),
  );
  const extra = current.paths.filter((file) => !skill.files.some(({ path }) => path === file));
  if (extra.length === 0 && files.every((file) => file.action === 'unchanged'))
    return { skill, folder, action: 'unchanged', detail: 'up to date', files, removed: [] };
  if (!overwrite)
    return {
      skill,
      folder,
      action: 'skip',
      detail:
        current.version && isOlderVersion(current.version, skill.version)
          ? `${current.version} here, ${skill.version} available`
          : 'differs from the registry',
      files: files.map((file) =>
        file.action === 'unchanged' ? file : { path: file.path, action: 'skip' },
      ),
      removed: [],
    };
  // Files seen through a link stay where they are; only the link goes.
  return {
    skill,
    folder,
    action: 'update',
    detail: label,
    files,
    removed: current.foreign ? [] : extra,
  };
}

/**
 * What to do once the guide is there. The lines are the buyer's to paste: the CLI never edits the
 * rules a project gives its agents.
 */
const guideSteps = (folder: string) => [
  `Not sure which skill to use? Ask your agent "where do I start?" and it opens ${GUIDE}.`,
  `To make your agent open the right skill by itself, copy the three lines in ${folder}/INSTRUCTIONS.md into your AGENTS.md or CLAUDE.md.`,
];

async function addSkills(names: readonly string[], context: Context) {
  const { output, flags, cwd } = context;
  const { client, hasKey } = await connect(context);
  const index = await fetchIndex(context, client);
  const chosen = chooseSkills(index, names, hasKey);
  const bundles = await output.task(
    `Fetching ${count(chosen.length, 'skill')}`,
    () =>
      withSkillFix(
        Promise.all(
          chosen.map(({ name, tier }) =>
            tier === 'pro' ? client.getProSkill(name) : client.getSkill(name),
          ),
        ),
        'npx @swipeui/cli skills list',
      ),
    () => `Fetched ${count(chosen.length, 'skill')}`,
  );

  const roots = await skillRoots(context);
  const plans: FolderPlan[] = [];
  for (const skill of bundles)
    for (const root of roots)
      plans.push(await planFolder(skill, path.join(root, skill.name), flags.overwrite));
  output.files(
    plans.map(({ folder, action, detail }) => ({ path: shown(cwd, folder), action, detail })),
  );

  const writes = plans.filter(({ action }) => action === 'create' || action === 'update');
  const replaced = writes.filter(({ action }) => action === 'update').length;
  if (!flags.dryRun) {
    if (replaced > 0)
      await output.confirm(
        `Replace ${count(replaced, 'skill folder')}? Any edits there are lost.`,
        flags.yes,
      );
    for (const { folder, skill } of writes) await replaceSkillFolder(folder, skill.files);
  }

  const notes: string[] = [];
  const skipped = plans.filter(({ action }) => action === 'skip').length;
  if (skipped > 0)
    notes.push(
      `${count(skipped, 'skill folder')} ${skipped === 1 ? 'was' : 'were'} left as ${skipped === 1 ? 'it was' : 'they were'} because ${skipped === 1 ? 'it differs' : 'they differ'} from the registry. Use --overwrite to replace ${skipped === 1 ? 'it' : 'them'}.`,
    );
  const removed = plans.flatMap(({ folder, removed: files }) =>
    files.map((file) => shown(cwd, path.join(folder, file))),
  );
  if (removed.length > 0)
    notes.push(
      `${flags.dryRun ? 'Would remove' : 'Removed'} ${count(removed.length, 'file')} the skills don't have: ${removed.join(', ')}.`,
    );
  if (!flags.dryRun && writes.some(({ skill }) => skill.tier === 'pro'))
    notes.push('Pro skills are licensed to you: keep them out of public repositories.');
  const pro = index.skills.filter((skill) => skill.tier === 'pro');
  if (names.length === 0 && !hasKey && pro.length > 0)
    notes.push(
      `${count(pro.length, 'more skill')} ${pro.length === 1 ? 'comes' : 'come'} with SwipeUI Pro: ${titleList(pro.map((skill) => skill.title))}. See ${DEFAULT_REGISTRY_URL}/pricing, then set SWIPEUI_LICENSE_KEY.`,
    );

  const guide = writes.find(({ skill }) => skill.name === GUIDE);
  output.done(
    {
      command: 'skills add',
      dryRun: flags.dryRun,
      project: null,
      files: plans.flatMap(({ folder, files }) =>
        files.map((file) => ({
          path: shown(cwd, path.join(folder, file.path)),
          action: file.action,
        })),
      ),
      dependencies: { installed: [], command: null },
      notes,
      nextSteps: !flags.dryRun && guide ? guideSteps(shown(cwd, guide.folder)) : [],
      items: bundles.map(({ name, tier, version }) => ({ name, tier, version })),
      removed,
    },
    flags.dryRun ? 'Dry run: nothing was written.' : 'Done.',
  );
  return 0;
}
