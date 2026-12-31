import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRO_SKILLS } from '@repo/registry-core';
import { describe, expect, it } from 'vitest';

import { SERVER_INFO } from './core/identity.ts';
import { LOCAL_INSTRUCTIONS, REMOTE_INSTRUCTIONS } from './core/instructions.ts';
import { createRegistryAccess } from './core/registry.ts';
import {
  SKILL_NAMES,
  buildSkillSnapshot,
  defaultSkillsRoot,
  readSkillVersion,
  skillRootOf,
  skillTable,
} from './core/skill-files.ts';
import { SKILL_NAME_LIST } from './core/skill-names.ts';
import { snapshotSkillSource } from './core/skill-snapshot.ts';
import { runGetSkill } from './core/skill-tool.ts';
import {
  LOCAL_ONLY_TOOLS,
  REMOTE_MAX_BODY_BYTES,
  createRemoteHandler,
  remoteTools,
} from './remote.ts';
import { TOOLS } from './server.ts';
import { fileSkillSource, getSkill } from './tools/get-skill.ts';
import { fixtureFetch } from './test/fixtures.ts';

const snapshot = buildSkillSnapshot();
const here = path.dirname(fileURLToPath(import.meta.url));

type Reply = {
  id?: number;
  result?: Record<string, unknown> & {
    content?: { type: string; text: string }[];
    isError?: boolean;
  };
  error?: { code: number; message: string };
};

const handler = (requests: string[] = []) =>
  createRemoteHandler({
    registry: () => createRegistryAccess({ fetch: fixtureFetch(requests) }),
    skills: snapshot,
  });

/** One JSON-RPC message over HTTP, the way a 2025-era MCP client sends it. */
function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://swipeui.app/api/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

/** The reply in a JSON body or in the last event of a stream. */
async function reply(response: Response): Promise<Reply> {
  const text = await response.text();
  if (!(response.headers.get('content-type') ?? '').includes('text/event-stream'))
    return JSON.parse(text) as Reply;
  const data = text
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice('data:'.length).trim());
  return JSON.parse(data.at(-1) ?? '{}') as Reply;
}

const initialize = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'remote-test', version: '0.0.0' },
  },
};
const call = (id: number, name: string, args: Record<string, unknown> = {}) =>
  post(
    { jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } },
    { 'mcp-protocol-version': '2025-06-18' },
  );

