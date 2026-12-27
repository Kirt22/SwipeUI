import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { CliError } from '@repo/project-core/errors';
import { skillFilePathSchema } from '@repo/registry-core';
import type { SkillBundle } from '@repo/registry-core';

/** What is at a skill's folder now. */
export type InstalledSkill = {
  /** A symbolic link, or a file where the folder should be. It is replaced, never written through. */
  foreign: boolean;
  /** Every file by its path inside the folder, except `.DS_Store`. */
  paths: string[];
  /** `metadata.version` from its `SKILL.md`, when there is one. */
  version: string | undefined;
};

const isMissing = (error: unknown) =>
  ['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? '');

async function orMissing<T>(value: Promise<T>): Promise<T | undefined> {
  return value.catch((error: unknown) => {
    if (isMissing(error)) return undefined;
    throw error;
  });
}

export async function isFolder(folder: string) {
  return (await orMissing(stat(folder)))?.isDirectory() ?? false;
}

/** `folder` with every link in the part that exists resolved, so two names for one place match. */
export async function realFolder(folder: string): Promise<string> {
  const real = await orMissing(realpath(folder));
  const parent = path.dirname(folder);
  if (real !== undefined || parent === folder) return real ?? folder;
  return path.join(await realFolder(parent), path.basename(folder));
}

/** `metadata.version` from a skill's front matter. */
export function skillVersion(source: string) {
  const header = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1];
  const metadata = /^metadata:[ \t]*\r?\n((?:[ \t]+.*(?:\r?\n|$))+)/m.exec(header ?? '')?.[1];
  return /^[ \t]+version:[ \t]*['"]?(\d+\.\d+\.\d+)\b/m.exec(metadata ?? '')?.[1];
}

export async function readInstalledSkill(folder: string): Promise<InstalledSkill | undefined> {
  const info = await orMissing(lstat(folder));
  if (!info) return undefined;
  const entries = (await isFolder(folder))
    ? await readdir(folder, { recursive: true, withFileTypes: true })
    : [];
  const paths = entries
    .filter((entry) => !entry.isDirectory() && entry.name !== '.DS_Store')
    .map((entry) =>
      path.relative(folder, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'),
    )
    .sort();
  const source = await orMissing(readFile(path.join(folder, 'SKILL.md'), 'utf8'));
  return {
    foreign: !info.isDirectory(),
    paths,
    version: source === undefined ? undefined : skillVersion(source),
  };
}

/** Whether the file at `file` inside `folder` holds exactly `content`. */
export async function hasContent(folder: string, file: string, content: string) {
  return (await orMissing(readFile(skillFile(folder, file), 'utf8'))) === content;
}

/** Where a bundle's file goes. Throws for any path that is not plainly inside `folder`. */
export function skillFile(folder: string, file: string) {
  const root = path.resolve(folder);
  const target = path.resolve(root, file);
  if (!skillFilePathSchema.safeParse(file).success || !target.startsWith(root + path.sep))
    throw new CliError(
      'invalid-response',
      'The registry sent a file path outside its skill folder. Nothing was written.',
    );
  return target;
}

/**
 * Puts `files` at `folder` as its only contents, all or none: they are written
 * beside it first, then swapped in, and what was there comes back if that fails.
 */
export async function replaceSkillFolder(folder: string, files: SkillBundle['files']) {
  const parent = path.dirname(folder);
  await mkdir(parent, { recursive: true });
  const staging = await mkdtemp(path.join(parent, '.swipeui-'));
  const next = path.join(staging, 'next');
  const previous = path.join(staging, 'previous');
  let keepStaging = false;
  try {
    for (const file of files) {
      const target = skillFile(next, file.path);
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, file.content);
    }
    const replaced = (await orMissing(rename(folder, previous).then(() => true))) ?? false;
    try {
      await rename(next, folder);
    } catch (error) {
      if (replaced) {
        keepStaging = true;
        await rename(previous, folder);
        keepStaging = false;
      }
      throw error;
    }
  } finally {
    if (!keepStaging) await rm(staging, { recursive: true, force: true });
  }
}
