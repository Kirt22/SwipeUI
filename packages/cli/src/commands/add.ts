import { createRegistryClient } from '@repo/registry-core';
import { babelHasWorklets, hasSwipeuiRegistry } from '@repo/project-core/config-files';
import { licenseKey, registryUrl } from '@repo/project-core/env';
import { CliError } from '@repo/project-core/errors';
import { installCommands } from '@repo/project-core/install';
import {
  itemNotes,
  parseItemArgument,
  planDependencies,
  planItemFiles,
  resolveItems,
  skippedNotes,
} from '@repo/project-core/items';
import {
  describeProject,
  destinationFor,
  detectProject,
  projectSummary,
  requireUniwindProject,
} from '@repo/project-core/project';
import { readFiles, readProject } from '../io/fs.ts';
import { applyChanges, dependencyLines } from './context.ts';
import type { Context } from './context.ts';

/** `swipeui add <items…>`: fetches items and their registry dependencies and writes them. */
export async function add(argumentsList: readonly string[], context: Context) {
  const { output, flags, env } = context;
  if (argumentsList.length === 0) {
    throw new CliError('usage', 'Name at least one item to add.', 'npx @swipeui/cli add button');
  }
  const names = [...new Set(argumentsList.map(parseItemArgument))];
  const snapshot = await readProject(context.cwd);
  const project = detectProject(snapshot);
  requireUniwindProject(project);
  // Projects set up for shadcn have a components.json too: only `init` adds our registry to it.
  if (!hasSwipeuiRegistry(snapshot.files.get('components.json'))) {
    throw new CliError(
      'not-initialised',
      "This project isn't set up for SwipeUI yet.",
      'npx @swipeui/cli init',
    );
  }
  output.intro('swipeui add');
  output.step(describeProject(project));

  const client = createRegistryClient({
    baseUrl: registryUrl(env, snapshot.files.get('components.json')),
    licenseKey: licenseKey(env, snapshot.files),
    ...(context.fetch ? { fetch: context.fetch } : {}),
  });
  const items = await output.task(
    `Fetching ${names.join(', ')}`,
    async () =>
      resolveItems(names, await client.getCatalogue(), (name, pro) =>
        pro ? client.getProItem(name) : client.getItem(name),
      ),
    (resolved) => {
      const extra = resolved.map((item) => item.name).filter((name) => !names.includes(name));
      return extra.length > 0
        ? `${names.join(', ')} ${names.length === 1 ? 'needs' : 'need'} ${extra.join(', ')}`
        : `Fetched ${names.join(', ')}`;
    },
  );

  const themeItem = items.find((item) => item.type === 'registry:theme');
  if (themeItem)
    throw new CliError(
      'usage',
      'Theme presets are installed with the theme commands.',
      `npx @swipeui/cli theme add ${themeItem.name.replace(/^theme-/, '')}`,
    );

  const destinations = items.flatMap((item) =>
    item.files.map((file) => destinationFor(project, file.target)),
  );
  const existing = await readFiles(context.cwd, destinations);
  const changes = planItemFiles(items, project, existing, { overwrite: flags.overwrite });
  const plan = planDependencies(items, project.dependencies);
  const commands = installCommands(project, plan);
  const babelReady = babelHasWorklets(
    project.babelConfig ? snapshot.files.get(project.babelConfig) : undefined,
    project.kind,
  );
  output.files(changes);
  output.lines(dependencyLines(commands));

  const { command, nextSteps } = await applyChanges(context, changes, commands);
  const notes = [...skippedNotes(changes), ...itemNotes(items, plan, project, babelReady)];
  output.done(
    {
      command: 'add',
      dryRun: flags.dryRun,
      project: projectSummary(project),
      files: changes.map(({ path, action }) => ({ path, action })),
      dependencies: { installed: [...plan.dependencies, ...plan.devDependencies], command },
      notes,
      nextSteps,
      items: items.map((item) => ({ name: item.name, version: item.meta.version })),
    },
    flags.dryRun ? 'Dry run: nothing was written or installed.' : 'Done.',
  );
  return 0;
}
