import { lstat, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { PRO_SKILLS, SKILL_CATALOGUE } from '@repo/registry-core';
import type { SkillEntry } from '@repo/registry-core';
import { run } from './cli.ts';
import { replaceSkillFolder, skillFile, skillVersion } from './io/skill-folders.ts';

const KEY = 'test-licence-key';
const DESIGN = '.claude/skills/swipeui-design';
/** How the note begins: the first three Pro skills of the list, whatever they are. */
const FIRST_THREE = PRO_SKILLS.slice(0, 3)
  .map(({ title }) => title)
  .join(', ');

const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function project(files: Record<string, string> = {}) {
  const dir = await mkdtemp(path.join(tmpdir(), 'swipeui-skills-'));
  dirs.push(dir);
  for (const [file, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
    await writeFile(path.join(dir, file), content);
  }
  return dir;
}

type BundleFile = { path: string; content: string };
type Registry = {
  version?: string;
  /** The skills the registry lists: all of them unless a test needs fewer. */
  listed?: readonly SkillEntry[];
  /** Extra files, by skill name. */
  extra?: Record<string, BundleFile[]>;
  /** What the Pro endpoint answers instead of a skill. */
  refusal?: { status: number; message: string };
};

const skillMd = (name: string, version: string) =>
  `---\nname: ${name}\nmetadata:\n  version: '${version}'\n---\n\n# ${name}\n`;

/** The skills part of a registry. The Pro endpoint checks the key, like the real one. */
function skillsFetch(
  { version = '1.1.0', listed = SKILL_CATALOGUE, extra = {}, refusal }: Registry,
  requests: string[],
) {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  const bundle = (name: string, tier: string) => ({
    name,
    tier,
    version,
    files: [
      { path: 'SKILL.md', content: skillMd(name, version) },
      { path: 'references/guide.md', content: `Guide to ${name} ${version}\n` },
      ...(extra[name] ?? []),
    ],
  });
  const fake: typeof fetch = async (input, init) => {
    const { pathname } = new URL(String(input));
    requests.push(pathname);
    const authorization = new Headers(init?.headers).get('authorization');
    if (pathname === '/r/skills/index.json')
      return json({ skills: listed.map((skill) => ({ ...skill, version })) });
    const [, area, name] =
      /^\/(r\/skills|api\/skills\/pro)\/([a-z-]+?)(?:\.json)?$/.exec(pathname) ?? [];
    const tier = area === 'r/skills' ? 'free' : 'pro';
    if (!SKILL_CATALOGUE.some((skill) => skill.name === name && skill.tier === tier) || !name)
      return json({ error: 'not-found' }, 404);
    if (tier === 'free' && authorization !== null) throw new Error('A free skill got the key.');
    if (tier === 'pro' && refusal)
      return json({ error: 'refused', message: refusal.message }, refusal.status);
    if (tier === 'pro' && authorization !== `Bearer ${KEY}`)
      return json({ error: 'unauthorized', message: 'No key.' }, 401);
    return json(bundle(name, tier));
  };
  return fake;
}

async function cli(
  cwd: string,
  argv: string[],
  { key, requests = [], ...registry }: Registry & { key?: string; requests?: string[] } = {},
) {
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  let out = '';
  let err = '';
  stdout.on('data', (chunk: Buffer) => (out += chunk.toString()));
  stderr.on('data', (chunk: Buffer) => (err += chunk.toString()));
  const code = await run(argv, {
    cwd,
    env: {
      SWIPEUI_REGISTRY_URL: 'http://registry.test',
      ...(key ? { SWIPEUI_LICENSE_KEY: key } : {}),
    },
    stdin: new PassThrough(),
    stdout,
    stderr,
    fetch: skillsFetch(registry, requests),
  });
  // Whatever a test runs, the key is never printed.
  expect(out + err).not.toContain(KEY);
  return { code, out, err, json: () => JSON.parse(out) as Record<string, unknown> };
}

const read = (dir: string, file: string) => readFile(path.join(dir, file), 'utf8');

/** Every file under `dir`, so "nothing was written" also covers leftovers. */
async function tree(dir: string) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => !entry.isDirectory())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .sort();
}

