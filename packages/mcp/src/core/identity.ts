import type { Implementation, ServerOptions } from '@modelcontextprotocol/server';

/** The name both servers give clients: the npm server over stdio and the hosted one over HTTP. */
export const SERVER_NAME = 'swipeui';
/** Kept equal to package.json's version by a test. */
export const SERVER_VERSION = '0.1.4';

/**
 * How both servers introduce themselves, for clients that show more than a name. The title,
 * description, website and icon are the ones server.json lists, which a test checks.
 */
export const SERVER_INFO: Implementation = {
  name: SERVER_NAME,
  title: 'SwipeUI',
  version: SERVER_VERSION,
  description: 'SwipeUI components, themes and guidance for React Native and Expo apps, read-only.',
  websiteUrl: 'https://swipeui.app/docs/ai',
  icons: [{ src: 'https://swipeui.app/apple-icon.png', mimeType: 'image/png', sizes: ['180x180'] }],
};

/** The same answer for everyone, and fixed for a release: a client may keep it for an hour. */
const FIXED_FOR_A_RELEASE = { ttlMs: 60 * 60 * 1000, cacheScope: 'public' } as const;

/** Tells clients on protocol revision 2026-07-28 what they needn't ask for again. */
export const CACHE_HINTS: ServerOptions['cacheHints'] = {
  'server/discover': FIXED_FOR_A_RELEASE,
  'tools/list': FIXED_FOR_A_RELEASE,
  'prompts/list': FIXED_FOR_A_RELEASE,
};

/**
 * A list that never changes while the server runs. The SDK's default promises to announce
 * changes, and a client then holds a stream open to hear about them.
 */
export const FIXED_LIST = { listChanged: false } as const;
