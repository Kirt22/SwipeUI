import { z } from 'zod';
import { DEFAULT_REGISTRY_URL } from './config.ts';
import { catalogueItemSchema, richCatalogueItemSchema } from './schemas/catalogue.ts';
import type { Catalogue, RichCatalogue } from './schemas/catalogue.ts';
import { builtItemSchema, itemNameSchema } from './schemas/item.ts';
import type { BuiltItem } from './schemas/item.ts';
import { skillBundleSchema, skillIndexSchema, skillNameSchema } from './skills.ts';
import type { SkillBundle, SkillEntry, SkillIndex } from './skills.ts';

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
  /** Sent only to the Pro endpoints, as `Authorization: Bearer <key>`. */
  licenseKey?: string;
  /** Injected in tests. */
  fetch?: typeof fetch;
  /** Waits this many milliseconds. Injected in tests, so they don't sleep. */
  wait?: (ms: number) => Promise<void>;
};

/** The edge blocks an address for 10 seconds after 30 `/api/` requests in 10 seconds. */
const EDGE_BLOCK_MS = 11_000;
const EDGE_RETRIES = 2;
const MAX_RETRY_AFTER_SECONDS = 30;

const serverMessageSchema = z.union([
  z.object({ message: z.string().min(1) }),
  z.object({ error: z.string().min(1) }),
]);

/** The message in our API's own JSON: none for any other JSON, `undefined` for other text. */
function jsonMessage(text: string): string | undefined {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return undefined;
  }
  const parsed = serverMessageSchema.safeParse(json);
  if (!parsed.success) return '';
  return 'message' in parsed.data ? parsed.data.message : parsed.data.error;
}

/** A 429 without our own JSON: the edge answered, before the request reached us. */
async function isEdgeLimit(response: Response) {
  if (response.status !== 429) return false;
  const text = await response
    .clone()
    .text()
    .catch(() => '');
  return !jsonMessage(text);
}

/** How long to wait after an edge 429: what it asks for when that is short, or its whole block. */
function edgeDelay(response: Response) {
  const header = response.headers.get('retry-after')?.trim() ?? '';
  const seconds = /^\d+$/.test(header) ? Number(header) : 0;
  return seconds >= 1 && seconds <= MAX_RETRY_AFTER_SECONDS ? seconds * 1000 : EDGE_BLOCK_MS;
}

/** The server's own words for 401, 403 and 429, with the key scrubbed just in case. */
async function serverMessage(response: Response, licenseKey: string | undefined) {
  if (await isEdgeLimit(response)) return '';
  const text = (await response.text().catch(() => '')).trim();
  // Plain text is used as it is; a page of HTML is no message.
  const message = (jsonMessage(text) ?? (text.startsWith('<') ? '' : text)).slice(0, 500);
  return licenseKey ? message.split(licenseKey).join('[licence key]') : message;
}

/** A catalogue file's outer shape. Its entries are read one by one, below. */
const catalogueEnvelopeSchema = z.object({
  generatedAt: z.iso.datetime(),
  items: z.array(z.unknown()),
});

/** A copy of `value` without the keys a strict schema reported as unknown. */
function withoutUnknownKeys(value: unknown, issues: readonly z.core.$ZodIssue[]): unknown {
  const copy: unknown = structuredClone(value);
  for (const issue of issues) {
    if (issue.code !== 'unrecognized_keys') continue;
    let target: unknown = copy;
    for (const key of issue.path) {
      target =
        typeof target === 'object' && target !== null
          ? (target as Record<PropertyKey, unknown>)[key]
          : undefined;
    }
    if (typeof target !== 'object' || target === null) continue;
    for (const key of issue.keys) Reflect.deleteProperty(target, key);
  }
  return copy;
}

/**
 * One catalogue entry, read the way an already published release has to read a
 * newer registry: a field added since is dropped, so it is never passed on, and
 * an entry that still doesn't fit is left out.
 */
function readCatalogueItem<T>(schema: z.ZodType<T>, raw: unknown): T | undefined {
  let value = raw;
  for (let pass = 0; pass < 3; pass += 1) {
    const parsed = schema.safeParse(value);
    if (parsed.success) return parsed.data;
    const issues = parsed.error.issues;
    if (!issues.every((issue) => issue.code === 'unrecognized_keys')) return undefined;
    value = withoutUnknownKeys(value, issues);
  }
  return undefined;
}

/**
 * Reads `/r/index.json` or `/r/catalog.json` entry by entry. One entry this
 * release can't read never hides the others; the file is invalid only when its
 * outer shape is wrong or none of its entries can be read.
 */
