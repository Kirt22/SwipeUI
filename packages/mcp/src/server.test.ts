import { spawn, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { SKILL_FILE_NAMES, defaultSkillRoot, readSkillVersion } from './core/skill-files.ts';
import { SERVER_INSTRUCTIONS, SERVER_VERSION, TOOLS } from './server.ts';
import { PROMPTS } from './prompts.ts';
import { fixtureApp, startFixtureRegistry } from './test/fixtures.ts';

/**
 * Runs the real server as a child process and talks to it over stdio in raw
 * JSON-RPC, the way an MCP client does. No client library is involved.
 */
const here = path.dirname(fileURLToPath(import.meta.url));
const entry = path.join(here, 'index.ts');
const skillRoot = defaultSkillRoot();

type Reply = {
  id?: number;
  result?: Record<string, unknown>;
  error?: { code: number; message: string };
};
type ToolReply = { content: { type: string; text: string }[]; isError?: boolean };

/** Sends the messages in order and resolves with every line the server wrote to stdout. */
function converse(
  messages: object[],
  options: { env?: Record<string, string>; cwd?: string } = {},
): Promise<{ replies: Reply[]; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [entry], {
      stdio: ['pipe', 'pipe', 'pipe'],
      ...(options.cwd ? { cwd: options.cwd } : {}),
      env: { ...process.env, ...options.env },
    });
    const expected = messages.filter((message) => 'id' in message).length;
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`The server did not answer in time. stdout: ${stdout} stderr: ${stderr}`));
    }, 10_000);
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
      if (stdout.split('\n').filter(Boolean).length >= expected) child.stdin.end();
    });
    child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString()));
    child.on('error', reject);
    child.on('close', () => {
      clearTimeout(timer);
      const replies = stdout
        .split('\n')
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Reply);
      resolve({ replies, stdout, stderr });
    });
    for (const message of messages)
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  });
}

const handshake = [
  {
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'swipeui-test', version: '0.0.0' },
    },
  },
  { method: 'notifications/initialized' },
];
const call = (id: number, args: unknown) => ({
  id,
  method: 'tools/call',
  params: { name: 'get_skill', arguments: args },
});
const reply = (replies: Reply[], id: number) => replies.find((entry) => entry.id === id);
const tool = (replies: Reply[], id: number) => reply(replies, id)?.result as ToolReply | undefined;

