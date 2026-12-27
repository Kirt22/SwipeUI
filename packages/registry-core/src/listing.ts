/**
 * Items that stay installable and documented but are left out of browsing surfaces: the website
 * sidebar, overview, search, sitemap and AI indexes, the showcase gallery, the CLI list and MCP
 * search. Their item pages still render (with `noindex`), and `add <name>` still works.
 * Source, dependencies and direct routes remain.
 */
export const UNLISTED_ITEMS: ReadonlySet<string> = new Set([
  'card',
  'image-compare',
  'presence-stack', // an install alias of Avatar group
  'toast-stack',
  'spotlight-tour', // documented as a guide
  'reactions',
  'swipe-actions',
  'pressable',
  'glass-surface',
  'card-media',
  'article-card',
  'event-card',
  'feature-tile',
  'media-card',
  'notification-card',
  'now-playing-card',
  'payment-card',
  'product-card',
  'profile-card',
  'prompt-card',
  'review-card',
  'streak-card',
  'task-card',
  'ticket-card',
  // Native tabs are the base for navigation; these custom bars stay installable but unlisted.
  'tab-bar-liquid-lens',
  'tab-bar-glass',
  'tab-bar-dock',
  'tab-bar-floating-pill',
  'tab-bar-sliding-indicator',
  'tab-bar-center-action',
  'tab-bar-minimize-on-scroll',
  // The standalone Glass components stay installable but unlisted. glass-surface (above) stays as
  // the shared primitive under tab bars and headers; the Glass material lives in the themes.
  'glass-button',
  'glass-card',
  'glass-cta',
  'glass-icon-button',
  'glass-menu',
  'glass-search-bar',
  'glass-segmented',
  'glass-toolbar',
  // Kit libraries reach buyers through their screens'
  // registryDependencies, never by browsing.
  'screen-core',
  'chat-core',
  'assistant-core',
  'music-core',
  'social-core',
  'settings-core',
  'habit-core',
  'stocks-core',
  'shop-core',
  'water-core',
]);

/**
 * Theme presets that stay installable for older projects but are left out of `theme list` and
 * every listing. Ink replaced Default as the default preset.
 */
export const RETIRED_PRESETS: ReadonlySet<string> = new Set(['theme-default']);

/** True when an item should appear in listings, search and indexes. */
export function isListed(item: string | { readonly name: string }): boolean {
  const name = typeof item === 'string' ? item : item.name;
  return !UNLISTED_ITEMS.has(name) && !RETIRED_PRESETS.has(name);
}
