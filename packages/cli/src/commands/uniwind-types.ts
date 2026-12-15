import { access, readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
import { uniwindTypes } from '@repo/project-core/theme-metro';
import { runCommand } from '../io/exec.ts';
import type { Context } from './context.ts';

const exists = (file: string) =>
  access(file).then(
    () => true,
    () => false,
  );

/**
 * The manifest of the package the project's Metro would load: `node_modules/<name>` in the
 * project or the nearest folder above it, as Node looks. Never `NODE_PATH` or the global folders,
 * where pnpm's launchers put other workspaces' packages.
 */
async function projectPackage(cwd: string, name: string) {
  for (let dir = path.resolve(cwd); ;) {
    const manifest = path.join(dir, 'node_modules', name, 'package.json');
    if (await exists(manifest)) return realpath(manifest);
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

/**
 * The project's own `uniwind` command. `generate-artifacts` arrived in Uniwind 1.8.0, so older
 * versions are `unsupported`.
 */
async function projectUniwind(
  cwd: string,
): Promise<{ status: 'ready'; bin: string } | { status: 'missing' } | { status: 'unsupported' }> {
  const manifestPath = await projectPackage(cwd, 'uniwind');
  if (!manifestPath) return { status: 'missing' };
  try {
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {
      version?: unknown;
      bin?: unknown;
    };
    const [major = 0, minor = 0] = String(manifest.version).split('.').map(Number);
    const bin =
      typeof manifest.bin === 'string'
        ? manifest.bin
        : manifest.bin && typeof manifest.bin === 'object' && 'uniwind' in manifest.bin
          ? manifest.bin.uniwind
          : undefined;
    if (!(major > 1 || (major === 1 && minor >= 8)) || typeof bin !== 'string')
      return { status: 'unsupported' };
    return { status: 'ready', bin: path.resolve(path.dirname(manifestPath), bin) };
  } catch {
    return { status: 'unsupported' };
  }
}

export type UniwindTypesPlan = {
  /** Project-relative, such as `uniwind-types.d.ts`. */
  file: string;
  args: string[];
  /** The command to show, or to run by hand. */
  command: string;
  /** Whether `init` writes the file: Uniwind is installed, or this run installs it. */
  write: boolean;
};

/**
 * Uniwind teaches TypeScript `className` through a declarations file that Metro writes when it
 * starts, so a typecheck before Metro's first start fails on every SwipeUI file. Plans that file
 * when it's missing. Undefined leaves it to Metro: the file exists, the Metro options aren't
 * literal, or the project's Uniwind is older than 1.8.0.
 */
export async function planUniwindTypes(
  cwd: string,
  metro: string | undefined,
  cssEntry: string,
  installsUniwind: boolean,
): Promise<UniwindTypesPlan | undefined> {
  const plan = metro === undefined ? undefined : uniwindTypes(metro, cssEntry);
  if (!plan || (await exists(path.join(cwd, plan.file)))) return undefined;
  const uniwind = await projectUniwind(cwd);
  if (uniwind.status === 'unsupported') return undefined;
  return {
    ...plan,
    command: `npx uniwind ${plan.args.join(' ')}`,
    write: uniwind.status === 'ready' || installsUniwind,
  };
}

/** Writes the planned file with the project's own Uniwind; true when the file is there after. */
export async function writeUniwindTypes(
  { cwd, output }: Pick<Context, 'cwd' | 'output'>,
  plan: UniwindTypesPlan,
) {
  // Resolved again: this run may have just installed Uniwind.
  const uniwind = await projectUniwind(cwd);
  if (uniwind.status !== 'ready') return false;
  output.step(`Running ${plan.command}`);
  try {
    // Run the bin with this Node rather than through npx, which could download a package.
    await runCommand(
      { file: process.execPath, args: [uniwind.bin, ...plan.args], packages: [] },
      { cwd, quiet: output.json, shell: false },
    );
  } catch {
    return false;
  }
  return exists(path.join(cwd, plan.file));
}