describe('the stdio server', () => {
  it('identifies itself and tells the agent when to use it', async () => {
    const { replies } = await converse(handshake);
    const result = reply(replies, 1)?.result;
    expect(result?.serverInfo).toEqual({ name: 'swipeui', version: SERVER_VERSION });
    expect(result?.instructions).toBe(SERVER_INSTRUCTIONS);
    expect(SERVER_INSTRUCTIONS).toMatch(/call get_skill with no arguments/);
    expect(SERVER_INSTRUCTIONS).toMatch(/read-only/);
    expect(SERVER_INSTRUCTIONS).toMatch(/text limit/);
  });

  it('exposes the ten tools of the specification, every one read-only', async () => {
    const { replies } = await converse([...handshake, { id: 2, method: 'tools/list', params: {} }]);
    const tools = reply(replies, 2)?.result?.tools as {
      name: string;
      description: string;
      annotations?: Record<string, boolean>;
      inputSchema: { properties?: Record<string, unknown>; required?: string[] };
    }[];
    expect(tools.map((entry) => entry.name)).toEqual([
      'get_skill',
      'search_components',
      'list_components',
      'get_component',
      'get_install_command',
      'get_tokens',
      'get_theme',
      'list_themes',
      'get_profile',
      'audit_screen',
    ]);
    expect(TOOLS).toHaveLength(10);
    for (const entry of tools) {
      expect(entry.annotations, entry.name).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      });
      expect(entry.description.length, entry.name).toBeLessThan(2500);
    }
    const skill = tools.find((entry) => entry.name === 'get_skill');
    expect(Object.keys(skill?.inputSchema.properties ?? {})).toContain('file');
    expect(skill?.inputSchema.required ?? []).toEqual([]);
  });

  it('offers the three workflow prompts and expands them', async () => {
    const { replies } = await converse([
      ...handshake,
      { id: 2, method: 'prompts/list', params: {} },
      {
        id: 3,
        method: 'prompts/get',
        params: { name: 'build-screen', arguments: { request: 'an edit profile screen' } },
      },
    ]);
    const prompts = reply(replies, 2)?.result?.prompts as { name: string }[];
    expect(prompts.map((entry) => entry.name)).toEqual(PROMPTS.map((entry) => entry.name));
    const messages = reply(replies, 3)?.result?.messages as { content: { text: string } }[];
    const body = messages[0]?.content.text ?? '';
    expect(body).toContain('an edit profile screen');
    expect(body).toMatch(/search_components/);
    expect(body).toMatch(/audit_screen/);
  });

  it('answers every tool over stdio against a registry and an app', async () => {
    const registry = await startFixtureRegistry();
    try {
      const calls: [string, Record<string, unknown>][] = [
        ['search_components', { query: 'toggle a setting' }],
        ['list_components', { kind: 'block' }],
        ['get_component', { name: 'switch' }],
        ['get_install_command', { names: ['switch', 'theme-cinema'] }],
        ['list_themes', {}],
        ['get_tokens', {}],
        ['get_theme', {}],
        ['get_profile', {}],
        ['audit_screen', { path: 'src' }],
      ];
      const { replies, stderr } = await converse(
        [
          ...handshake,
          ...calls.map(([name, args], index) => ({
            id: index + 2,
            method: 'tools/call',
            params: { name, arguments: args },
          })),
        ],
        { env: { SWIPEUI_REGISTRY_URL: registry.url }, cwd: fixtureApp() },
      );
      calls.forEach(([name], index) => {
        const result = tool(replies, index + 2);
        expect(result?.isError, `${name}: ${JSON.stringify(result)}`).toBeFalsy();
        expect(result?.content[0]?.text.length, name).toBeGreaterThan(0);
      });
      expect(tool(replies, 2)?.content[0]?.text).toContain('switch');
      expect(tool(replies, 10)?.content[0]?.text).toMatch(/swipeui-first/);
      expect(stderr).toBe('');
    } finally {
      await registry.stop();
    }
  });

  it('serves the installed skill byte for byte, entry point first', async () => {
    const version = readSkillVersion(skillRoot);
    const { replies, stderr } = await converse([
      ...handshake,
      call(2, {}),
      call(3, { file: 'house-style' }),
      call(4, { file: 'references/learn.md' }),
    ]);
    expect(tool(replies, 2)?.content.map((block) => block.text)).toEqual([
      `swipeui-design ${version} · SKILL.md`,
      readFileSync(path.join(skillRoot, 'SKILL.md'), 'utf8'),
    ]);
    expect(tool(replies, 3)?.content[1]?.text).toBe(
      readFileSync(path.join(skillRoot, 'references/house-style.md'), 'utf8'),
    );
    expect(tool(replies, 4)?.content[1]?.text).toBe(
      readFileSync(path.join(skillRoot, 'references/learn.md'), 'utf8'),
    );
    expect(stderr).toBe('');
  });

  it('answers a Pro skill with its install command, and an unknown one with an error', async () => {
    const { replies } = await converse([
      ...handshake,
      call(2, { skill: 'app-builder' }),
      call(3, { skill: 'nope' }),
    ]);
    expect(tool(replies, 2)?.isError).toBeFalsy();
    expect(tool(replies, 2)?.content[0]?.text).toContain(
      'npx @swipeui/cli skills add swipeui-app-builder',
    );
    expect(tool(replies, 3)?.isError).toBe(true);
  });

  it('answers traversal, internal paths and bad input with an error result, never content', async () => {
    const attempts = [
      { file: '../../package.json' },
      { file: '/etc/passwd' },
      { file: 'docs/notes/plan.md' },
      { file: 'src/components/private/source.tsx' },
      { file: 42 },
    ];
    const { replies } = await converse([
      ...handshake,
      ...attempts.map((args, index) => call(index + 2, args)),
    ]);
    attempts.forEach((_args, index) => {
      const result = tool(replies, index + 2);
      expect(result?.isError, JSON.stringify(reply(replies, index + 2))).toBe(true);
      const text = result?.content.map((block) => block.text).join('\n') ?? '';
      expect(text).not.toMatch(/"name": "@swipeui|root:|# Plan|swipeui:/);
    });
    expect(tool(replies, 2)?.content[0]?.text).toContain(
      `Available: ${SKILL_FILE_NAMES.join(', ')}`,
    );
  });

  it('refuses a tool that does not exist', async () => {
    const { replies } = await converse([
      ...handshake,
      { id: 2, method: 'tools/call', params: { name: 'write_file', arguments: {} } },
    ]);
    const answer = reply(replies, 2);
    expect(answer?.error ?? (answer?.result as ToolReply | undefined)?.isError).toBeTruthy();
  });

  it('writes only protocol messages to stdout', async () => {
    const { stdout } = await converse([...handshake, call(2, {})]);
    for (const line of stdout.split('\n').filter(Boolean)) {
      expect(JSON.parse(line)).toMatchObject({ jsonrpc: '2.0' });
    }
  });
});

describe('the command line', () => {
  it('prints help and the version without starting a server', () => {
    const help = spawnSync(process.execPath, [entry, '--help'], { encoding: 'utf8' });
    expect(help.status).toBe(0);
    expect(help.stdout).toMatch(/get_skill/);
    expect(help.stdout).toMatch(/No telemetry/);
    const version = spawnSync(process.execPath, [entry, '--version'], { encoding: 'utf8' });
    expect(version.stdout.trim()).toBe(SERVER_VERSION);
  });

  it('has the same version as the package', () => {
    const manifest = JSON.parse(readFileSync(path.join(here, '../package.json'), 'utf8')) as {
      version: string;
    };
    expect(SERVER_VERSION).toBe(manifest.version);
  });
});
