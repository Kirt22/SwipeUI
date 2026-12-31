import { isListedInRegistry, isScreenBlock } from '@repo/registry-core';
import type { RichCatalogueItem } from '@repo/registry-core';

/**
 * What an item is, in the words agents filter by: a component to compose with,
 * a whole-screen block from a kit, a theme preset, or a helper (a hook or lib).
 */
export type ItemKind = 'component' | 'block' | 'theme' | 'helper';
export const ITEM_KINDS = ['component', 'block', 'theme', 'helper'] as const;

export function itemKind(item: RichCatalogueItem): ItemKind {
  if (item.type === 'registry:theme') return 'theme';
  if (isScreenBlock({ name: item.name, family: item.family, type: item.type })) return 'block';
  if (item.type === 'registry:lib' || item.type === 'registry:hook') return 'helper';
  return 'component';
}

/** The job an item does, in one line: its first "when to use" note, or its description. */
export function jobOf(item: RichCatalogueItem) {
  return item.meta.whenToUse[0] ?? item.description;
}

/** One line per item: name, title, tier, kind and job. */
export function itemLine(item: RichCatalogueItem) {
  const unlisted = isListedInRegistry(item) ? '' : ' · unlisted';
  return `${item.name} · ${item.title} · ${item.tier} · ${itemKind(item)}${unlisted} — ${jobOf(item)}`;
}

export type ItemFilter = {
  category?: string | undefined;
  family?: string | undefined;
  tier?: 'free' | 'pro' | undefined;
  kind?: ItemKind | undefined;
};

export function matchesFilter(item: RichCatalogueItem, filter: ItemFilter) {
  return (
    (!filter.category || item.meta.category.toLowerCase() === filter.category.toLowerCase()) &&
    (!filter.family || item.family === filter.family) &&
    (!filter.tier || item.tier === filter.tier) &&
    (!filter.kind || itemKind(item) === filter.kind)
  );
}

/** Free before Pro, then by name: an agent shouldn't reach for Pro when free does the job. */
export function byTierThenName(a: RichCatalogueItem, b: RichCatalogueItem) {
  if (a.tier !== b.tier) return a.tier === 'free' ? -1 : 1;
  return a.name.localeCompare(b.name);
}

/** The categories present in the catalogue, sorted, for "unknown category" messages. */
export function categoriesOf(items: readonly RichCatalogueItem[]) {
  return [...new Set(items.map((item) => item.meta.category))].sort();
}
