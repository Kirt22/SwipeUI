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
});
