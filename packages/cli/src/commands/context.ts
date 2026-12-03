import type { Env } from '../core/env.ts';
import type { ConfigEdit } from '../core/config-files.ts';
import { formatCommand } from '../core/install.ts';
import type { Command } from '../core/install.ts';
import type { FileChange } from '../core/items.ts';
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
