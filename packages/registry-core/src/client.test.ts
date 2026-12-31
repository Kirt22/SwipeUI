import { describe, expect, it, vi } from 'vitest';
import { RegistryError, createRegistryClient, resolveRegistryUrl } from './client.ts';
import { DEFAULT_REGISTRY_URL } from './config.ts';

const item = {
  $schema: 'https://ui.shadcn.com/schema/registry-item.json',
  name: 'cn',
  type: 'registry:lib',
  title: 'cn',
  description: 'Joins class names.',
  files: [
    {
      path: 'registry/free/lib/cn/cn.ts',
      type: 'registry:lib',
      target: 'components/swipeui/lib/cn.ts',
      content: '// swipeui:cn@1.0.0\n',
    },
  ],
  meta: {
    version: '1.0.0',
    releasedAt: '2026-10-23',
    pro: false,
    family: 'lib',
    variants: [],
    platforms: ['ios', 'android'],
    minExpoSdk: 57,
    needsDevBuild: false,
  },
};

const generatedAt = '2026-12-19T10:00:00Z';

/** An entry of `/r/index.json`. */
const indexItem = {
  name: 'snowfall',
  title: 'Snowfall',
  description: 'Snow over a screen.',
  family: 'effects',
  tier: 'free',
  version: '1.0.0',
  releasedAt: '2026-12-18',
  platforms: ['ios', 'android'],
  docs: 'https://example.com/components/snowfall',
};

