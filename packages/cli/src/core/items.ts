import path from 'node:path';
import {
  FREE_NAMESPACE,
  ITEM_IMPORT_PREFIX,
  PRO_NAMESPACE,
  dependencyName,
  itemNameSchema,
  parseRegistryDependency,
  parseStamp,
  rewriteSpecifiers,
} from '@repo/registry-core';
import type { BuiltItem, Catalogue } from '@repo/registry-core';
import { CliError } from './errors.ts';
import { destinationFor } from './project.ts';
import type { Project } from './project.ts';

/** `button`, `@swipeui/button` or `@swipeui-pro/tab-bar-glass` → the item name. */
export function parseItemArgument(argument: string) {
  const slash = argument.indexOf('/');
  const namespace = slash === -1 ? undefined : argument.slice(0, slash);
  const name = slash === -1 ? argument : argument.slice(slash + 1);
  if (
    (namespace !== undefined && namespace !== FREE_NAMESPACE && namespace !== PRO_NAMESPACE) ||
    !itemNameSchema.safeParse(name).success
  ) {
    throw new CliError(
      'invalid-name',
      `"${argument}" isn't an item name. Names are kebab-case, like "button".`,
      'Run `npx @swipeui/cli list` to see every item.',
    );
  }
  return name;
}

/** Up to three catalogue names that look like `name`, for "did you mean". */
export function suggestions(name: string, catalogue: Catalogue) {
  return catalogue.items
    .map((item) => item.name)
    .filter(
      (candidate) =>
        candidate.includes(name) ||
        name.includes(candidate) ||
        candidate.startsWith(name.slice(0, 3)),
    )
    .slice(0, 3);
}

export type ItemFetcher = (name: string, pro: boolean) => Promise<BuiltItem>;

/**
 * The requested items plus every registry dependency, each fetched once.
 * Requested items come first, in the order given.
 */
export async function resolveItems(
  names: readonly string[],
  catalogue: Catalogue,
  fetchItem: ItemFetcher,
) {
  const byName = new Map(catalogue.items.map((item) => [item.name, item]));
  const queue: { name: string; pro: boolean }[] = names.map((name) => {
    const entry = byName.get(name);
    if (!entry) {
      const close = suggestions(name, catalogue);
      throw new CliError(
        'not-found',
        `"${name}" isn't in the registry.`,
        close.length > 0
          ? `Did you mean ${close.join(', ')}? Run \`npx @swipeui/cli list\` to see every item.`
          : 'Run `npx @swipeui/cli list` to see every item.',
      );
    }
    return { name, pro: entry.tier === 'pro' };
  });
  const items = new Map<string, BuiltItem>();
  while (queue.length > 0) {
    const next = queue.shift();
    if (!next || items.has(next.name)) continue;
    const item = await fetchItem(next.name, next.pro);
    items.set(item.name, item);
    for (const dependency of item.registryDependencies ?? []) {
      queue.push(parseRegistryDependency(dependency));
    }
  }
  return [...items.values()];
}

/**
 * Rewrites a built file's `@/components/swipeui/...` imports for this project:
 * to its own alias, or to paths relative to the file when Metro can't resolve aliases.
 */
export function rewriteItemImports(
  content: string,
  target: string,
  project: Pick<Project, 'importStyle' | 'alias'>,
) {
  return rewriteSpecifiers(content, (specifier) => {
    if (!specifier.startsWith(ITEM_IMPORT_PREFIX)) return specifier;
    const imported = `components/swipeui/${specifier.slice(ITEM_IMPORT_PREFIX.length)}`;
    if (project.importStyle === 'alias' && project.alias)
      return `${project.alias.prefix}${imported}`;
    const relative = path.posix.relative(path.posix.dirname(target), imported);
    return relative.startsWith('.') ? relative : `./${relative}`;
  });
}

export type FileAction = 'create' | 'update' | 'skip' | 'unchanged';

export type FileChange = {
  /** POSIX path relative to the project root. */
  path: string;
  action: FileAction;
  /** Shown next to the path: `button@1.0.0`, `up to date`, or why it was skipped. */
  detail?: string;
  /** What to write, for `create` and `update`. */
  content?: string;
};

/** Every file the items install, with what `add` would do to each. */
export function planItemFiles(
  items: readonly BuiltItem[],
  project: Pick<Project, 'importStyle' | 'alias' | 'baseDir'>,
  existing: ReadonlyMap<string, string>,
  { overwrite }: { overwrite: boolean },
): FileChange[] {
  return items.flatMap((item) =>
    item.files.map((file): FileChange => {
      const destination = destinationFor(project, file.target);
      const content = rewriteItemImports(file.content, file.target, project);
      const stamp = parseStamp(content);
      const label = stamp ? `${stamp.name}@${stamp.version}` : item.name;
      const current = existing.get(destination);
      if (current === undefined)
        return { path: destination, action: 'create', detail: label, content };
      if (current === content)
        return { path: destination, action: 'unchanged', detail: 'up to date' };
      if (overwrite) return { path: destination, action: 'update', detail: label, content };
      const local = parseStamp(current);
      return {
        path: destination,
        action: 'skip',
        detail: local
          ? `differs from ${label} (local ${local.name}@${local.version}); --overwrite replaces it`
          : `exists; --overwrite replaces it with ${label}`,
      };
    }),
  );
}

export type DependencyPlan = { dependencies: string[]; devDependencies: string[] };

/** npm packages the items need that the project doesn't list yet. */
export function planDependencies(
  items: readonly Pick<BuiltItem, 'dependencies' | 'devDependencies'>[],
  installed: Readonly<Record<string, string>>,
  extra: readonly string[] = [],
): DependencyPlan {
  const seen = new Set<string>();
  const pick = (specs: readonly string[]) =>
    specs.filter((spec) => {
      const name = dependencyName(spec);
      if (name in installed || seen.has(name)) return false;
      seen.add(name);
      return true;
    });
  return {
    dependencies: pick([...extra, ...items.flatMap((item) => item.dependencies ?? [])]),
    devDependencies: pick(items.flatMap((item) => item.devDependencies ?? [])),
  };
}

/** Packages that ship native code, by naming convention (Expo modules and React Native libraries). */
export function looksNative(name: string) {
  return /^(?:expo-|react-native-|@react-native-|@expo\/)/.test(name);
}

/**
 * Post-install notes: items that can't run in Expo Go (`meta.needsDevBuild`),
 * and newly installed native packages, which need a rebuilt app.
 */
export function itemNotes(
  items: readonly BuiltItem[],
  plan: DependencyPlan,
  kind: Project['kind'],
) {
  const notes: string[] = [];
  const devBuild = items.filter((item) => item.meta.needsDevBuild).map((item) => item.name);
  if (devBuild.length > 0 && kind === 'expo') {
    notes.push(
      `${devBuild.join(', ')} ${devBuild.length === 1 ? 'needs' : 'need'} a development build; ${devBuild.length === 1 ? 'it doesn’t' : 'they don’t'} run in Expo Go.`,
    );
  }
  const native = plan.dependencies.map(dependencyName).filter(looksNative);
  if (native.length > 0) {
    notes.push(
      `New native ${native.length === 1 ? 'package' : 'packages'} (${native.join(', ')}): ${
        kind === 'expo'
          ? 'if you use a development build, rebuild it (npx expo run:ios, npx expo run:android).'
          : 'run pod install in ios/, then rebuild the app.'
      }`,
    );
  }
  return notes;
}