const names = (tier?: 'free' | 'pro') =>
  SKILL_CATALOGUE.filter((skill) => !tier || skill.tier === tier).map((skill) => skill.name);

describe('skills list', () => {
  it('shows every skill with its tier, version and what is installed here', async () => {
    const dir = await project({
      [`${DESIGN}/SKILL.md`]: skillMd('swipeui-design', '1.0.9'),
      '.agents/skills/swipeui-architecture/SKILL.md': skillMd('swipeui-architecture', '1.1.0'),
      '.agents/skills/swipeui-select/SKILL.md': '# No version\n',
    });
    const result = await cli(dir, ['skills', 'list', '--json']);
    expect(result.code).toBe(0);
    const { items, nextSteps, command } = result.json() as {
      items: Record<string, unknown>[];
      nextSteps: string[];
      command: string;
    };
    expect(command).toBe('skills list');
    expect(items.map((item) => item.name)).toEqual(names());
    expect(items[0]).toMatchObject({
      tier: 'free',
      version: '1.1.0',
      installed: [{ path: DESIGN, version: '1.0.9' }],
      updateAvailable: true,
    });
    expect(items[1]).toMatchObject({ updateAvailable: false, installed: [{ version: '1.1.0' }] });
    const item = (name: string) => items.find((entry) => entry.name === name);
    expect(item('swipeui-select')).toMatchObject({
      updateAvailable: false,
      installed: [{ version: null }],
    });
    expect(item('swipeui-guide')).toMatchObject({
      tier: 'pro',
      installed: [],
      updateAvailable: false,
    });
    expect(nextSteps).toEqual(['Update: npx @swipeui/cli skills add swipeui-design --overwrite']);

    const { out } = await cli(dir, ['skills', 'list']);
    expect(out).toMatch(/swipeui-design +1\.1\.0 +Free +update available \(1\.0\.9 installed\)/);
    expect(out).toMatch(/swipeui-architecture +1\.1\.0 +Free +installed/);
    expect(out).toMatch(/swipeui-migrate +1\.1\.0 +Pro +not installed/);
  });

  it('says how to install when none is here yet', async () => {
    const dir = await project({});
    expect((await cli(dir, ['skills', 'list', '--json'])).json().nextSteps).toEqual([
      'Install: npx @swipeui/cli skills add',
    ]);
    await cli(dir, ['skills', 'add']);
    expect((await cli(dir, ['skills', 'list', '--json'])).json().nextSteps).toEqual([]);
  });
});

