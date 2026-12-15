import { spawn } from 'node:child_process';
import { CliError } from '@repo/project-core/errors';
import { formatCommand } from '@repo/project-core/install';
import type { Command } from '@repo/project-core/install';

/**
 * Runs a command in the project. With `quiet` (for --json) its output goes to
 * stderr so stdout stays one JSON object.
 */
export async function runCommand(
  command: Command,
  {
    cwd,
    quiet,
    // npx and package managers are .cmd shims on Windows; Node itself is not.
    shell = process.platform === 'win32',
  }: { cwd: string; quiet: boolean; shell?: boolean },
) {
  const code = await new Promise<number | null>((resolve, reject) => {
    const child = spawn(command.file, command.args, {
      cwd,
      shell,
      stdio: quiet ? ['ignore', process.stderr, process.stderr] : 'inherit',
    });
    child.on('error', reject);
    child.on('close', resolve);
  }).catch((error: unknown) => {
    throw new CliError(
      'install-failed',
      `Couldn't run ${command.file}: ${error instanceof Error ? error.message : String(error)}.`,
      `Run it yourself: ${formatCommand(command)}`,
    );
  });
  if (code !== 0) {
    throw new CliError(
      'install-failed',
      `${formatCommand(command)} failed (exit code ${code ?? 'none'}).`,
      `Fix the error above, then run: ${formatCommand(command)}`,
    );
  }
}
