import { describe, expect, it, vi } from 'vitest';
import { SITE, fixtureFetch, richCatalogue } from '../test/fixtures.ts';
import { itemKind, jobOf } from './catalogue.ts';
import { CACHE_MS, createRegistryAccess } from './registry.ts';
import { score, searchItems, terms } from './search.ts';

describe('registry access', () => {
  it('honours SWIPEUI_REGISTRY_URL and caches the catalogue for ten minutes', async () => {
    const requests: string[] = [];
    let now = 0;
    const registry = createRegistryAccess({
      env: { SWIPEUI_REGISTRY_URL: 'https://preview.example' },
      fetch: fixtureFetch(requests),
      now: () => now,
    });
    expect(registry.baseUrl).toBe('https://preview.example');
    await registry.items();
    await registry.listed();
    expect(requests.filter((url) => url.endsWith('/r/catalog.json'))).toHaveLength(1);
    now = CACHE_MS + 1;
    await registry.items();
    expect(requests.filter((url) => url.endsWith('/r/catalog.json'))).toHaveLength(2);
    expect(requests[0]).toBe('https://preview.example/r/catalog.json');
  });

  it('reports an invalid registry URL when a tool needs it', async () => {
    const registry = createRegistryAccess({ env: { SWIPEUI_REGISTRY_URL: 'file:///r' } });
    expect(registry.baseUrl).toBeUndefined();
    await expect(registry.items()).rejects.toThrow(/https:\/\/ or http:\/\//);
  });

  it('fails a request that takes too long instead of hanging', async () => {
    const registry = createRegistryAccess({
      env: { SWIPEUI_REGISTRY_URL: SITE },
      timeoutMs: 20,
      fetch: (_input, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted'))),
        ),
    });
    await expect(registry.items()).rejects.toThrow(/Couldn't reach the registry/);
  });

  it('only fetches pages from the registry or the SwipeUI site', async () => {
    const fetchMock = vi.fn(fixtureFetch());
    const registry = createRegistryAccess({
      env: { SWIPEUI_REGISTRY_URL: SITE },
      fetch: fetchMock,
    });
    const item = richCatalogue.items.find((entry) => entry.name === 'switch');
    if (!item) throw new Error('fixture');
    await expect(
      registry.page({ ...item, markdown: 'https://evil.example/x.md' }),
    ).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
    await expect(registry.page(item)).resolves.toContain('API reference');
  });
});

describe('catalogue helpers', () => {
  it('names each kind and job', () => {
    const byName = new Map(richCatalogue.items.map((item) => [item.name, item]));
    const get = (name: string) => {
      const item = byName.get(name);
      if (!item) throw new Error(name);
      return item;
    };
    expect(itemKind(get('switch'))).toBe('component');
    expect(itemKind(get('settings-grouped'))).toBe('block');
    expect(itemKind(get('theme-cinema'))).toBe('theme');
    expect(jobOf(get('switch')).length).toBeGreaterThan(0);
  });
});

describe('search', () => {
  it('normalises words and drops filler', () => {
    expect(terms('Toggles for the settings')).toEqual(['toggle', 'setting']);
  });

  it('reads a word and its plural as one', () => {
    for (const [one, many] of [
      ['story', 'stories'],
      ['category', 'categories'],
      ['movie', 'movies'],
      ['pie', 'pies'],
      ['toggle', 'toggles'],
    ] as const)
      expect(terms(many), many).toEqual(terms(one));
  });

  it('ranks the exact name first and is deterministic', () => {
    const first = searchItems(richCatalogue.items, 'button');
    expect(first[0]?.item.name).toBe('button');
    expect(searchItems(richCatalogue.items, 'button')).toEqual(first);
    const sw = richCatalogue.items.find((item) => item.name === 'switch');
    if (!sw) throw new Error('fixture');
    expect(score(sw, 'switch')).toBeGreaterThan(score(sw, 'toggle'));
    expect(searchItems(richCatalogue.items, '')).toEqual([]);
  });
});
