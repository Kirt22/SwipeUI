import { createRegistryClient } from '@repo/registry-core';
import { filterCatalogue, groupItems } from '@repo/project-core/catalogue';
import { registryUrl } from '@repo/project-core/env';
import { readFiles } from '../io/fs.ts';
import type { Context } from './context.ts';

/** `swipeui list`: every item in the catalogue, optionally by family or tier. */
export async function list(context: Context) {
  const { output, flags, env } = context;
  const config = await readFiles(context.cwd, ['components.json']);
  const client = createRegistryClient({
    baseUrl: registryUrl(env, config.get('components.json')),
    ...(context.fetch ? { fetch: context.fetch } : {}),
  });
  output.intro('swipeui list');
  const catalogue = await output.task(
    'Fetching the catalogue',
    () => client.getCatalogue(),
    () => 'Fetched the catalogue',
  );
  const items = filterCatalogue(catalogue, { family: flags.family, tier: flags.tier });
  output.lines(
    groupItems(items).map(
      (group) =>
        `${group.name.padEnd(14)}${group.items.map((item) => `${item.name} ${item.version}${item.tier === 'pro' ? ' (Pro)' : ''}`).join(' · ')}`,
    ),
  );
  // A family nobody has is most likely a typo, so name the real ones.
  const families =
    flags.family && items.length === 0
      ? [...new Set(filterCatalogue(catalogue, {}).map((item) => item.family))].sort()
      : [];
  const free = items.filter((item) => item.tier === 'free').length;
  output.done(
    {
      command: 'list',
      dryRun: false,
      project: null,
      files: [],
      dependencies: { installed: [], command: null },
      notes: [],
      nextSteps: families.length > 0 ? [`Families: ${families.join(', ')}`] : [],
      items: items.map(({ name, title, family, tier, version, docs }) => ({
        name,
        title,
        family,
        tier,
        version,
        docs,
      })),
    },
    items.length === 0 ? 'No items match.' : `${free} free, ${items.length - free} Pro`,
  );
  return 0;
}
