import type { RichCatalogueItem } from '@repo/registry-core';
import { byTierThenName, matchesFilter } from './catalogue.ts';
import type { ItemFilter } from './catalogue.ts';

/** Words that say nothing about the job. */
const STOP_WORDS = new Set(
  'a an and any app are as at be by can do for from i in into is it its me my of on or our over screen show some that the their them this to use user users want we with you your'.split(
    ' ',
  ),
);

/**
 * One form for a word and its plural: "toggles" finds "toggle", and "stories" finds "story". An "ie"
 * ending is read as "y" on both sides, so "movie" and "movies" still meet.
 */
function singular(word: string) {
  const one =
    word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
  return one.length > 4 && one.endsWith('ie') ? `${one.slice(0, -2)}y` : one;
}

/** Lowercase words in one form, without the ones that say nothing about the job. */
export function terms(text: string) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word))
    .map(singular);
}

/** How strongly each field speaks for an item: its name most, its long notes least. */
const WEIGHTS = { name: 12, title: 10, keywords: 8, category: 5, whenToUse: 4, description: 3 };

function fields(item: RichCatalogueItem) {
  return {
    name: terms(item.name.replace(/-/g, ' ')),
    title: terms(item.title),
    keywords: terms([...item.meta.keywords, ...(item.meta.tags ?? [])].join(' ')),
    category: terms(item.meta.category),
    whenToUse: terms(item.meta.whenToUse.join(' ')),
    description: terms(item.description),
  };
}

/**
 * True when `word` matches `candidate` exactly, or one starts the other with
 * five letters or more ("toggl" for "toggle", "notification" for "notifications").
 * Shorter prefixes are noise: "plan" would find "planner".
 */
function matches(word: string, candidate: string) {
  return (
    word === candidate ||
    (word.length >= 5 && candidate.startsWith(word)) ||
    (candidate.length >= 5 && word.startsWith(candidate))
  );
}

export function score(item: RichCatalogueItem, query: string) {
  const words = terms(query);
  if (words.length === 0) return 0;
  const exact = query.trim().toLowerCase().replace(/\s+/g, '-');
  let total = exact === item.name ? 100 : 0;
  const itemFields = fields(item);
  for (const word of words) {
    let best = 0;
    for (const [field, weight] of Object.entries(WEIGHTS) as [keyof typeof WEIGHTS, number][]) {
      if (itemFields[field].some((candidate) => matches(word, candidate)))
        best = Math.max(best, weight);
    }
    total += best;
  }
  return total;
}

/**
 * Deterministic search over the catalogue: every query word scores the best
 * field it matches, and ties go to free items, then by name.
 */
export function searchItems(
  items: readonly RichCatalogueItem[],
  query: string,
  filter: ItemFilter = {},
  limit = 8,
) {
  return items
    .filter((item) => matchesFilter(item, filter))
    .map((item) => ({ item, score: score(item, query) }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || byTierThenName(a.item, b.item))
    .slice(0, limit);
}