describe('skills add', () => {
  it('installs the free skills without a key, in both folders, and names the Pro ones', async () => {
    const dir = await project();
    const requests: string[] = [];
    const result = await cli(dir, ['skills', 'add', '--json'], { requests });
    expect(result.code).toBe(0);
    expect(requests).toEqual([
      '/r/skills/index.json',
      ...names('free').map((name) => `/r/skills/${name}.json`),
    ]);
    expect(await tree(dir)).toEqual(
      ['.agents/skills', '.claude/skills']
        .flatMap((root) =>
          names('free').flatMap((name) => [
            `${root}/${name}/SKILL.md`,
            `${root}/${name}/references/guide.md`,
          ]),
        )
        .sort(),
    );
    expect(await read(dir, `${DESIGN}/SKILL.md`)).toBe(skillMd('swipeui-design', '1.1.0'));
    expect(result.json()).toMatchObject({
      ok: true,
      command: 'skills add',
      dryRun: false,
      items: names('free').map((name) => ({ name, tier: 'free', version: '1.1.0' })),
      removed: [],
    });
    expect(result.json().files).toContainEqual({ path: `${DESIGN}/SKILL.md`, action: 'create' });
    const notes = result.json().notes as string[];
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain(
      `${PRO_SKILLS.length} more skills come with SwipeUI Pro: ${FIRST_THREE} and ${PRO_SKILLS.length - 3} others. See https://swipeui.app/pricing`,
    );
  });

  it.each([
    [3, `${FIRST_THREE}. See`],
    [4, `${FIRST_THREE} and 1 other. See`],
  ])('names the Pro skills in the note when there are %i', async (amount, titles) => {
    const listed = SKILL_CATALOGUE.slice(0, 2 + amount);
    const result = await cli(await project(), ['skills', 'add', '--json'], { listed });
    expect((result.json().notes as string[])[0]).toContain(titles);
  });

  it('installs every skill with a key, and says once that Pro skills stay private', async () => {
    const dir = await project();
    const result = await cli(dir, ['skills', 'add'], { key: KEY });
    expect(result.code).toBe(0);
    expect(await readdir(path.join(dir, '.claude/skills'))).toEqual([...names()].sort());
    expect(await readdir(path.join(dir, '.agents/skills'))).toEqual([...names()].sort());
    expect(result.out.match(/keep them out of public repositories/g)).toHaveLength(1);
    expect(result.out).not.toContain('/pricing');
    expect(result.out).toContain('Ask your agent "where do I start?"');
    expect(result.out).toContain('.claude/skills/swipeui-guide/INSTRUCTIONS.md');

    const again = await cli(dir, ['skills', 'add'], { key: KEY });
    expect(again.out).toContain('up to date');
    expect(again.out).not.toContain('public repositories');
    expect(again.out).not.toContain('where do I start?');
  });

  it('reads the key from .env.local', async () => {
    const dir = await project({ '.env.local': `SWIPEUI_LICENSE_KEY=${KEY}\n` });
    const result = await cli(dir, ['skills', 'add', 'swipeui-select', '--json']);
    expect(result.code).toBe(0);
    expect(await read(dir, '.claude/skills/swipeui-select/SKILL.md')).toContain('swipeui-select');
    // The guide wasn't asked for, so nothing sends the reader to it.
    expect(result.json().nextSteps).toEqual([]);
  });

  it('explains a Pro skill without a key, and installs nothing', async () => {
    const dir = await project();
    const argv = ['skills', 'add', 'swipeui-design', 'swipeui-select'];
    const result = await cli(dir, argv);
    expect(result.code).toBe(1);
    expect(result.err).toContain('swipeui-select is a Pro skill');
    expect(result.err).toContain('SWIPEUI_LICENSE_KEY');
    expect(result.err).toContain('https://swipeui.app/account');
    expect(result.err).toContain('https://swipeui.app/pricing');
    expect((await cli(dir, [...argv, '--json'])).json()).toMatchObject({
      ok: false,
      error: { code: 'unauthorized' },
    });
    expect(await tree(dir)).toEqual([]);
  });

  it('lists the real names for one that does not exist', async () => {
    const dir = await project();
    const result = await cli(dir, ['skills', 'add', 'swipeui-desing', '--json']);
    expect(result.code).toBe(1);
    const { error } = result.json() as { error: { code: string; message: string } };
    expect(error.code).toBe('not-found');
    expect(error.message).toContain('"swipeui-desing" isn\'t a SwipeUI skill');
    for (const name of names()) expect(error.message).toContain(name);
  });

  it.each([
    [401, 'unauthorized', 'Licence key missing or invalid.'],
    [403, 'forbidden', 'Your plan ended on 1 December 2026.'],
    [429, 'rate-limited', 'Too many requests for this key today.'],
  ])("shows the server's message for %i and writes nothing", async (status, code, message) => {
    const dir = await project();
    const result = await cli(dir, ['skills', 'add', '--json'], {
      key: KEY,
      refusal: { status, message: `${message} (${KEY})` },
    });
    expect(result.code).toBe(1);
    expect(result.json()).toMatchObject({
      error: { code, message: `${message} ([licence key])` },
    });
    expect(await tree(dir)).toEqual([]);
  });

  it.each(['../x.md', '/etc/x.md', 'a\\b.md', 'a/../../x.md', '.hidden.md', 'C:/x.md'])(
    'writes nothing when any bundle holds the path %s',
    async (bad) => {
      const dir = await project();
      const result = await cli(dir, ['skills', 'add', '--json'], {
        extra: { 'swipeui-architecture': [{ path: bad, content: 'bad' }] },
      });
      expect(result.code).toBe(1);
      expect(result.json()).toMatchObject({ error: { code: 'invalid-response' } });
      expect(await tree(dir)).toEqual([]);
    },
  );

  it('leaves an edited skill alone, and replaces it with --overwrite', async () => {
    const dir = await project();
    await cli(dir, ['skills', 'add', 'swipeui-design']);
    await writeFile(path.join(dir, DESIGN, 'SKILL.md'), 'My edit\n');
    await writeFile(path.join(dir, DESIGN, 'references/old.md'), 'Old\n');

    const kept = await cli(dir, ['skills', 'add', 'swipeui-design', '--json']);
    expect(kept.code).toBe(0);
    expect(kept.json().files).toContainEqual({ path: `${DESIGN}/SKILL.md`, action: 'skip' });
    expect(kept.json().files).toContainEqual({
      path: '.agents/skills/swipeui-design/SKILL.md',
      action: 'unchanged',
    });
    expect((kept.json().notes as string[])[0]).toMatch(/^1 skill folder was left as it was/);
    expect(await read(dir, `${DESIGN}/SKILL.md`)).toBe('My edit\n');

    const argv = ['skills', 'add', 'swipeui-design', '--overwrite', '--json'];
    const dry = await cli(dir, [...argv, '--dry-run']);
    expect((dry.json().notes as string[])[0]).toContain('Would remove 1 file');
    expect(await read(dir, `${DESIGN}/references/old.md`)).toBe('Old\n');

    const replaced = await cli(dir, argv);
    expect(replaced.json()).toMatchObject({ removed: [`${DESIGN}/references/old.md`] });
    expect(replaced.json().files).toContainEqual({ path: `${DESIGN}/SKILL.md`, action: 'update' });
    expect(await tree(path.join(dir, DESIGN))).toEqual(['SKILL.md', 'references/guide.md']);
    expect(await read(dir, `${DESIGN}/SKILL.md`)).toBe(skillMd('swipeui-design', '1.1.0'));
    expect(await readdir(path.join(dir, '.claude/skills'))).toEqual(['swipeui-design']);
  });

  it('names both versions when the one here is older', async () => {
    const dir = await project();
    await cli(dir, ['skills', 'add', 'swipeui-design'], { version: '1.0.0' });
    const result = await cli(dir, ['skills', 'add', 'swipeui-design']);
    expect(result.out).toContain('1.0.0 here, 1.1.0 available');
  });

  it('writes nothing on a dry run', async () => {
    const dir = await project();
    const result = await cli(dir, ['skills', 'add', '--dry-run'], { key: KEY });
    expect(result.code).toBe(0);
    expect(result.out).toContain(`+ ${DESIGN}`);
    expect(result.out).toContain('Dry run: nothing was written.');
    expect(await tree(dir)).toEqual([]);
  });

  it('writes to one folder with --dir', async () => {
    const dir = await project();
    const result = await cli(dir, ['skills', 'add', 'swipeui-design', '--dir', 'my/skills']);
    expect(result.code).toBe(0);
    expect(await tree(dir)).toEqual([
      'my/skills/swipeui-design/SKILL.md',
      'my/skills/swipeui-design/references/guide.md',
    ]);
    const listed = await cli(dir, ['skills', 'list', '--dir', 'my/skills', '--json']);
    expect((listed.json().items as unknown[])[0]).toMatchObject({
      installed: [{ path: 'my/skills/swipeui-design', version: '1.1.0' }],
    });
  });

  it('replaces a linked skill folder with real files, never writing through the link', async () => {
    const dir = await project({ 'elsewhere/SKILL.md': 'Mine\n' });
    await mkdir(path.join(dir, '.claude/skills'), { recursive: true });
    await symlink(path.join(dir, 'elsewhere'), path.join(dir, DESIGN), 'dir');
    await cli(dir, ['skills', 'add', 'swipeui-design']);
    expect(await read(dir, `${DESIGN}/SKILL.md`)).toBe('Mine\n');
    const result = await cli(dir, ['skills', 'add', 'swipeui-design', '--overwrite', '--json']);
    expect(result.json().removed).toEqual([]);
    expect((await lstat(path.join(dir, DESIGN))).isDirectory()).toBe(true);
    expect(await read(dir, 'elsewhere/SKILL.md')).toBe('Mine\n');
  });

  it('writes once when one skills folder links to the other', async () => {
    const dir = await project();
    await mkdir(path.join(dir, '.agents/skills'), { recursive: true });
    await mkdir(path.join(dir, '.claude'));
    await symlink(path.join(dir, '.agents/skills'), path.join(dir, '.claude/skills'), 'dir');
    const result = await cli(dir, ['skills', 'add', 'swipeui-design', '--json']);
    expect(result.json().files as unknown[]).toHaveLength(2);
    expect(await read(dir, '.agents/skills/swipeui-design/SKILL.md')).toContain('swipeui-design');
  });

  it('explains wrong arguments and a missing folder', async () => {
    const dir = await project();
    for (const argv of [
      ['skills'],
      ['skills', 'remove', 'swipeui-design'],
      ['skills', 'list', 'swipeui-design'],
      ['skills', 'add', '--dir', ''],
      ['list', '--dir', 'x'],
    ])
      expect((await cli(dir, [...argv, '--json'])).json()).toMatchObject({
        ok: false,
        error: { code: 'usage' },
      });
    expect((await cli(dir, ['skills', 'add', '--cwd', 'nope', '--json'])).json()).toMatchObject({
      error: { code: 'no-project' },
    });
    expect(await tree(dir)).toEqual([]);
  });
});

