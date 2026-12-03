import { spawn } from 'node:child_process';
import { CliError } from '../core/errors.ts';
import { formatCommand } from '../core/install.ts';
import type { Command } from '../core/install.ts';

/**
 * Runs a command in the project. With `quiet` (for --json) its output goes to
 * stderr so stdout stays one JSON object.
 */
export async function runCommand(
  command: Command,
  { cwd, quiet }: { cwd: string; quiet: boolean },
) {
  const code = await new Promise<number | null>((resolve, reject) => {
    const child = spawn(command.file, command.args, {
      cwd,
      // npx and package managers are .cmd shims on Windows.
      shell: process.platform === 'win32',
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