function readCatalogue<T>(schema: z.ZodType<T>, json: unknown, file: string) {
  const envelope = catalogueEnvelopeSchema.safeParse(json);
  const items = envelope.success
    ? envelope.data.items.flatMap((raw) => {
        const item = readCatalogueItem(schema, raw);
        return item === undefined ? [] : [item];
      })
    : [];
  if (!envelope.success || (envelope.data.items.length > 0 && items.length === 0))
    throw new RegistryError('invalid-response', `The registry's ${file} isn't valid.`);
  return { generatedAt: envelope.data.generatedAt, items };
}

export function createRegistryClient(options: RegistryClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? resolveRegistryUrl()).replace(/\/+$/, '');
  const doFetch = options.fetch ?? fetch;
  const wait =
    options.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  async function send(path: string, headers: Record<string, string>) {
    try {
      return await doFetch(`${baseUrl}${path}`, {
        headers: { accept: 'application/json', ...headers },
      });
    } catch {
      throw new RegistryError(
        'network',
        `Couldn't reach the registry at ${baseUrl}. Check your connection, or set SWIPEUI_REGISTRY_URL.`,
      );
    }
  }

  async function getJson(path: string, label: string, headers: Record<string, string> = {}) {
    let response = await send(path, headers);
    // Only `/api/` is guarded, and the MCP server, which reads the public files, must not hang.
    const retries = path.startsWith('/api/') ? EDGE_RETRIES : 0;
    for (let retry = 0; retry < retries && (await isEdgeLimit(response)); retry += 1) {
      await wait(edgeDelay(response));
      response = await send(path, headers);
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

  /** The bundle must be the skill that was asked for, with only safe, distinct file paths. */
  function parseSkill(name: string, tier: SkillEntry['tier'], json: unknown): SkillBundle {
    const parsed = skillBundleSchema.safeParse(json);
    const paths = parsed.success ? parsed.data.files.map((file) => file.path.toLowerCase()) : [];
    if (
      !parsed.success ||
      parsed.data.name !== name ||
      parsed.data.tier !== tier ||
      new Set(paths).size !== paths.length ||
      !parsed.data.files.some((file) => file.path === 'SKILL.md')
    ) {
      throw new RegistryError(
        'invalid-response',
        `The registry's entry for "${name}" isn't a valid SwipeUI skill.`,
      );
    }
    return parsed.data;
  }

  function checkSkillName(name: string) {
    if (!skillNameSchema.safeParse(name).success) {
      throw new RegistryError(
        'invalid-name',
        `"${name}" isn't a valid skill name. Names look like "swipeui-design".`,
      );
    }
  }

  return {
    baseUrl,

    /** `/r/index.json`: every item, free and Pro, without source. */
    async getCatalogue(): Promise<Catalogue> {
      return readCatalogue(
        catalogueItemSchema,
        await getJson('/r/index.json', 'The catalogue'),
        'index.json',
      );
    },

    /**
     * `/r/catalog.json`: every item with its usage guidance (`meta` v2), install
     * command and markdown page. Like the index it lists Pro items, never source.
     */
    async getRichCatalogue(): Promise<RichCatalogue> {
      return readCatalogue(
        richCatalogueItemSchema,
        await getJson('/r/catalog.json', 'The rich catalogue'),
        'catalog.json',
      );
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

    /** `/r/skills/index.json`: every agent skill, free and Pro, with its version and no text. */
    async getSkillIndex(): Promise<SkillIndex> {
      const parsed = skillIndexSchema.safeParse(
        await getJson('/r/skills/index.json', 'The list of skills'),
      );
      if (!parsed.success)
        throw new RegistryError('invalid-response', "The registry's list of skills isn't valid.");
      return parsed.data;
    },

    /** A free skill's files from `/r/skills/{name}.json`. */
    async getSkill(name: string): Promise<SkillBundle> {
      checkSkillName(name);
      return parseSkill(name, 'free', await getJson(`/r/skills/${name}.json`, `"${name}"`));
    },

    /** A Pro skill's files from `/api/skills/pro/{name}`, authorised with the licence key. */
    async getProSkill(name: string): Promise<SkillBundle> {
      checkSkillName(name);
      if (!options.licenseKey) {
        throw new RegistryError(
          'unauthorized',
          `"${name}" is a Pro skill and needs a SwipeUI Pro licence key (SWIPEUI_LICENSE_KEY). See ${baseUrl}/pricing.`,
        );
      }
      const json = await getJson(`/api/skills/pro/${name}`, `"${name}"`, {
        authorization: `Bearer ${options.licenseKey}`,
      });
      return parseSkill(name, 'pro', json);
    },
  };
}

export type RegistryClient = ReturnType<typeof createRegistryClient>;