describe('skill folders', () => {
  it('refuses a path outside the folder on its own, whatever the response check allowed', () => {
    const folder = path.resolve('/skills/swipeui-design');
    expect(skillFile(folder, 'references/a.md')).toBe(path.join(folder, 'references/a.md'));
    for (const bad of ['../x.md', '/etc/x.md', 'a\\b.md', './a.md', 'a/./b.md', ''])
      expect(() => skillFile(folder, bad)).toThrow(/outside its skill folder/);
  });

  it('keeps the old folder when a file cannot be written', async () => {
    const dir = await project({ 'swipeui-design/SKILL.md': 'Old\n' });
    await expect(
      replaceSkillFolder(path.join(dir, 'swipeui-design'), [
        { path: 'SKILL.md', content: 'New\n' },
        { path: '../x.md', content: 'bad' },
      ]),
    ).rejects.toThrow();
    expect(await tree(dir)).toEqual(['swipeui-design/SKILL.md']);
    expect(await read(dir, 'swipeui-design/SKILL.md')).toBe('Old\n');
  });

  it("reads only the metadata's version", () => {
    expect(skillVersion(skillMd('x', '0.8.4'))).toBe('0.8.4');
    expect(skillVersion(skillMd('x', '0.8.4').replaceAll('\n', '\r\n'))).toBe('0.8.4');
    expect(skillVersion('---\nversion: 1.0.0\n---\n')).toBeUndefined();
    expect(skillVersion("# Title\n\nmetadata:\n  version: '1.0.0'\n")).toBeUndefined();
  });
});
