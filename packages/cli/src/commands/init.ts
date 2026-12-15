import { createRegistryClient } from '@repo/registry-core';
import {
  babelHasWorklets,
  cssEntryPath,
  CSS_DECLARATION_FILE,
  importsCss,
  planComponentsJson,
  planCssDeclaration,
  planCssImport,
  planGitignore,
  planMetro,
} from '@repo/project-core/config-files';
import { registryUrl } from '@repo/project-core/env';
import { CliError } from '@repo/project-core/errors';
import { installCommands } from '@repo/project-core/install';
import { planDependencies, planItemFiles, resolveItems } from '@repo/project-core/items';
import type { FileChange } from '@repo/project-core/items';
import {
  ENTRY_FILES,
  describeProject,
  destinationFor,
  detectProject,
  projectSummary,
} from '@repo/project-core/project';
import { describeTheme } from '@repo/project-core/theme';
import {
  planThemeFile,
  readThemeFile,
  requirePreset,
  shortPreset,
  themePath,
} from '@repo/project-core/theme-file';
import { readFiles, readProject } from '../io/fs.ts';
import { applyChanges, configChange, dependencyLines } from './context.ts';
import type { Context } from './context.ts';
import { planUniwindTypes, writeUniwindTypes } from './uniwind-types.ts';