describe('the hosted server', () => {
  it('serves every tool that does not read the project, and nothing else', () => {
    const names = remoteTools(snapshot).map((tool) => tool.name);
    expect(names).toEqual([
      'get_skill',
      'search_components',
      'list_components',
      'get_component',
      'get_install_command',
      'list_themes',
    ]);
    expect([...names, ...LOCAL_ONLY_TOOLS].sort()).toEqual(TOOLS.map((tool) => tool.name).sort());
    for (const tool of remoteTools(snapshot)) {
      const local = TOOLS.find((candidate) => candidate.name === tool.name);
      expect(tool.description).toBe(local?.description);
      expect(tool.annotations).toEqual(local?.annotations);
    }
  });

  it('answers initialize with its identity and hosted instructions', async () => {
    const response = await handler().fetch(post(initialize));
    expect(response.status).toBe(200);
    const { result } = await reply(response);
    expect(result?.serverInfo).toEqual(SERVER_INFO);
    // No prompts here, and a tool list that is fixed for a release.
    expect(result?.capabilities).toEqual({ tools: { listChanged: false } });
    expect(result?.instructions).toBe(REMOTE_INSTRUCTIONS);
    expect(REMOTE_INSTRUCTIONS).toMatch(/can't see the project's files/);
    expect(REMOTE_INSTRUCTIONS).toMatch(/npx -y @swipeui\/mcp/);
  });

  it('lists the six tools over HTTP', async () => {
    const response = await handler().fetch(
      post(
        { jsonrpc: '2.0', id: 2, method: 'tools/list' },
        { 'mcp-protocol-version': '2025-06-18' },
      ),
    );
    const { result } = await reply(response);
    const tools = (result?.tools ?? []) as { name: string }[];
    expect(tools.map((tool) => tool.name)).toEqual(remoteTools(snapshot).map((tool) => tool.name));
  });

  it("serves the design skill's entry point from the snapshot", async () => {
    const { result } = await reply(await handler().fetch(call(3, 'get_skill')));
    expect(result?.isError).toBeUndefined();
    const version = readSkillVersion(skillRootOf('design'));
    expect(result?.content?.[0]?.text).toBe(`swipeui-design ${version} · SKILL.md`);
    expect(result?.content?.[1]?.text).toBe(
      readFileSync(path.join(skillRootOf('design'), 'SKILL.md'), 'utf8'),
    );
  });

  it('answers a Pro skill over HTTP as the npm server does, without calling the registry', async () => {
    const requests: string[] = [];
    for (const { name } of PRO_SKILLS) {
      const { result } = await reply(
        await handler(requests).fetch(call(7, 'get_skill', { skill: name })),
      );
      expect(result?.isError).toBeUndefined();
      expect(result?.content).toEqual(getSkill({ skill: name }).content);
    }
    expect(requests).toEqual([]);
  });

  it('searches the catalogue through the registry it is given, and only the free registry', async () => {
    const requests: string[] = [];
    const { result } = await reply(
      await handler(requests).fetch(call(4, 'search_components', { query: 'toggle switch' })),
    );
    expect(result?.isError).toBeUndefined();
    expect(result?.content?.[0]?.text).toMatch(/switch/);
    expect(requests.length).toBeGreaterThan(0);
    for (const url of requests) expect(url).not.toMatch(/\/api\/r\/pro\//);
  });

  it('gives the registry factory the HTTP request, so a host can serve its own registry', async () => {
    const seen: (string | undefined)[] = [];
    const remote = createRemoteHandler({
      registry: (request) => {
        seen.push(request?.url);
        return createRegistryAccess({ fetch: fixtureFetch() });
      },
      skills: snapshot,
    });
    await remote.fetch(call(6, 'list_themes'));
    expect(seen).toContain('https://swipeui.app/api/mcp');
  });

  it('refuses the project tools, which only the npm server has', async () => {
    for (const name of LOCAL_ONLY_TOOLS) {
      const answer = await reply(await handler().fetch(call(5, name, { path: '.' })));
      expect(answer.error !== undefined || answer.result?.isError === true).toBe(true);
    }
  });

  it('turns away a body over the limit before reading it as MCP', async () => {
    const big = JSON.stringify({ ...initialize, padding: 'x'.repeat(REMOTE_MAX_BODY_BYTES) });
    const response = await handler().fetch(post(big));
    expect(response.status).toBe(413);
  });

  it('keeps no sessions: a GET for a stream is not allowed', async () => {
    const response = await handler().fetch(
      new Request('https://swipeui.app/api/mcp', {
        method: 'GET',
        headers: { accept: 'text/event-stream', 'mcp-protocol-version': '2025-06-18' },
      }),
    );
    expect(response.status).toBe(405);
  });
});

/** One request on protocol revision 2026-07-28, with the headers that revision requires. */
function modern(
  method: string,
  params: Record<string, unknown> = {},
  headers: Record<string, string> = {},
  version = '2026-07-28',
) {
  return post(
    {
      jsonrpc: '2.0',
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          'io.modelcontextprotocol/protocolVersion': version,
          'io.modelcontextprotocol/clientInfo': { name: 'remote-test', version: '0.0.0' },
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      },
    },
    {
      'mcp-protocol-version': version,
      'mcp-method': method,
      ...(typeof params.name === 'string' ? { 'mcp-name': params.name } : {}),
      ...headers,
    },
  );
}

describe('the hosted server on protocol revision 2026-07-28', () => {
  it('discovers, lists and calls without a handshake or a session', async () => {
    const discovery = await handler().fetch(modern('server/discover'));
    expect(discovery.status).toBe(200);
    expect(discovery.headers.get('content-type')).toMatch(/^application\/json/);
    expect(discovery.headers.get('mcp-session-id')).toBeNull();
    const discovered = (await reply(discovery)).result;
    expect(discovered).toMatchObject({
      resultType: 'complete',
      supportedVersions: ['2026-07-28'],
      capabilities: { tools: { listChanged: false } },
      instructions: REMOTE_INSTRUCTIONS,
      _meta: { 'io.modelcontextprotocol/serverInfo': SERVER_INFO },
    });

    const listed = (await reply(await handler().fetch(modern('tools/list')))).result;
    expect(listed?.tools).toHaveLength(remoteTools(snapshot).length);
    // The same for everyone and fixed for a release: a client may keep them for an hour.
    for (const result of [discovered, listed])
      expect(result).toMatchObject({ ttlMs: 3_600_000, cacheScope: 'public' });

    const searched = await reply(
      await handler().fetch(
        modern('tools/call', { name: 'search_components', arguments: { query: 'toggle switch' } }),
      ),
    );
    expect(searched.result?.isError).toBeUndefined();
    expect(searched.result?.content?.[0]?.text).toMatch(/switch/);
  });

  it('refuses what the revision says to refuse, with its status and code', async () => {
    const cases: [string, Request, number, number][] = [
      ['an unknown revision', modern('tools/list', {}, {}, '2099-01-01'), 400, -32022],
      ['a header that disagrees', modern('tools/list', {}, { 'mcp-method': 'ping' }), 400, -32020],
      ['a removed method', modern('ping'), 404, -32601],
      ['an unknown tool', modern('tools/call', { name: 'write_file', arguments: {} }), 200, -32602],
    ];
    for (const [label, request, status, code] of cases) {
      const response = await handler().fetch(request);
      expect(response.status, label).toBe(status);
      expect((await reply(response)).error?.code, label).toBe(code);
    }
  });

  it('ends a request for change notifications at once, so no stream stays open', async () => {
    const response = await handler().fetch(
      modern('subscriptions/listen', { notifications: { toolsListChanged: true } }),
    );
    // Reading to the end only finishes because the server closes the stream itself.
    const events = (await response.text())
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map(
        (line) => JSON.parse(line.slice('data:'.length)) as { method?: string; params?: object },
      );
    expect(events[0]).toMatchObject({
      method: 'notifications/subscriptions/acknowledged',
      params: { notifications: {} },
    });
    expect(events.at(-1)).toMatchObject({ id: 1, result: { resultType: 'complete' } });
  });
});

