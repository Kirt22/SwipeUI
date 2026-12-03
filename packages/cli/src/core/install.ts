import type { DependencyPlan } from './items.ts';
import type { Project } from './project.ts';

/** One command to run, as argv, and the packages it installs (the tail of `args`). */
export type Command = { file: string; args: string[]; packages: string[] };

/**
 * How to install packages: `npx expo install` whenever the project depends on
 * `expo` (it picks versions that match the SDK), otherwise the package manager.
 */
export function installCommands(
  project: Pick<Project, 'dependencies' | 'packageManager'>,
  plan: DependencyPlan,
): Command[] {
  const commands: Command[] = [];
  const add: Record<Project['packageManager'], string[]> = {
    pnpm: ['add'],
    yarn: ['add'],
    bun: ['add'],
    npm: ['install'],
  };
  if (plan.dependencies.length > 0) {
    commands.push(
      'expo' in project.dependencies
        ? {
            file: 'npx',
            args: ['expo', 'install', ...plan.dependencies],
            packages: plan.dependencies,
          }
        : {
            file: project.packageManager,
            args: [...add[project.packageManager], ...plan.dependencies],
            packages: plan.dependencies,
          },
    );
  }
  if (plan.devDependencies.length > 0) {
    const dev = project.packageManager === 'npm' ? '--save-dev' : '--dev';
    commands.push({
      file: project.packageManager,
      args: [...add[project.packageManager], dev, ...plan.devDependencies],
      packages: plan.devDependencies,
    });
  }
  return commands;
}

export function formatCommand(command: Command) {
  return [command.file, ...command.args].join(' ');
}
