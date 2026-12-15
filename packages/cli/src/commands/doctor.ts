import { runChecks } from '@repo/project-core/doctor';
import {
  describeProject,
  destinationFor,
  detectProject,
  projectSummary,
} from '@repo/project-core/project';
import { readProject, readTree } from '../io/fs.ts';
import type { Context } from './context.ts';

const SYMBOLS = { ok: '✔', warn: '▲', problem: '✖' } as const;

/** `swipeui doctor`: checks the setup and prints a fix for each problem. Exit code 2 when there are problems. */
export async function doctor(context: Context) {
  const { output, env } = context;
  const snapshot = await readProject(context.cwd);
  const project = detectProject(snapshot);
  output.intro('swipeui doctor');
  output.step(describeProject(project));
  const installed = await readTree(context.cwd, destinationFor(project, 'components/swipeui'));
  const checks = runChecks(snapshot, project, installed, env);
  output.lines(
    checks.map(
      (check) =>
        `${SYMBOLS[check.status]} ${check.message}${check.fix && check.status !== 'ok' ? `\n  Fix: ${check.fix}` : ''}`,
    ),
  );
  const problems = checks.filter((check) => check.status === 'problem').length;
  output.done(
    {
      command: 'doctor',
      dryRun: false,
      project: projectSummary(project),
      files: [],
      dependencies: { installed: [], command: null },
      notes: [],
      nextSteps: [],
      problems,
      checks,
    },
    problems === 0 ? 'No problems found.' : `${problems} problem${problems === 1 ? '' : 's'}`,
  );
  return problems === 0 ? 0 : 2;
}
