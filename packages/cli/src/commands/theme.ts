import { createRegistryClient, isListed } from '@repo/registry-core';
import { registryUrl } from '@repo/project-core/env';
import { CliError } from '@repo/project-core/errors';
import type { FileChange } from '@repo/project-core/items';
import { detectProject, projectSummary } from '@repo/project-core/project';
import {
  extraThemeNames,
  readThemeFile,
  removePreset,
  requirePreset,
  serializeTheme,
  shortPreset,
  themePath,
  writePreset,
} from '@repo/project-core/theme-file';
import { planExtraThemes } from '@repo/project-core/theme-metro';
import { readProject } from '../io/fs.ts';
import { applyChanges, configChange } from './context.ts';
import type { Context } from './context.ts';

/** Theme commands plan all fetches and edits before writing anything. */
export async function theme(args: readonly string[], context: Context) {
  const [action, ...names] = args;
  if (
    !['list', 'add', 'set', 'remove'].includes(action ?? '') ||
    (action === 'list'
      ? names.length !== 0
      : action === 'add'
        ? names.length === 0
        : names.length !== 1)
  )
    throw new CliError(
      'usage',
      'Use theme list, theme add <preset…>, theme set <preset>, or theme remove <preset>.',
    );
  const snapshot = await readProject(context.cwd);
  const project = action === 'list' ? undefined : detectProject(snapshot);
  const client = createRegistryClient({
    baseUrl: registryUrl(context.env, snapshot.files.get('components.json')),
    ...(context.fetch ? { fetch: context.fetch } : {}),
  });
  const output = context.output;
  output.intro(`swipeui theme ${action}`);
  if (action === 'list') {
    const catalogue = await client.getCatalogue();
    const presets = catalogue.items.filter(
      (item) => (item.type === 'registry:theme' || item.family === 'theme') && isListed(item),
    );
    output.lines(
      presets.map(
        (item) =>
          `${item.name.replace(/^theme-/, '')}  ${item.preset?.look ?? item.description}  ${item.preset?.motion ?? ''}`,
      ),
    );
    output.done(
      {
        command: 'theme list',
        dryRun: context.flags.dryRun,
        project: project ? projectSummary(project) : null,
        files: [],
        dependencies: { installed: [], command: null },
        notes: [],
        nextSteps: [],
        items: presets,
      },
      'Presets listed.',
    );
    return 0;
  }
  if (!project) throw new CliError('no-project', 'A React Native project is required.');
  const file = themePath(project.globalCss ?? 'global.css');
  const source = snapshot.files.get(file);
  if (source === undefined)
    throw new CliError(
      'not-initialised',
      'The SwipeUI theme file is missing.',
      'Run npx @swipeui/cli init.',
    );
  const doc = readThemeFile(source);
  const oldExtras = extraThemeNames(doc);
  const requested = names.map(shortPreset);
  if (action === 'remove') removePreset(doc, requested[0] ?? '');
  else {
    const fetched = await Promise.all(
      requested.map(async (name) => requirePreset(await client.getItem(`theme-${name}`))),
    );
    const previous =
      action === 'set' ? requirePreset(await client.getItem(`theme-${doc.base}`)) : undefined;
    for (const preset of fetched) {
      if (action === 'add' && shortPreset(preset.name) === doc.base) continue;
      writePreset(doc, preset, {
        extra: action === 'add',
        overwrite: context.flags.overwrite,
        ...(previous ? { previous } : {}),
      });
    }
  }
  const next = serializeTheme(doc);
  const changes: FileChange[] = [
    source === next
      ? { path: file, action: 'unchanged' }
      : { path: file, action: 'update', content: next, detail: `${action} preset` },
  ];
  const extras = extraThemeNames(doc);
  const metroPath = project.metroConfig ?? 'metro.config.js';
  const metroSource = snapshot.files.get(metroPath);
  const edit =
    metroSource === undefined
      ? {
          action: 'manual' as const,
          step: `Register ${extras.join(', ')} in withUniwindConfig extraThemes, then restart Metro with --clear.`,
        }
      : planExtraThemes(
          metroSource,
          extras,
          oldExtras.filter((name) => !extras.includes(name)),
        );
  const metro = configChange(metroPath, edit, 'registered extra themes');
  if (metro) changes.push(metro);
  output.files(changes);
  if (!context.flags.dryRun && changes.some((change) => change.action !== 'unchanged'))
    await output.confirm('Apply these theme changes?', context.flags.yes);
  await applyChanges(context, changes, []);
  const notes = edit.action === 'manual' ? [edit.step] : [];
  output.done(
    {
      command: `theme ${action}`,
      dryRun: context.flags.dryRun,
      project: project ? projectSummary(project) : null,
      files: changes.map(({ path, action }) => ({ path, action })),
      dependencies: { installed: [], command: null },
      notes,
      nextSteps: ['Restart Metro with --clear after changing registered themes.'],
      basePreset: doc.base,
      extraThemes: extras,
    },
    context.flags.dryRun ? 'Dry run: nothing was written.' : 'Theme updated.',
  );
  return 0;
}
