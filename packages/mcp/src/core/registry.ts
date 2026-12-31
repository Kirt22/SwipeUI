import {
  DEFAULT_REGISTRY_URL,
  RegistryError,
  createRegistryClient,
  isListedInRegistry,
  resolveRegistryUrl,
} from '@repo/registry-core';
import type { BuiltItem, RegistryClient, RichCatalogueItem } from '@repo/registry-core';

/** How long the catalogue, items and pages stay cached: the specification's ten minutes. */
export const CACHE_MS = 10 * 60 * 1000;
/** A registry request that takes longer than this fails, so a tool never hangs. */
export const TIMEOUT_MS = 8000;
/** Item pages are long but bounded; anything bigger isn't a page. */
const MAX_PAGE_BYTES = 256 * 1024;

export type RegistryAccessOptions = {
  /** Reads `SWIPEUI_REGISTRY_URL`. */
  env?: Readonly<Record<string, string | undefined>>;
  /** Injected in tests. */
  fetch?: typeof fetch;
  /** Injected in tests. */
  now?: () => number;
  timeoutMs?: number;
};

/**
 * Read-only access to the SwipeUI registry, cached for ten minutes. It never
 * sends a licence key: the MCP server serves no Pro source (decision 2026-11-30),
 * so it never calls the Pro endpoint.
 */
export type RegistryAccess = {
  /** The registry base URL, or `undefined` when `SWIPEUI_REGISTRY_URL` is invalid. */
  readonly baseUrl: string | undefined;
  /** Every item in `/r/catalog.json`, listed or not. */
  items(): Promise<readonly RichCatalogueItem[]>;
  /** The items people can browse: what search and lists show. */
  listed(): Promise<readonly RichCatalogueItem[]>;
  /** One catalogue entry by exact name, listed or not. */
  find(name: string): Promise<RichCatalogueItem | undefined>;
  /** A free item's built JSON, with its files. */
  freeItem(name: string): Promise<BuiltItem>;
  /** The item's markdown page, or `undefined` when it can't be fetched. */
  page(item: RichCatalogueItem): Promise<string | undefined>;
};

type Entry<T> = { value: T; expires: number };

function withTimeout(base: typeof fetch, ms: number): typeof fetch {
  return (input, init) => {
    const timeout = AbortSignal.timeout(ms);
    const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    return base(input, { ...init, signal });
  };
}

export function createRegistryAccess(options: RegistryAccessOptions = {}): RegistryAccess {
  const now = options.now ?? Date.now;
  const doFetch = withTimeout(options.fetch ?? fetch, options.timeoutMs ?? TIMEOUT_MS);
  let baseUrl: string | undefined;
  let invalid: RegistryError | undefined;
  try {
    baseUrl = resolveRegistryUrl(options.env ?? {});
  } catch (error) {
    invalid =
      error instanceof RegistryError ? error : new RegistryError('invalid-url', String(error));
  }
  const client: RegistryClient | undefined = baseUrl
    ? createRegistryClient({ baseUrl, fetch: doFetch })
    : undefined;

  let catalogue: Entry<readonly RichCatalogueItem[]> | undefined;
  const items = new Map<string, Entry<BuiltItem>>();
  const pages = new Map<string, Entry<string | undefined>>();
  const fresh = <T>(entry: Entry<T> | undefined): entry is Entry<T> =>
    entry !== undefined && entry.expires > now();
  const ready = () => {
    if (!client) throw invalid ?? new RegistryError('invalid-url', 'No registry URL.');
    return client;
  };

  async function all() {
    if (fresh(catalogue)) return catalogue.value;
    const value = (await ready().getRichCatalogue()).items;
    catalogue = { value, expires: now() + CACHE_MS };
    return value;
  }

  /** Pages come from the registry's own site, or the public SwipeUI site for a local registry. */
  function allowedPage(url: string) {
    try {
      const origin = new URL(url).origin;
      return (
        (baseUrl !== undefined && origin === new URL(baseUrl).origin) ||
        origin === new URL(DEFAULT_REGISTRY_URL).origin
      );
    } catch {
      return false;
    }
  }

  return {
    baseUrl,
    items: all,
    async listed() {
      return (await all()).filter((item) => isListedInRegistry(item));
    },
    async find(name) {
      return (await all()).find((item) => item.name === name);
    },
    async freeItem(name) {
      const cached = items.get(name);
      if (fresh(cached)) return cached.value;
      const value = await ready().getItem(name);
      items.set(name, { value, expires: now() + CACHE_MS });
      return value;
    },
    async page(item) {
      const url = item.markdown;
      const cached = pages.get(url);
      if (fresh(cached)) return cached.value;
      let value: string | undefined;
      if (allowedPage(url)) {
        try {
          const response = await doFetch(url, { headers: { accept: 'text/markdown' } });
          const body = response.ok ? await response.text() : undefined;
          value = body && body.length <= MAX_PAGE_BYTES ? body : undefined;
        } catch {
          value = undefined;
        }
      }
      // A missing page is retried after a minute, so a network blip doesn't stick for ten.
      pages.set(url, { value, expires: now() + (value === undefined ? 60_000 : CACHE_MS) });
      return value;
    },
  };
}
