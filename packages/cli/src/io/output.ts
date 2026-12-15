import { styleText } from 'node:util';
import type { Writable } from 'node:stream';
import * as clack from '@clack/prompts';
import { CliError } from '@repo/project-core/errors';
import type { FileAction, FileChange } from '@repo/project-core/items';

/** The single JSON object every command prints with --json. */
export type CommandResult = {
  command: string;
  dryRun: boolean;
  project: Record<string, unknown> | null;
  files: { path: string; action: FileAction }[];
  dependencies: { installed: string[]; command: string | null };
  notes: string[];
  nextSteps: string[];
} & Record<string, unknown>;

export type OutputOptions = {
  json: boolean;
  /** Prompts and spinners only run when both stdin and stdout are terminals. */
  interactive: boolean;
  stdout: Writable;
  stderr: Writable;
};

const SYMBOLS: Record<FileAction, string> = { create: '+', update: '~', skip: '!', unchanged: '=' };

/**
 * Every command prints through this, so human output and --json stay in step.
 * In JSON mode nothing but the final object reaches stdout.
 */
export function createOutput({ json, interactive, stdout, stderr }: OutputOptions) {
  const opts = { output: stdout };
  const color = (format: Parameters<typeof styleText>[0], text: string) =>
    interactive ? styleText(format, text) : text;

  return {
    json,
    interactive,

    intro(title: string) {
      if (!json) clack.intro(color('inverse', ` ${title} `), opts);
    },

    step(message: string) {
      if (!json) clack.log.step(message, opts);
    },

    info(message: string) {
      if (!json) clack.log.info(message, opts);
    },

    warn(message: string) {
      if (!json) clack.log.warn(message, opts);
    },

    /** A labelled block of lines, such as the file plan. */
    lines(lines: readonly string[]) {
      if (!json && lines.length > 0) clack.log.message(lines.join('\n'), opts);
    },

    files(changes: readonly FileChange[]) {
      if (json || changes.length === 0) return;
      const width = Math.min(48, Math.max(...changes.map((change) => change.path.length)));
      this.lines(
        changes.map((change) => {
          const line =
            `${SYMBOLS[change.action]} ${change.path.padEnd(width)}  ${change.detail ?? ''}`.trimEnd();
          return change.action === 'unchanged'
            ? color('dim', line)
            : change.action === 'skip'
              ? color('yellow', line)
              : line;
        }),
      );
    },

    /** Runs `task` behind a spinner in a terminal, or a plain step otherwise. */
    async task<T>(
      message: string,
      task: () => Promise<T>,
      done?: (value: T) => string,
    ): Promise<T> {
      if (json) return task();
      if (!interactive) {
        const value = await task();
        clack.log.step(done ? done(value) : message, opts);
        return value;
      }
      const spinner = clack.spinner(opts);
      spinner.start(message);
      try {
        const value = await task();
        spinner.stop(done ? done(value) : message);
        return value;
      } catch (error) {
        spinner.error(message);
        throw error;
      }
    },

    /** Asks to continue in a terminal; elsewhere (and with --yes) it continues. */
    async confirm(message: string, skip: boolean) {
      if (json || skip || !interactive) return;
      const answer = await clack.confirm({ message, ...opts });
      if (clack.isCancel(answer) || !answer)
        throw new CliError('cancelled', 'Cancelled. Nothing was changed.');
    },

    done(result: CommandResult, summary: string) {
      if (json) {
        stdout.write(`${JSON.stringify({ ok: true, ...result }, null, 2)}\n`);
        return;
      }
      for (const note of result.notes) clack.log.warn(note, opts);
      const next =
        result.nextSteps.length > 0
          ? `\n${result.nextSteps.map((step) => `  ${step}`).join('\n')}`
          : '';
      clack.outro(`${summary}${next}`, opts);
    },

    fail(command: string, error: CliError) {
      if (json) {
        stdout.write(
          `${JSON.stringify({ ok: false, command, error: { code: error.code, message: error.message, fix: error.fix ?? null } }, null, 2)}\n`,
        );
        return;
      }
      const errorOpts = { output: stderr };
      clack.log.error(error.message, errorOpts);
      if (error.fix) clack.log.info(`Fix: ${error.fix}`, errorOpts);
    },
  };
}

export type Output = ReturnType<typeof createOutput>;
