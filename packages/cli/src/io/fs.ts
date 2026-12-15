import { access, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { cssEntryFromMetro, PROJECT_FILES } from '@repo/project-core/project';
import type { ProjectSnapshot } from '@repo/project-core/project';

const LOCKFILES = ['pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb', 'package-lock.json'];

async function exists(file: string) {
  return access(file).then(
    () => true,
    () => false,
  );
}

async function readIfExists(file: string) {
  return readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') return undefined;
    throw error;
  });
}

/** Lockfiles in `root` or the nearest parent that has any (monorepos keep one at the top). */
async function findLockfiles(root: string) {
  let dir = root;
  for (;;) {
    const found = (
      await Promise.all(
        LOCKFILES.map(async (name) => ((await exists(path.join(dir, name))) ? name : undefined)),
      )
    ).filter((name): name is string => name !== undefined);
    if (found.length > 0) return found;
    const parent = path.dirname(dir);
    if (parent === dir) return [];
    dir = parent;
  }
}

/** Reads the files `core/` inspects. */
export async function readProject(root: string): Promise<ProjectSnapshot> {
  const files = new Map<string, string>();
  const read = async (file: string) => {
    const content = await readIfExists(path.join(root, file));
    if (content !== undefined) files.set(file, content);
  };
  await Promise.all(PROJECT_FILES.map(read));
  const cssEntry = cssEntryFromMetro(files.get('metro.config.js') ?? files.get('metro.config.cjs'));
  if (cssEntry && !cssEntry.startsWith('..') && !files.has(cssEntry)) await read(cssEntry);
  const globalCss =
    cssEntry ??
    ['global.css', 'src/global.css', 'app/global.css', 'globals.css', 'src/globals.css'].find(
      (file) => files.has(file),
    ) ??
    'global.css';
  await read(path.posix.join(path.posix.dirname(globalCss), 'swipeui-theme.css'));
  const hasSrcDir = await stat(path.join(root, 'src')).then(
    (info) => info.isDirectory(),
    () => false,
  );
  const declarations = new Map<string, string>();
  for (const dir of hasSrcDir ? ['', 'src'] : ['']) {
    const names = await readdir(path.join(root, dir)).catch(() => [] as string[]);
    for (const name of names.filter((entry) => entry.endsWith('.d.ts'))) {
      const file = dir ? `${dir}/${name}` : name;
      const content = await readIfExists(path.join(root, file));
      if (content !== undefined) declarations.set(file, content);
    }
  }
  return { root, files, declarations, hasSrcDir, lockfiles: await findLockfiles(root) };
}

/** Contents of the given project files; missing ones are left out. */
export async function readFiles(root: string, files: readonly string[]) {
  const contents = new Map<string, string>();
  await Promise.all(
    files.map(async (file) => {
      const content = await readIfExists(path.join(root, file));
      if (content !== undefined) contents.set(file, content);
    }),
  );
  return contents;
}

/** Every .ts and .tsx file under `dir` (a project path), with its content. */
export async function readTree(root: string, dir: string) {
  const contents = new Map<string, string>();
  const entries = await readdir(path.join(root, dir), {
    recursive: true,
    withFileTypes: true,
  }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;
    const file = path
      .relative(root, path.join(entry.parentPath, entry.name))
      .split(path.sep)
      .join('/');
    contents.set(file, await readFile(path.join(root, file), 'utf8'));
  }
  return contents;
}

/** Writes each file, creating folders as needed. Paths are project-relative. */
export async function writeFiles(
  root: string,
  files: readonly { path: string; content: string }[],
) {
  for (const file of files) {
    const target = path.resolve(root, file.path);
    if (!target.startsWith(path.resolve(root) + path.sep)) {
      throw new Error(`Refusing to write outside the project: ${file.path}`);
    }
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, file.content);
  }
}
