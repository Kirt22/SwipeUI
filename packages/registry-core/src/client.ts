import { z } from 'zod';
import { DEFAULT_REGISTRY_URL } from './config.ts';
import { catalogueSchema, richCatalogueSchema } from './schemas/catalogue.ts';
import type { Catalogue, RichCatalogue } from './schemas/catalogue.ts';
import { builtItemSchema, itemNameSchema } from './schemas/item.ts';
import type { BuiltItem } from './schemas/item.ts';

export type RegistryErrorCode =
  | 'invalid-url'
  | 'invalid-name'
  | 'network'
  | 'not-found'
  | 'unauthorized'
  | 'forbidden'
  | 'rate-limited'
  | 'server'
  | 'invalid-response';

/** A registry failure with a message that is safe to show: it never contains the licence key. */
export class RegistryError extends Error {
  readonly code: RegistryErrorCode;
  readonly status: number | undefined;

  constructor(code: RegistryErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'RegistryError';
    this.code = code;
    this.status = status;
  }
}

/**
 * The registry base URL: `SWIPEUI_REGISTRY_URL` when set (a local or preview
 * registry), otherwise the default. Callers pass their own environment, so
 * this also runs where there is no `process`.
 */
export function resolveRegistryUrl(env: { SWIPEUI_REGISTRY_URL?: string | undefined } = {}) {
  const raw = env.SWIPEUI_REGISTRY_URL?.trim() || DEFAULT_REGISTRY_URL;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new RegistryError('invalid-url', `SWIPEUI_REGISTRY_URL is not a valid URL: "${raw}".`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new RegistryError(
      'invalid-url',
      'SWIPEUI_REGISTRY_URL must start with https:// or http://.',
    );
  }
  return url.href.replace(/\/+$/, '');
}

export type RegistryClientOptions = {
  /** Defaults to `resolveRegistryUrl()`'s default. */
  baseUrl?: string;
  /** Sent only to the Pro endpoint, as `Authorization: Bearer <key>`. */
  licenseKey?: string;
  /** Injected in tests. */
  fetch?: typeof fetch;
};

const serverMessageSchema = z.union([
  z.object({ message: z.string().min(1) }),
  z.object({ error: z.string().min(1) }),
]);

/** The server's own words for 401, 403 and 429, with the key scrubbed just in case. */
async function serverMessage(response: Response, licenseKey: string | undefined) {
  const text = (await response.text().catch(() => '')).trim();
  let message = text;
  try {
    const parsed = serverMessageSchema.safeParse(JSON.parse(text));
    if (parsed.success)
      message = 'message' in parsed.data ? parsed.data.message : parsed.data.error;
  } catch {
    // Plain text bodies are used as they are.
  }
  message = message.slice(0, 500);
  return licenseKey ? message.split(licenseKey).join('[licence key]') : message;
}

export function createRegistryClient(options: RegistryClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? resolveRegistryUrl()).replace(/\/+$/, '');
  const doFetch = options.fetch ?? fetch;

  async function getJson(path: string, label: string, headers: Record<string, string> = {}) {
    let response: Response;
    try {
      response = await doFetch(`${baseUrl}${path}`, {
        headers: { accept: 'application/json', ...headers },
      });
    } catch {
      throw new RegistryError(
        'network',
        `Couldn't reach the registry at ${baseUrl}. Check your connection, or set SWIPEUI_REGISTRY_URL.`,
      );
    }
    if (response.ok) {
      try {
        return (await response.json()) as unknown;
      } catch {
        throw new RegistryError(
          'invalid-response',
          `The registry sent invalid JSON for ${label}.`,
          response.status,
        );
      }
    }
    const status = response.status;
    if (status === 404)
      throw new RegistryError('not-found', `${label} isn't in the registry.`, status);
    const fallback: Partial<Record<number, [RegistryErrorCode, string]>> = {
      401: [
        'unauthorized',
        `Licence key missing or invalid. Check SWIPEUI_LICENSE_KEY, or get Pro at ${baseUrl}/pricing.`,
      ],
      403: ['forbidden', `Your licence doesn't include ${label}.`],
      429: ['rate-limited', 'Too many requests. Try again later.'],
    };
    const known = fallback[status];
    if (known) {
      const message = (await serverMessage(response, options.licenseKey)) || known[1];
      throw new RegistryError(known[0], message, status);
    }
    throw new RegistryError(
      'server',
      `The registry returned ${status} for ${label}. Try again shortly.`,
      status,
    );
  }

  function parseItem(name: string, json: unknown): BuiltItem {
    const parsed = builtItemSchema.safeParse(json);
    if (!parsed.success || parsed.data.name !== name) {
      throw new RegistryError(
        'invalid-response',
        `The registry's entry for "${name}" isn't a valid SwipeUI item.`,
      );
    }
    return parsed.data;
  }

  function checkName(name: string) {
    if (!itemNameSchema.safeParse(name).success) {
      throw new RegistryError(
        'invalid-name',
        `"${name}" isn't a valid item name. Names are kebab-case, like "button".`,
      );
    }
  }

  return {
    baseUrl,

    /** `/r/index.json`: every item, free and Pro, without source. */
    async getCatalogue(): Promise<Catalogue> {
      const parsed = catalogueSchema.safeParse(await getJson('/r/index.json', 'The catalogue'));
      if (!parsed.success)
        throw new RegistryError('invalid-response', "The registry's index.json isn't valid.");
      return parsed.data;
    },

    /**
     * `/r/catalog.json`: every item with its usage guidance (`meta` v2), install
     * command and markdown page. Like the index it lists Pro items, never source.
     */
    async getRichCatalogue(): Promise<RichCatalogue> {
      const parsed = richCatalogueSchema.safeParse(
        await getJson('/r/catalog.json', 'The rich catalogue'),
      );
      if (!parsed.success)
        throw new RegistryError('invalid-response', "The registry's catalog.json isn't valid.");
      return parsed.data;
    },

    /** A free item from `/r/{name}.json`. */
    async getItem(name: string): Promise<BuiltItem> {
      checkName(name);
      return parseItem(name, await getJson(`/r/${name}.json`, `"${name}"`));
    },

    /** A Pro item from `/api/r/pro/{name}`, authorised with the licence key. */
    async getProItem(name: string): Promise<BuiltItem> {
      checkName(name);
      if (!options.licenseKey) {
        throw new RegistryError(
          'unauthorized',
          `"${name}" is a Pro item and needs a SwipeUI Pro licence key (SWIPEUI_LICENSE_KEY). See ${baseUrl}/pricing.`,
        );
      }
      const json = await getJson(`/api/r/pro/${name}`, `"${name}"`, {
        authorization: `Bearer ${options.licenseKey}`,
      });
      return parseItem(name, json);
    },
  };
}

export type RegistryClient = ReturnType<typeof createRegistryClient>;