/** The same item as `/r/catalog.json` lists it. */
const richItem = {
  ...indexItem,
  type: 'registry:component',
  dependencies: ['react-native-reanimated'],
  registryDependencies: ['effects-core'],
  markdown: 'https://example.com/components/snowfall.md',
  install: 'npx @swipeui/cli add snowfall',
  meta: {
    version: '1.0.0',
    releasedAt: '2026-12-18',
    pro: false,
    family: 'effects',
    variants: ['gentle'],
    platforms: ['ios', 'android'],
    minExpoSdk: 57,
    needsDevBuild: false,
    category: 'Effects',
    keywords: ['snow'],
    whenToUse: ['A winter mood over a screen.'],
    whenNotToUse: ['Behind text that must be read quickly.'],
    interactions: [],
    accessibility: [],
    motion: { roles: [], notes: [] },
    layout: [],
    performance: [],
    aiNotes: [],
    related: [],
    examples: [],
    exports: ['Snowfall'],
  },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function clientWith(response: Response | Error, licenseKey?: string) {
  const fetchMock = vi.fn<typeof fetch>(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  const client = createRegistryClient({
    baseUrl: 'http://localhost:4319/',
    fetch: fetchMock,
    ...(licenseKey ? { licenseKey } : {}),
  });
  return { client, fetchMock };
}

async function failure(promise: Promise<unknown>) {
  const error = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(RegistryError);
  return error as RegistryError;
}

describe('resolveRegistryUrl', () => {
  it('uses the default, or SWIPEUI_REGISTRY_URL without a trailing slash', () => {
    expect(DEFAULT_REGISTRY_URL).toBe('https://swipeui.app');
    expect(resolveRegistryUrl({})).toBe(DEFAULT_REGISTRY_URL);
    expect(resolveRegistryUrl({ SWIPEUI_REGISTRY_URL: '  ' })).toBe(DEFAULT_REGISTRY_URL);
    expect(resolveRegistryUrl({ SWIPEUI_REGISTRY_URL: 'http://localhost:4319/' })).toBe(
      'http://localhost:4319',
    );
  });

  it('rejects malformed and non-HTTP URLs', () => {
    expect(() => resolveRegistryUrl({ SWIPEUI_REGISTRY_URL: 'localhost' })).toThrow(
      /not a valid URL/,
    );
    expect(() => resolveRegistryUrl({ SWIPEUI_REGISTRY_URL: 'file:///r' })).toThrow(
      /https:\/\/ or http:\/\//,
    );
  });
});

describe('createRegistryClient', () => {
  it('fetches and validates a free item without sending a key', async () => {
    const { client, fetchMock } = clientWith(json(item), 'swipeui_live_secret');
    await expect(client.getItem('cn')).resolves.toMatchObject({ name: 'cn' });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://localhost:4319/r/cn.json');
    expect(JSON.stringify(init)).not.toContain('swipeui_live_secret');
  });

  it('fetches the catalogue', async () => {
    const { client } = clientWith(json({ generatedAt: '2026-10-23T10:00:00Z', items: [] }));
    await expect(client.getCatalogue()).resolves.toEqual({
      generatedAt: '2026-10-23T10:00:00Z',
      items: [],
    });
  });

  it('fetches the rich catalogue from catalog.json and rejects an invalid one', async () => {
    const { client, fetchMock } = clientWith(
      json({ generatedAt: '2026-10-23T10:00:00Z', items: [] }),
    );
    await expect(client.getRichCatalogue()).resolves.toEqual({
      generatedAt: '2026-10-23T10:00:00Z',
      items: [],
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:4319/r/catalog.json');
    const invalid = clientWith(
      json({ generatedAt: '2026-10-23T10:00:00Z', items: [{ name: 'x' }] }),
    );
    expect((await failure(invalid.client.getRichCatalogue())).code).toBe('invalid-response');
  });

  it('keeps an entry in a category this release has never heard of', async () => {
    const later = { ...richItem, meta: { ...richItem.meta, category: 'Wearables' } };
    const { client } = clientWith(json({ generatedAt, items: [richItem, later] }));
    const { items } = await client.getRichCatalogue();
    expect(items.map((entry) => entry.meta.category)).toEqual(['Effects', 'Wearables']);
  });

  it('drops a field added after this release instead of passing it on', async () => {
    const later = {
      ...richItem,
      files: [{ content: 'source' }],
      meta: { ...richItem.meta, audience: 'everyone', motion: { roles: [], notes: [], tempo: 1 } },
    };
    const { client } = clientWith(json({ generatedAt, items: [later], next: 'page-2' }));
    await expect(client.getRichCatalogue()).resolves.toEqual({ generatedAt, items: [richItem] });
    const index = clientWith(json({ generatedAt, items: [{ ...indexItem, badge: 'new' }] }));
    await expect(index.client.getCatalogue()).resolves.toEqual({ generatedAt, items: [indexItem] });
  });

  it("leaves out an entry it can't read and keeps the rest", async () => {
    const unreadable = { ...richItem, name: 'later', tier: 'team' };
    const { client } = clientWith(json({ generatedAt, items: [unreadable, richItem] }));
    expect((await client.getRichCatalogue()).items.map((entry) => entry.name)).toEqual([
      'snowfall',
    ]);
    const index = clientWith(json({ generatedAt, items: [{ ...indexItem, tier: 'team' }] }));
    expect((await failure(index.client.getCatalogue())).message).toContain('index.json');
    const shapeless = clientWith(json({ items: [richItem] }));
    expect((await failure(shapeless.client.getRichCatalogue())).code).toBe('invalid-response');
  });

  it('sends the Bearer key only to the Pro endpoint', async () => {
    const pro = { ...item, meta: { ...item.meta, pro: true } };
    const { client, fetchMock } = clientWith(json(pro), 'swipeui_live_secret');
    await client.getProItem('cn');
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://localhost:4319/api/r/pro/cn');
    expect(init?.headers).toMatchObject({ authorization: 'Bearer swipeui_live_secret' });
  });

  it('explains the licence before requesting a Pro item without a key', async () => {
    const { client, fetchMock } = clientWith(json(item));
    const error = await failure(client.getProItem('cn'));
    expect(error.code).toBe('unauthorized');
    expect(error.message).toContain('needs a SwipeUI Pro licence key');
    expect(error.message).not.toContain('login');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [
      401,
      'unauthorized',
      'Licence key missing or invalid. Run `npx @swipeui/cli login`, or get Pro at https://x/pricing.',
    ],
    [
      403,
      'forbidden',
      'Your updates window ended on 2027-12-21. Renew at https://x/account to get tab-bar-glass.',
    ],
    [429, 'rate-limited', 'Too many requests for this key today. Try again tomorrow.'],
  ] as const)('passes on the server message for %i', async (status, code, message) => {
    const { client } = clientWith(json({ error: message }, status), 'swipeui_live_secret');
    const error = await failure(client.getProItem('tab-bar-glass'));
    expect(error).toMatchObject({ code, status, message });
  });

  it('never repeats the licence key, even when a server echoes it', async () => {
    const { client } = clientWith(
      new Response('bad key swipeui_live_secret', { status: 401 }),
      'swipeui_live_secret',
    );
    const error = await failure(client.getProItem('cn'));
    expect(error.message).toBe('bad key [licence key]');
  });

  /** Answers each request with the next response, and records the waits between them. */
  function clientWithEdge(answer: (request: number) => Response) {
    const waits: number[] = [];
    let requests = 0;
    const client = createRegistryClient({
      baseUrl: 'http://localhost:4319',
      licenseKey: 'swipeui_live_secret',
      fetch: async () => answer((requests += 1)),
      wait: async (ms) => void waits.push(ms),
    });
    return { client, waits, requests: () => requests };
  }
  const edgePage = (retryAfter?: string) =>
    new Response('<!DOCTYPE html><title>Rate limited</title>', {
      status: 429,
      headers: retryAfter ? { 'retry-after': retryAfter } : {},
    });
  const proItem = { ...item, meta: { ...item.meta, pro: true } };

  it.each([
    [undefined, 11_000],
    ['10', 10_000],
    ['30', 30_000],
    ['0', 11_000],
    ['3600', 11_000],
    ['Wed, 30 Dec 2026 10:00:00 GMT', 11_000],
  ])("waits out the edge's block when Retry-After is %s", async (retryAfter, ms) => {
    const { client, waits } = clientWithEdge((request) =>
      request === 1 ? edgePage(retryAfter) : json(proItem),
    );
    await expect(client.getProItem('cn')).resolves.toMatchObject({ name: 'cn' });
    expect(waits).toEqual([ms]);
  });

  it.each([
    ['HTML', () => edgePage()],
    ['plain text', () => new Response('error code: 1015', { status: 429 })],
    ['JSON of another shape', () => json({ title: 'Error 1015', status: 429 }, 429)],
  ])('gives up after two more tries, in our own words, when the edge sends %s', async (_, page) => {
    const { client, waits, requests } = clientWithEdge(page);
    expect(await failure(client.getProItem('cn'))).toMatchObject({
      code: 'rate-limited',
      status: 429,
      message: 'Too many requests. Try again later.',
    });
    expect([requests(), waits.length]).toEqual([3, 2]);
  });

  it("never retries our own 429, the key's allowance for the day", async () => {
    const message = 'Too many requests for this key today. Try again tomorrow.';
    const { client, waits, requests } = clientWithEdge(() =>
      json({ error: 'rate-limited', message }, 429),
    );
    expect(await failure(client.getProItem('cn'))).toMatchObject({ code: 'rate-limited', message });
    expect([requests(), waits.length]).toEqual([1, 0]);
  });

  it('fetches 40 names at once past a block that starts after 30', async () => {
    const { client, waits } = clientWithEdge((request) =>
      request > 30 && request <= 40 ? edgePage() : json(proItem),
    );
    const items = await Promise.all(Array.from({ length: 40 }, () => client.getProItem('cn')));
    expect(items).toHaveLength(40);
    expect(waits).toHaveLength(10);
  });

  it('never shows a page of HTML as the message', async () => {
    const page = new Response('\n<html><body>Blocked</body></html>', { status: 403 });
    const error = await failure(clientWith(page, 'swipeui_live_secret').client.getProItem('cn'));
    expect(error).toMatchObject({
      code: 'forbidden',
      message: 'Your licence doesn\'t include "cn".',
    });
  });

  it('explains network failures, 404s, server errors and invalid JSON in plain words', async () => {
    expect(
      (await failure(clientWith(new TypeError('fetch failed')).client.getItem('cn'))).message,
    ).toMatch(/Couldn't reach the registry at http:\/\/localhost:4319/);
    expect((await failure(clientWith(json({}, 404)).client.getItem('nope'))).code).toBe(
      'not-found',
    );
    expect((await failure(clientWith(json({}, 503)).client.getItem('cn'))).code).toBe('server');
    expect((await failure(clientWith(new Response('<html>')).client.getItem('cn'))).code).toBe(
      'invalid-response',
    );
    expect(
      (await failure(clientWith(json({ ...item, name: 'other' })).client.getItem('cn'))).code,
    ).toBe('invalid-response');
  });

  it('refuses names that could escape the registry path', async () => {
    const { client, fetchMock } = clientWith(json(item));
    expect((await failure(client.getItem('../secrets'))).code).toBe('invalid-name');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  const skill = (name: string, tier: string, files = [{ path: 'SKILL.md', content: '# Skill' }]) =>
    json({ name, tier, version: '1.2.0', files });

  it('reads the list of skills', async () => {
    const skills = [
      { name: 'swipeui-design', tier: 'free', title: 'Design', summary: 'One.', version: '1.2.0' },
    ];
    const { client, fetchMock } = clientWith(json({ skills }), 'swipeui_live_secret');
    await expect(client.getSkillIndex()).resolves.toEqual({ skills });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('http://localhost:4319/r/skills/index.json');
    expect(JSON.stringify(init)).not.toContain('swipeui_live_secret');
    const invalid = clientWith(json({ skills: [{ name: 'design' }] }));
    expect((await failure(invalid.client.getSkillIndex())).code).toBe('invalid-response');
  });

  it('sends the key for a Pro skill and never for a free one', async () => {
    const free = clientWith(skill('swipeui-design', 'free'), 'swipeui_live_secret');
    await expect(free.client.getSkill('swipeui-design')).resolves.toMatchObject({ tier: 'free' });
    const [freeUrl, freeInit] = free.fetchMock.mock.calls[0] ?? [];
    expect(freeUrl).toBe('http://localhost:4319/r/skills/swipeui-design.json');
    expect(JSON.stringify(freeInit)).not.toContain('swipeui_live_secret');

    const pro = clientWith(skill('swipeui-select', 'pro'), 'swipeui_live_secret');
    await expect(pro.client.getProSkill('swipeui-select')).resolves.toMatchObject({ tier: 'pro' });
    const [proUrl, proInit] = pro.fetchMock.mock.calls[0] ?? [];
    expect(proUrl).toBe('http://localhost:4319/api/skills/pro/swipeui-select');
    expect(proInit?.headers).toMatchObject({ authorization: 'Bearer swipeui_live_secret' });

    const keyless = clientWith(skill('swipeui-select', 'pro'));
    expect((await failure(keyless.client.getProSkill('swipeui-select'))).code).toBe('unauthorized');
    expect(keyless.fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ['another skill', skill('swipeui-architecture', 'free')],
    ['another tier', skill('swipeui-design', 'pro')],
    ['no SKILL.md', skill('swipeui-design', 'free', [{ path: 'notes.md', content: '' }])],
    [
      'one path twice',
      skill('swipeui-design', 'free', [
        { path: 'SKILL.md', content: 'a' },
        { path: 'skill.md', content: 'b' },
      ]),
    ],
    [
      'a path outside its folder',
      skill('swipeui-design', 'free', [
        { path: 'SKILL.md', content: 'a' },
        { path: '../x.md', content: 'b' },
      ]),
    ],
  ])('refuses a skill bundle with %s', async (_case, response) => {
    const { client } = clientWith(response);
    expect((await failure(client.getSkill('swipeui-design'))).code).toBe('invalid-response');
  });

  it('refuses skill names that could escape the registry path', async () => {
    const { client, fetchMock } = clientWith(skill('swipeui-design', 'free'), 'key');
    expect((await failure(client.getSkill('../index'))).code).toBe('invalid-name');
    expect((await failure(client.getProSkill('swipeui-../x'))).code).toBe('invalid-name');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
