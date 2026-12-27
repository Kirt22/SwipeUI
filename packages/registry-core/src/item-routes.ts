import { isListed } from './listing.ts';

/** Metadata sufficient to choose a canonical documentation route; never contains implementation source. */
export type RoutableItem = {
  name: string;
  family: string;
  type?: string;
  variants?: readonly string[];
};

/**
 * Families whose `registry:block` items are screen blocks, with pages under `/blocks`. Each app kit
 * is its own family and install folder; `screen` and `flow` are the generic
 * ones. A routing rule, not a schema field: add a kit's family here before its first screen ships.
 */
export const BLOCK_FAMILIES = [
  'screen',
  'flow',
  'settings',
  'chat',
  'assistant',
  'social',
  'music',
  'video',
  'food',
  'shop',
  'fitness',
  'habit',
  'water',
  'stocks',
  'energy',
] as const;
export type BlockFamily = (typeof BLOCK_FAMILIES)[number];

/** True for a family listed in `BLOCK_FAMILIES`. */
export function isBlockFamily(family: string): family is BlockFamily {
  return (BLOCK_FAMILIES as readonly string[]).includes(family);
}

/** Component pages include controls and navigation/sheet surfaces; helpers retain documentation guides. */
export function isComponentItem(item: RoutableItem): boolean {
  return (
    item.family === 'ui' ||
    ((['tab-bar', 'sheet', 'glass', 'header'].includes(item.family) ||
      ['registry:ui', 'registry:block'].includes(item.type ?? '')) &&
      !isBlockFamily(item.family) &&
      Boolean(item.variants?.length))
  );
}
/** Screen blocks (every block family) are distinct from reusable component surfaces. */
export function isScreenBlock(item: RoutableItem): boolean {
  return item.type === 'registry:block' && isBlockFamily(item.family);
}
/** Helpers documented in a section of a guide rather than on the Hooks & utilities page. */
const GUIDE_SECTIONS: Readonly<Record<string, string>> = {
  'glass-theme': '/docs/guides/liquid-glass#glass-across-a-screen',
  'glass-theme-cards': '/docs/guides/liquid-glass#glass-for-cards',
  season: '/docs/theming#seasons',
};

/**
 * Canonical website path shared by registry builds, navigation, markdown and AI indexes. Listed
 * hooks, libraries and shared parts are sections of `/docs/hooks`; unlisted helpers (the kit
 * cores) keep their own pages.
 */
export function itemDocumentationPath(item: RoutableItem): string {
  if (item.family === 'theme' || item.type === 'registry:theme')
    return `/themes#${item.name.replace(/^theme-/, '')}`;
  if (item.name === 'theme') return '/docs/theming#presets';
  if (item.name === 'motion') return '/docs/motion';
  if (['tab-bar-core', 'tab-bar-icon'].includes(item.name)) return '/docs/components/tab-bars';
  const guide = GUIDE_SECTIONS[item.name];
  if (guide) return guide;
  if (isComponentItem(item)) return `/components/${item.name}`;
  if (isScreenBlock(item)) return `/blocks/${item.name}`;
  if (!isListed(item)) return `/docs/components/${item.name}`;
  return `/docs/hooks#${item.name}`;
}

/** The markdown version of an item's documentation: its page with `.md`, without the anchor. */
export function itemMarkdownPath(item: RoutableItem): string {
  if (item.family === 'theme' || item.type === 'registry:theme') return '/docs/theming.md';
  return `${itemDocumentationPath(item).split('#')[0] ?? ''}.md`;
}
