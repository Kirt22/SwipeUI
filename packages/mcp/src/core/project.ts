import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { TypeScript } from '@repo/project-core/audit/types';
import {
  ENV_FILES,
  PROJECT_FILES,
  cssEntryFromMetro,
  detectProject,
} from '@repo/project-core/project';
import type { Project } from '@repo/project-core/project';
import { THEME_FILE } from '@repo/project-core/theme-file';
import { parseStamp } from '@repo/registry-core';

/** No project file the server reads is this big; a bigger one is skipped. */
export const MAX_FILE_BYTES = 512 * 1024;

export type ProjectRoot = { ok: true; root: string } | { ok: false; message: string; fix: string };

/**
 * The project the tools read: `SWIPEUI_PROJECT_ROOT` when set, otherwise the
 * folder the client started the server in. `project` names a sub-folder for
 * monorepos and never leaves that base folder.
 */
export function resolveProjectRoot(
  env: Readonly<Record<string, string | undefined>>,
  cwd: string,
  project?: string,
): ProjectRoot {
  const base = path.resolve(cwd, env.SWIPEUI_PROJECT_ROOT?.trim() || '.');
  if (!existsSync(base) || !statSync(base).isDirectory()) {
    return {
      ok: false,
      message: `The project folder ${base} doesn't exist.`,
      fix: 'Start the MCP server from your app folder, or set SWIPEUI_PROJECT_ROOT to it.',
    };
  }
  if (!project) return { ok: true, root: realpathSync(base) };
  if (path.isAbsolute(project)) {
    return {
      ok: false,
      message: '`project` must be a folder inside the project, not an absolute path.',
      fix: 'Pass a relative path such as apps/mobile.',
    };
  }
  const baseReal = realpathSync(base);
  const target = path.resolve(baseReal, project);
  const inside = (candidate: string) =>
    candidate === baseReal || candidate.startsWith(baseReal + path.sep);
  if (!inside(target) || !existsSync(target) || !inside(realpathSync(target))) {
    return {
      ok: false,
      message: `"${project}" isn't a folder inside ${baseReal}.`,
      fix: 'Pass a relative path to the app folder, such as apps/mobile.',
    };
  }
  return { ok: true, root: realpathSync(target) };
}

/**
 * Reads one file inside `root`. The real path must stay inside the root, so a
 * symbolic link can't lead out of the project. Missing, oversized and
 * unreadable files are `undefined`.
 */
export function readConfined(root: string, relative: string): string | undefined {
  if (path.isAbsolute(relative)) return undefined;
  const target = path.resolve(root, relative);
  if (!target.startsWith(root + path.sep)) return undefined;
  try {
    const real = realpathSync(target);
    if (!real.startsWith(root + path.sep)) return undefined;
    const info = statSync(real);
    if (!info.isFile() || info.size > MAX_FILE_BYTES) return undefined;
    return readFileSync(real, 'utf8');
  } catch {
    return undefined;
  }
}

export type ProjectFiles = {
  root: string;
  files: Map<string, string>;
  /** `undefined` when the folder isn't a React Native project; `problem` says why. */
  project: Project | undefined;
  problem: string | undefined;
  /** The CSS file Uniwind reads, and the SwipeUI theme file next to it. */
  globalCss: string | undefined;
  themeFile: string;
  themeSource: string | undefined;
};

/**
 * The project files the tools inspect, read the way the CLI reads them, except
 * that environment files are never opened: the server has no use for a
 * licence key.
 */
export function readProjectFiles(root: string): ProjectFiles {
  const files = new Map<string, string>();
  const skip = new Set<string>(ENV_FILES);
  for (const file of PROJECT_FILES) {
    if (skip.has(file)) continue;
    const content = readConfined(root, file);
    if (content !== undefined) files.set(file, content);
  }
  const cssEntry = cssEntryFromMetro(files.get('metro.config.js') ?? files.get('metro.config.cjs'));
  if (cssEntry && !files.has(cssEntry)) {
    const content = readConfined(root, cssEntry);
    if (content !== undefined) files.set(cssEntry, content);
  }
  let project: Project | undefined;
  let problem: string | undefined;
  try {
    project = detectProject({
      root,
      files,
      hasSrcDir: existsSync(path.join(root, 'src')),
      lockfiles: [],
    });
  } catch (error) {
    problem = error instanceof Error ? error.message : String(error);
  }
  const globalCss = project?.globalCss ?? cssEntry;
  const themeFile = path.posix.join(path.posix.dirname(globalCss ?? 'global.css'), THEME_FILE);
  const themeSource = readConfined(root, themeFile);
  return { root, files, project, problem, globalCss, themeFile, themeSource };
}

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.expo',
  'dist',
  'build',
  'ios',
  'android',
  '.next',
  'coverage',
]);

export type SourceFiles = { files: string[]; truncated: boolean };

/**
 * The `.ts` and `.tsx` files at `relative` (a file or a folder) inside `root`,
 * as project-relative POSIX paths. Generated, native and dependency folders are
 * skipped, and so are symbolic links.
 */
export function listSourceFiles(
  root: string,
  relative: string,
  limit: number,
): SourceFiles | undefined {
  if (path.isAbsolute(relative)) return undefined;
  const start = path.resolve(root, relative);
  if (start !== root && !start.startsWith(root + path.sep)) return undefined;
  if (!existsSync(start)) return undefined;
  const files: string[] = [];
  let truncated = false;
  const toRelative = (absolute: string) => path.relative(root, absolute).split(path.sep).join('/');
  const visit = (absolute: string) => {
    if (files.length >= limit) {
      truncated = true;
      return;
    }
    const info = lstatSync(absolute);
    if (info.isSymbolicLink()) return;
    if (info.isFile()) {
      if (/\.tsx?$/.test(absolute) && !absolute.endsWith('.d.ts')) files.push(toRelative(absolute));
      return;
    }
    if (!info.isDirectory()) return;
    for (const entry of readdirSync(absolute).sort()) {
      if (SKIP_DIRS.has(entry) || entry.startsWith('.')) continue;
      visit(path.join(absolute, entry));
      if (truncated) return;
    }
  };
  visit(start);
  return { files, truncated };
}

/** SwipeUI items installed in the project, from the stamp at the top of each installed file. */
export function installedItems(root: string): Set<string> {
  const names = new Set<string>();
  for (const dir of ['components/swipeui', 'src/components/swipeui']) {
    const listing = listSourceFiles(root, dir, 2000);
    for (const file of listing?.files ?? []) {
      const stamp = parseStamp(readConfined(root, file) ?? '');
      if (stamp) names.add(stamp.name);
    }
  }
  return names;
}

/**
 * The project's own TypeScript compiler, resolved from its folder (and the
 * folders above it, as Node does). The server bundles no compiler.
 */
export function loadProjectTypeScript(root: string): TypeScript | undefined {
  try {
    const require = createRequire(path.join(root, 'package.json'));
    const loaded: unknown = require('typescript');
    const ts = loaded as Partial<TypeScript> | undefined;
    return typeof ts?.createSourceFile === 'function' ? (loaded as TypeScript) : undefined;
  } catch {
    return undefined;
  }
}
