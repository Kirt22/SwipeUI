import { isListedInRegistry } from '@repo/registry-core';
import type { Catalogue, CatalogueItem } from '@repo/registry-core';

export type ListFilter = { family?: string | undefined; tier?: 'free' | 'pro' | undefined };

/** Listed items matching the filter; unlisted items stay installable with `add <name>`. */
export function filterCatalogue(catalogue: Catalogue, filter: ListFilter) {
  return catalogue.items.filter(
    (item) =>
      isListedInRegistry(item) &&
      (!filter.family || item.family === filter.family) &&
      (!filter.tier || item.tier === filter.tier),
  );
}

const GROUPS: Record<string, string> = {
  lib: 'Foundations',
  hooks: 'Foundations',
  ui: 'Components',
};

function title(family: string) {
  return (
    GROUPS[family] ??
    family
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  );
}

/** Items grouped for `list`: foundations, components, then each block family. */
export function groupItems(items: readonly CatalogueItem[]) {
  const groups = new Map<string, CatalogueItem[]>();
  const order = (family: string) =>
    family === 'lib' || family === 'hooks' ? 0 : family === 'ui' ? 1 : 2;
  const sorted = [...items].sort(
    (a, b) =>
      order(a.family) - order(b.family) ||
      a.family.localeCompare(b.family) ||
      a.name.localeCompare(b.name),
  );
  for (const item of sorted) {
    const key = title(item.family);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups].map(([name, entries]) => ({ name, items: entries }));
}