describe('the connect-time texts', () => {
  it('fit the 2,048 characters some clients keep: the instructions and every description', () => {
    for (const instructions of [LOCAL_INSTRUCTIONS, REMOTE_INSTRUCTIONS])
      expect(instructions.length).toBeLessThanOrEqual(2048);
    for (const { name, description } of TOOLS)
      expect(description.length, name).toBeLessThanOrEqual(2048);
  });
});

describe('the skills snapshot', () => {
  it('names the same skills as the server', () => {
    expect([...SKILL_NAME_LIST]).toEqual(SKILL_NAMES);
  });

  it("holds each skill's allowlist and nothing else, with the files' contents", () => {
    for (const skill of SKILL_NAMES) {
      const root = skillRootOf(skill, defaultSkillsRoot());
      const table = skillTable(skill, root);
      expect(Object.keys(snapshot[skill].files)).toEqual(Object.keys(table));
      expect(snapshot[skill].version).toBe(readSkillVersion(root));
      for (const [name, file] of Object.entries(table))
        expect(snapshot[skill].files[name]?.content).toBe(
          readFileSync(path.join(root, file.path), 'utf8'),
        );
    }
  });

  it('answers every request exactly as the files on disk do', () => {
    const requests = [
      undefined,
      '',
      'skill',
      'entry',
      'index',
      'motion',
      'MOTION.md',
      'references/motion.md',
      'design',
      'audit',
      'checklist',
      'house-style',
      'kit-settings',
      'structure',
      'folders',
      'example',
      '../SKILL.md',
      'references/../../package.json',
      '/etc/passwd',
      'constructor',
      '__proto__',
      'hasOwnProperty',
      'LICENSE',
      'x'.repeat(65),
      'nope',
      'café',
    ];
    const disk = fileSkillSource();
    const memory = snapshotSkillSource(snapshot);
    for (const skill of SKILL_NAMES)
      for (const file of requests) {
        const input = file === undefined ? { skill } : { skill, file };
        expect(runGetSkill(input, memory)).toEqual(runGetSkill(input, disk));
      }
    for (const bad of [
      { skill: 'nope' },
      { skill: 'select' },
      { skill: 'swipeui-design' },
      { file: 5 },
      null,
      'motion',
    ])
      expect(runGetSkill(bad, memory)).toEqual(runGetSkill(bad, disk));
  });
});

describe("the hosted entry's imports", () => {
  it('never reach the code that reads the disk or the project', () => {
    const forbidden = [
      'server.ts',
      'core/skill-files.ts',
      'core/project.ts',
      'core/project-tools.ts',
    ];
    const seen = new Set<string>();
    const visit = (file: string) => {
      const relative = path.relative(here, file).split(path.sep).join('/');
      if (seen.has(relative)) return;
      seen.add(relative);
      expect(forbidden).not.toContain(relative);
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/^import(?!\s+type)[^;]*?from '(\.{1,2}\/[^']+)'/gm))
        visit(path.resolve(path.dirname(file), match[1] ?? ''));
    };
    visit(path.join(here, 'remote.ts'));
    expect(seen.has('remote.ts')).toBe(true);
    expect(seen.has('core/skill-snapshot.ts')).toBe(true);
  });
});
