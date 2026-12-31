import { RegistryError } from '@repo/registry-core';
import type { RegistryClient } from '@repo/registry-core';
import type { Env } from '@repo/project-core/env';
import type { ConfigEdit } from '@repo/project-core/config-files';
import { CliError } from '@repo/project-core/errors';
import { formatCommand } from '@repo/project-core/install';
import type { Command } from '@repo/project-core/install';
import type { FileChange } from '@repo/project-core/items';
import { requirePreset } from '@repo/project-core/theme-file';
import { runCommand } from '../io/exec.ts';
import { writeFiles } from '../io/fs.ts';
import type { Output } from '../io/output.ts';

export type Flags = {
  theme?: string;
  yes: boolean;
  dryRun: boolean;
  overwrite: boolean;
  skipInstall: boolean;
  family: string | undefined;
  tier: 'free' | 'pro' | undefined;
  /** `skills`: the one folder that holds the skill folders, instead of the default two. */
  dir: string | undefined;
};

/** What every command gets: where to work, the environment and the output. */
export type Context = {
  cwd: string;
  env: Env;
  output: Output;
  flags: Flags;
  /** Injected in tests. */
  fetch?: typeof fetch;
};

/** A config edit as a file change, or undefined when it needs a manual step. */
export function configChange(
  path: string,
  edit: ConfigEdit,
  detail: string,
): FileChange | undefined {
  if (edit.action === 'manual') return undefined;
  if (edit.action === 'unchanged') return { path, action: 'unchanged', detail: 'up to date' };
  return { path, action: edit.action, detail, content: edit.content };
}

/**
 * Writes the changed files and runs the installs, unless this is a dry run.
 * Returns the install command for the result, and next steps for skipped installs.
 */
export async function applyChanges(
  context: Context,
  changes: readonly FileChange[],
  commands: readonly Command[],
): Promise<{ command: string | null; nextSteps: string[] }> {
  const { flags, output, cwd } = context;
  const command = commands.length > 0 ? commands.map(formatCommand).join(' && ') : null;
  if (flags.dryRun) return { command, nextSteps: [] };
  const writes = changes.flatMap((change) =>
    (change.action === 'create' || change.action === 'update') && change.content !== undefined
      ? [{ path: change.path, content: change.content }]
      : [],
  );
  await writeFiles(cwd, writes);
  if (command && flags.skipInstall)
    return { command, nextSteps: [`Install the dependencies: ${command}`] };
  for (const step of commands) {
    output.step(`Running ${formatCommand(step)}`);
    await runCommand(step, { cwd, quiet: output.json });
  }
  return { command, nextSteps: [] };
}

/** The `↓ packages (command)` line under the file plan. */
export function dependencyLines(commands: readonly Command[]) {
  return commands.map(({ file, args, packages }) => {
    const tool = [file, ...args.slice(0, args.length - packages.length)].join(' ');
    return `↓ ${packages.join(' ')}   (${tool})`;
  });
}

/** A theme preset by its short name. An unknown one points at the presets, not at the items. */
export async function fetchPreset(client: RegistryClient, name: string) {
  const item = await client.getItem(`theme-${name}`).catch((error: unknown) => {
    if (error instanceof RegistryError && ['not-found', 'invalid-name'].includes(error.code))
      throw new CliError(
        error.code,
        `"${name}" isn't a theme preset.`,
        'Run `npx @swipeui/cli theme list` to see every preset.',
      );
    throw error;
  });
  return requirePreset(item);
}
