import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SERVER_INFO } from './core/identity.ts';
import { SERVER_VERSION } from './server.ts';

type ServerJson = {
  $schema: string;
  name: string;
  title?: string;
  description: string;
  websiteUrl?: string;
  icons?: { src: string; mimeType?: string; sizes?: string[] }[];
  repository?: { url: string; source: string; subfolder?: string };
  version: string;
  packages: {
    registryType: string;
    identifier: string;
    version: string;
    transport: { type: string };
  }[];
};

const read = <T>(file: string) =>
  JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) as T;
const pkg = read<{
  name: string;
  version: string;
  mcpName: string;
  engines: { node: string };
  repository: { url: string; directory: string };
}>('../package.json');
const server = read<ServerJson>('../server.json');

describe('release files', () => {
  it('server.json names the npm package and its version, as the MCP Registry checks', () => {
    // The registry accepts an npm server only when its name equals the package's `mcpName`.
    expect(server.name).toBe(pkg.mcpName);
    expect(server.version).toBe(pkg.version);
    expect(server.packages).toEqual([
      {
        registryType: 'npm',
        identifier: pkg.name,
        version: pkg.version,
        transport: { type: 'stdio' },
      },
    ]);
  });

  it('the server reports the package version', () => {
    expect(SERVER_VERSION).toBe(pkg.version);
  });

  it('the server introduces itself as the MCP Registry lists it', () => {
    const { title, description, websiteUrl, icons } = server;
    expect(SERVER_INFO).toMatchObject({ title, description, websiteUrl, icons });
    // Clients may refuse an icon that isn't HTTPS on the server's own site.
    for (const { src } of icons ?? []) expect(new URL(src).origin).toBe('https://swipeui.app');
  });

  it('keeps within the registry schema limits', () => {
    expect(server.$schema).toMatch(
      /^https:\/\/static\.modelcontextprotocol\.io\/schemas\/\d{4}-\d{2}-\d{2}\/server\.schema\.json$/,
    );
    expect(server.name).toMatch(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
    expect(server.description.length).toBeGreaterThan(0);
    expect(server.description.length).toBeLessThanOrEqual(100);
    expect((server.title ?? 'x').length).toBeLessThanOrEqual(100);
    expect(server.version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('points at the same repository folder as package.json', () => {
    expect(server.repository).toEqual({
      url: pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, ''),
      source: 'github',
      subfolder: pkg.repository.directory,
    });
  });
});