/** `swipeui init`: Uniwind, the theme, components.json and the `cn` helper. */
export async function init(context: Context) {
  const { output, flags, env } = context;
  const snapshot = await readProject(context.cwd);
  const { files } = snapshot;
  const project = detectProject(snapshot);
  if (project.styling === 'nativewind') {
    throw new CliError(
      'unsupported-styling',
      'This project uses NativeWind. SwipeUI components are styled with Uniwind.',
      'Move to Uniwind (https://docs.uniwind.dev), then run npx @swipeui/cli init again.',
    );
  }
  output.intro('swipeui init');
  output.step(describeProject(project));

  const baseUrl = registryUrl(env, files.get('components.json'));
  const client = createRegistryClient({
    baseUrl,
    ...(context.fetch ? { fetch: context.fetch } : {}),
  });
  const items = await output.task(
    'Fetching cn',
    async () => resolveItems(['cn'], await client.getCatalogue(), (name) => client.getItem(name)),
    () => 'Fetched cn',
  );

  const globalCss = project.globalCss ?? 'global.css';
  const css = files.get(globalCss) ?? '';
  const themeFile = themePath(globalCss);
  const currentTheme = files.get(themeFile);
  const previousName = currentTheme ? readThemeFile(currentTheme).base : 'ink';
  const chosen = shortPreset(flags.theme ?? previousName);
  const preset = requirePreset(await client.getItem(`theme-${chosen}`));
  const previous =
    previousName !== chosen
      ? requirePreset(await client.getItem(`theme-${previousName}`))
      : undefined;
  const theme = planThemeFile(
    css,
    currentTheme,
    project.dependencies,
    preset,
    flags.overwrite,
    previous,
  );
  output.step(`Theme: ${chosen}; ${describeTheme(theme.source)}`);

  const notes: string[] = [];
  const changes: (FileChange | undefined)[] = [];
  changes.push(
    configChange(
      'components.json',
      planComponentsJson(files.get('components.json'), {
        baseUrl,
        aliasPrefix: project.importStyle === 'alias' && project.alias ? project.alias.prefix : '@/',
        globalCss,
      }),
      'SwipeUI registries',
    ),
  );

  const nextCss = theme.globalCss;
  changes.push(
    nextCss === css
      ? { path: globalCss, action: 'unchanged', detail: 'up to date' }
      : {
          path: globalCss,
          action: files.has(globalCss) ? 'update' : 'create',
          detail: 'imports the owned SwipeUI theme file',
          content: nextCss,
        },
  );

  changes.push(
    currentTheme === theme.themeCss
      ? { path: themeFile, action: 'unchanged', detail: 'up to date' }
      : {
          path: themeFile,
          action: currentTheme === undefined ? 'create' : 'update',
          content: theme.themeCss,
          detail: `${chosen} preset; edited values preserved`,
        },
  );

  const metroPath = project.metroConfig ?? 'metro.config.js';
  const metro = planMetro(project.metroConfig ? files.get(project.metroConfig) : undefined, {
    cssEntry: cssEntryPath(globalCss),
    kind: project.kind,
  });
  if (metro.action === 'manual') notes.push(metro.step);
  changes.push(
    configChange(
      metroPath,
      metro,
      metro.action === 'create'
        ? 'Expo defaults with withUniwindConfig'
        : 'wrapped with withUniwindConfig',
    ),
  );

  const entries = ENTRY_FILES.filter((file) => files.has(file));
  const entry = entries[0];
  if (!entries.some((file) => importsCss(files.get(file) ?? '', globalCss))) {
    if (entry) {
      changes.push(
        configChange(
          entry,
          planCssImport(entry, files.get(entry) ?? '', globalCss),
          `imports ${globalCss}`,
        ),
      );
    } else {
      notes.push(
        `Import ${cssEntryPath(globalCss)} at the top of your root component (the file that registers your app).`,
      );
    }
  }

  const destinations = items.flatMap((item) =>
    item.files.map((file) => destinationFor(project, file.target)),
  );
  changes.push(
    ...planItemFiles(items, project, await readFiles(context.cwd, destinations), {
      overwrite: flags.overwrite,
    }),
  );
  changes.push(configChange('.gitignore', planGitignore(files.get('.gitignore')), '.env*.local'));
  if (files.has('tsconfig.json')) {
    changes.push(
      configChange(
        CSS_DECLARATION_FILE,
        planCssDeclaration(snapshot.declarations ?? new Map()),
        `lets TypeScript accept the ${globalCss} import`,
      ),
    );
  }

  if (
    'react-native-reanimated' in project.dependencies &&
    !babelHasWorklets(
      project.babelConfig ? files.get(project.babelConfig) : undefined,
      project.kind,
    )
  ) {
    notes.push(
      "Reanimated 4 needs the worklets Babel plugin: add 'react-native-worklets/plugin' as the last entry in plugins in your Babel config.",
    );
  }

  const plan = planDependencies(items, project.dependencies, ['uniwind', 'tailwindcss']);
  const commands = installCommands(project, plan);
  const types = await planUniwindTypes(
    context.cwd,
    'content' in metro ? metro.content : files.get(metroPath),
    cssEntryPath(globalCss),
    plan.dependencies.includes('uniwind') && !flags.skipInstall,
  );
  // Uniwind's generator writes it after the installs, so it has no content here.
  if (types?.write)
    changes.push({
      path: types.file,
      action: 'create',
      detail: 'lets TypeScript know className before Metro first starts',
    });
  const planned = changes.filter((change): change is FileChange => change !== undefined);
  output.files(planned);
  output.lines(dependencyLines(commands));

  const pending =
    planned.some((change) => change.action === 'create' || change.action === 'update') ||
    commands.length > 0;
  if (pending && !flags.dryRun) await output.confirm('Apply these changes?', flags.yes);
  const { command, nextSteps } = await applyChanges(context, planned, commands);
  let written = planned.map(({ path, action }) => ({ path, action }));
  if (types && !flags.dryRun && !(types.write && (await writeUniwindTypes(context, types)))) {
    written = written.filter((file) => file.path !== types.file);
    nextSteps.push(
      `Write Uniwind's types, so TypeScript knows className before Metro first starts: ${types.command}`,
    );
  }
  if (metro.action === 'create' || plan.dependencies.includes('uniwind')) {
    nextSteps.push(
      `Restart Metro with a clear cache: ${project.kind === 'expo' ? 'npx expo start --clear' : 'npx react-native start --reset-cache'}`,
    );
  }
  nextSteps.push('Add a component: npx @swipeui/cli add button');
  output.done(
    {
      command: 'init',
      dryRun: flags.dryRun,
      project: projectSummary(project),
      files: written,
      dependencies: { installed: [...plan.dependencies, ...plan.devDependencies], command },
      notes,
      nextSteps,
      theme: { source: theme.source, preset: chosen, added: theme.added },
    },
    flags.dryRun
      ? 'Dry run: nothing was written or installed.'
      : pending
        ? 'Done.'
        : 'Already set up. Nothing to change.',
  );
  return 0;
}
