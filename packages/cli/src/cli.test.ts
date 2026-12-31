import { access, glob, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { addStamp } from '@repo/registry-core';
import { afterEach, describe, expect, it } from 'vitest';
import { run } from './cli.ts';
import {
  aliasTsconfig,
  barePackage,
  catalogue,
  expoPackage,
  registryFetch,
} from '@repo/project-core/test/fixtures';

const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function project(files: Record<string, string>) {
  const dir = await mkdtemp(path.join(tmpdir(), 'swipeui-cli-'));
  dirs.push(dir);
  // A lockfile stops package-manager detection from walking above the temp folder.
  await writeFile(path.join(dir, 'pnpm-lock.yaml'), '');
  for (const [file, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
    await writeFile(path.join(dir, file), content);
  }
  return dir;
}

async function cli(
  cwd: string,
  argv: string[],
  requests: string[] = [],
  fetch = registryFetch(requests),
) {
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  let out = '';
  let err = '';
  stdout.on('data', (chunk: Buffer) => (out += chunk.toString()));
  stderr.on('data', (chunk: Buffer) => (err += chunk.toString()));
  const code = await run(argv, {
    cwd,
    env: { SWIPEUI_REGISTRY_URL: 'http://registry.test' },
    stdin: new PassThrough(),
    stdout,
    stderr,
    fetch,
  });
  return { code, out, err, json: () => JSON.parse(out) as Record<string, unknown> };
}

/** A components.json with our registry, as `init` writes it. */
const components = JSON.stringify({
  registries: { '@swipeui': 'http://registry.test/r/{name}.json' },
});

const read = (dir: string, file: string) => readFile(path.join(dir, file), 'utf8');

describe('init and add in an Expo Router app', () => {
  it('sets the project up, adds items with alias imports, and is idempotent', async () => {
    const dir = await project({
      'package.json': expoPackage,
      'tsconfig.json': aliasTsconfig,
      'src/app/_layout.tsx': "import { Stack } from 'expo-router';\nexport default Stack;\n",
      '.gitignore': 'node_modules/\n',
    });

    const init = await cli(dir, ['init', '--yes', '--skip-install', '--json']);
    expect(init.code).toBe(0);
    const result = init.json();
    expect(result).toMatchObject({
      ok: true,
      command: 'init',
      dryRun: false,
      theme: { source: 'none' },
    });
    expect(result.files).toEqual([
      { path: 'components.json', action: 'create' },
      { path: 'global.css', action: 'create' },
      { path: 'swipeui-theme.css', action: 'create' },
      { path: 'metro.config.js', action: 'create' },
      { path: 'src/app/_layout.tsx', action: 'update' },
      { path: 'src/components/swipeui/lib/cn.ts', action: 'create' },
      { path: '.gitignore', action: 'update' },
      { path: 'css.d.ts', action: 'create' },
    ]);
    expect(await read(dir, 'css.d.ts')).toContain("declare module '*.css';");
    // uniwind and tailwindcss are already installed in this fixture.
    expect(result.dependencies).toEqual({
      installed: ['clsx@^2.1.1', 'tailwind-merge@^3.7.0'],
      command: 'npx expo install clsx@^2.1.1 tailwind-merge@^3.7.0',
    });
    expect(result.nextSteps).toContain(
      'Install the dependencies: npx expo install clsx@^2.1.1 tailwind-merge@^3.7.0',
    );
    expect(await read(dir, 'src/app/_layout.tsx')).toMatch(/^import '\.\.\/\.\.\/global\.css';\n/);
    expect(await read(dir, 'metro.config.js')).toContain("cssEntryFile: './global.css'");
    expect(await read(dir, 'src/components/swipeui/lib/cn.ts')).toMatch(
      /^\/\/ swipeui:cn@1\.0\.0\n/,
    );
    const components = JSON.parse(await read(dir, 'components.json')) as {
      registries: Record<string, unknown>;
    };
    expect(components.registries['@swipeui']).toBe('http://registry.test/r/{name}.json');

    const again = await cli(dir, ['init', '--yes', '--skip-install', '--json']);
    expect(
      (again.json().files as { action: string }[]).every((file) => file.action === 'unchanged'),
    ).toBe(true);

    const requests: string[] = [];
    const add = await cli(dir, ['add', 'button', '--skip-install', '--json'], requests);
    expect(add.code).toBe(0);
    expect(requests).toEqual(['/r/index.json', '/r/button.json', '/r/cn.json', '/r/text.json']);
    expect(add.json().files).toEqual([
      { path: 'src/components/swipeui/ui/button.tsx', action: 'create' },
      { path: 'src/components/swipeui/lib/cn.ts', action: 'unchanged' },
      { path: 'src/components/swipeui/ui/text.tsx', action: 'create' },
    ]);
    expect(add.json().notes).toEqual([
      expect.stringContaining('button needs a development build'),
      expect.stringContaining('New native package (expo-haptics)'),
    ]);
    const button = await read(dir, 'src/components/swipeui/ui/button.tsx');
    expect(button).toMatch(/^\/\/ swipeui:button@1\.0\.0\n/);
    expect(button).toContain("from '@/components/swipeui/ui/text'");
  });
});

/** A stand-in for the project's own Uniwind: its generator writes the declarations it was asked for. */
function fakeUniwind(version: string, { fails = false } = {}) {
  return {
    'node_modules/uniwind/package.json': JSON.stringify({
      name: 'uniwind',
      version,
      bin: { uniwind: 'cli.mjs' },
    }),
    'node_modules/uniwind/cli.mjs': [
      "import { writeFileSync } from 'node:fs';",
      'const args = process.argv.slice(2);',
      fails ? 'process.exit(1);' : '',
      "const at = args.indexOf('--dts');",
      "writeFileSync(at === -1 ? 'uniwind-types.d.ts' : args[at + 1], `// uniwind ${args.join(' ')}\\n`);",
    ].join('\n'),
  };
}

describe("Uniwind's types before Metro's first start", () => {
  it("lists them, then writes them once with the project's own Uniwind", async () => {
    const dir = await project({ 'package.json': expoPackage, ...fakeUniwind('1.14.1') });
    const dry = await cli(dir, ['init', '--dry-run', '--json']);
    expect(dry.json().files).toContainEqual({ path: 'uniwind-types.d.ts', action: 'create' });
    await expect(read(dir, 'uniwind-types.d.ts')).rejects.toThrow();

    const init = await cli(dir, ['init', '--yes', '--skip-install', '--json']);
    expect(init.code).toBe(0);
    expect(init.json().files).toContainEqual({ path: 'uniwind-types.d.ts', action: 'create' });
    expect((init.json().nextSteps as string[]).join('\n')).not.toContain('generate-artifacts');
    expect(await read(dir, 'uniwind-types.d.ts')).toBe(
      '// uniwind generate-artifacts --css ./global.css\n',
    );

    // Metro rewrites the file when it starts; init never runs the generator over it.
    await writeFile(path.join(dir, 'uniwind-types.d.ts'), '// written by Metro\n');
    const again = await cli(dir, ['init', '--yes', '--skip-install', '--json']);
    expect(again.json().files).not.toContainEqual(
      expect.objectContaining({ path: 'uniwind-types.d.ts' }),
    );
    expect(await read(dir, 'uniwind-types.d.ts')).toBe('// written by Metro\n');
  });

  it('uses the Uniwind that Metro would load, such as a workspace root linked like pnpm', async () => {
    const stored = Object.entries(fakeUniwind('1.14.1')).map(([file, content]) => [
      file.replace('node_modules/', 'store/'),
      content,
    ]);
    const root = await project({
      'apps/app/package.json': expoPackage,
      ...Object.fromEntries(stored),
    });
    await mkdir(path.join(root, 'node_modules'));
    await symlink(path.join(root, 'store/uniwind'), path.join(root, 'node_modules/uniwind'), 'dir');
    const app = path.join(root, 'apps/app');
    const init = await cli(app, ['init', '--yes', '--skip-install', '--json']);
    expect(init.json().files).toContainEqual({ path: 'uniwind-types.d.ts', action: 'create' });
    expect(await read(app, 'uniwind-types.d.ts')).toBe(
      '// uniwind generate-artifacts --css ./global.css\n',
    );
  });

  it.each([
    ['Uniwind is not installed yet', {}, true],
    ['the generator fails', fakeUniwind('1.14.1', { fails: true }), true],
    ['Uniwind is older than 1.8, which has no generator', fakeUniwind('1.7.2'), false],
  ])('when %s, it leaves the file to Metro', async (_case, uniwind, step) => {
    const dir = await project({ 'package.json': expoPackage, ...uniwind });
    const init = await cli(dir, ['init', '--yes', '--skip-install', '--json']);
    expect(init.code).toBe(0);
    expect(init.json().files).not.toContainEqual(
      expect.objectContaining({ path: 'uniwind-types.d.ts' }),
    );
    const steps = init.json().nextSteps as string[];
    if (step)
      expect(steps).toContain(
        "Write Uniwind's types, so TypeScript knows className before Metro first starts: npx uniwind generate-artifacts --css ./global.css",
      );
    else expect(steps.join('\n')).not.toContain('generate-artifacts');
    await expect(read(dir, 'uniwind-types.d.ts')).rejects.toThrow();
  });
});

describe('a bare React Native app', () => {
  it('writes relative imports and wraps the React Native Metro config', async () => {
    const dir = await project({
      'package.json': barePackage,
      'tsconfig.json': '{ "extends": "@react-native/typescript-config" }',
      'metro.config.js':
        "const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');\nmodule.exports = mergeConfig(getDefaultConfig(__dirname), {});\n",
      'App.tsx': 'export default function App() { return null; }\n',
      'src/.keep': '',
    });
    const init = await cli(dir, ['init', '--yes', '--skip-install', '--json']);
    expect(init.code).toBe(0);
    expect(await read(dir, 'metro.config.js')).toContain(
      'module.exports = withUniwindConfig(mergeConfig(getDefaultConfig(__dirname), {}), {',
    );
    expect(await read(dir, 'App.tsx')).toMatch(/^import '\.\/global\.css';\n/);

    expect((await cli(dir, ['add', 'text', '--skip-install', '--json'])).code).toBe(0);
    expect(await read(dir, 'src/components/swipeui/ui/text.tsx')).toContain("from '../lib/cn'");
  });
});

describe('dry runs, errors, list and doctor', () => {
  it('writes nothing on a dry run', async () => {
    const dir = await project({ 'package.json': expoPackage });
    const result = await cli(dir, ['init', '--dry-run', '--json']);
    expect(result.json()).toMatchObject({ ok: true, dryRun: true });
    await expect(read(dir, 'components.json')).rejects.toThrow();
  });

  it('asks for init before add, and prints errors as JSON with a fix', async () => {
    const dir = await project({ 'package.json': expoPackage });
    const result = await cli(dir, ['add', 'button', '--json']);
    expect(result.code).toBe(1);
    expect(result.json()).toEqual({
      ok: false,
      command: 'add',
      error: {
        code: 'not-initialised',
        message: "This project isn't set up for SwipeUI yet.",
        fix: 'npx @swipeui/cli init',
      },
    });
  });

  it.each([
    ['set up for shadcn only', '{ "aliases": {} }', expoPackage, 'not-initialised'],
    ['with a broken components.json', '{', expoPackage, 'invalid-config'],
    [
      'on NativeWind, whatever its components.json holds',
      components,
      expoPackage.replace('"uniwind"', '"nativewind"'),
      'unsupported-styling',
    ],
  ])('add writes nothing in a project %s', async (_, config, manifest, code) => {
    const dir = await project({ 'package.json': manifest, 'components.json': config });
    const result = await cli(dir, ['add', 'button', '--skip-install', '--json']);
    expect(result.code).toBe(1);
    expect(result.json()).toMatchObject({ error: { code, fix: expect.any(String) as string } });
    await expect(read(dir, 'components/swipeui/ui/button.tsx')).rejects.toThrow();
    await expect(read(dir, 'src/components/swipeui/ui/button.tsx')).rejects.toThrow();
  });

  it.each([
    ['init', ['init', '--theme', 'neon']],
    ['theme add', ['theme', 'add', 'neon']],
  ])('%s points an unknown preset at the presets, not the items', async (_, argv) => {
    const dir = await project({ 'package.json': expoPackage });
    if (argv[0] === 'theme') await cli(dir, ['init', '--yes', '--skip-install']);
    expect((await cli(dir, [...argv, '--json'])).json()).toMatchObject({
      error: {
        code: 'not-found',
        message: '"neon" isn\'t a theme preset.',
        fix: 'Run `npx @swipeui/cli theme list` to see every preset.',
      },
    });
  });

  it('names the families when --family matches none', async () => {
    const dir = await project({});
    const result = await cli(dir, ['list', '--family', 'Components', '--json']);
    expect(result.json()).toMatchObject({ ok: true, items: [] });
    expect((result.json().nextSteps as string[])[0]).toMatch(/^Families: .*\bui\b/);
    expect((await cli(dir, ['list', '--family', 'ui', '--json'])).json().nextSteps).toEqual([]);
  });

  it('reports unknown items and bad flags', async () => {
    const dir = await project({ 'package.json': expoPackage, 'components.json': components });
    expect((await cli(dir, ['add', 'butto', '--json'])).json()).toMatchObject({
      error: { code: 'not-found' },
    });
    expect((await cli(dir, ['list', '--tier', 'gold', '--json'])).json()).toMatchObject({
      error: { code: 'usage' },
    });
    expect((await cli(dir, ['add', '--nope'])).code).toBe(1);
  });

  it('lists the catalogue', async () => {
    const dir = await project({});
    const result = await cli(dir, ['list', '--family', 'ui', '--json']);
    expect((result.json().items as { name: string }[]).map((item) => item.name)).toEqual([
      'text',
      'button',
    ]);
  });

  it('lists an item that was held back when this release was packed, and no unlisted one', async () => {
    const dir = await project({});
    const served = registryFetch([]);
    const later: typeof fetch = async (input, init) => {
      const response = await served(input, init);
      const index = (await response.json()) as { items: { name: string; family: string }[] };
      const button = index.items.find((item) => item.name === 'button');
      const items = ['button', 'island-toast', 'shop-core'].map((name) => ({ ...button, name }));
      return Response.json({ ...index, items });
    };
    const result = await cli(dir, ['list', '--json'], [], later);
    expect((result.json().items as { name: string }[]).map((item) => item.name)).toEqual([
      'button',
      'island-toast',
    ]);
  });

  it('exits 2 when doctor finds problems, and prints a readable report', async () => {
    const dir = await project({ 'package.json': expoPackage });
    const result = await cli(dir, ['doctor']);
    expect(result.code).toBe(2);
    expect(result.out).toContain('✖ components.json is missing.');
    expect(result.out).toContain('Fix: npx @swipeui/cli init');
    expect(result.out).toMatch(/\d+ problems?/);
  });
});

describe('theme commands', () => {
  it('installs a chosen base, lists presets, adds extras, preserves edits, removes them, and checks doctor', async () => {
    const dir = await project({
      'package.json': expoPackage,
      'src/app/_layout.tsx': 'export default function Layout() { return null; }',
    });
    expect((await cli(dir, ['init', '--theme', 'cinema', '--skip-install', '--json'])).code).toBe(
      0,
    );
    expect(await read(dir, 'swipeui-theme.css')).toContain('base=cinema');
    const listed = await cli(dir, ['theme', 'list', '--json']);
    expect(listed.json().items as unknown[]).toHaveLength(5);
    const added = await cli(dir, ['theme', 'add', 'ride', 'tempo', '--json']);
    expect(added.code).toBe(0);
    expect(await read(dir, 'metro.config.js')).toContain('ride-light');
    const before = await read(dir, 'swipeui-theme.css');
    expect((await cli(dir, ['theme', 'remove', 'ride', '--dry-run', '--json'])).code).toBe(0);
    expect(await read(dir, 'swipeui-theme.css')).toBe(before);
    expect((await cli(dir, ['theme', 'remove', 'ride', '--json'])).code).toBe(0);
    expect(await read(dir, 'swipeui-theme.css')).not.toContain('@variant ride-light');
    expect((await cli(dir, ['theme', 'remove', 'cinema', '--json'])).code).toBe(1);
    expect((await cli(dir, ['add', 'theme-ink', '--json'])).json()).toMatchObject({
      error: { code: 'usage', fix: 'npx @swipeui/cli theme add ink' },
    });
    const edited = (await read(dir, 'swipeui-theme.css')).replaceAll('#9f1239', '#663399');
    await writeFile(path.join(dir, 'swipeui-theme.css'), edited);
    expect((await cli(dir, ['theme', 'set', 'ink', '--json'])).code).toBe(0);
    expect(await read(dir, 'swipeui-theme.css')).toContain('#663399');
    expect((await cli(dir, ['theme', 'set', 'ink', '--overwrite', '--json'])).code).toBe(0);
    expect(await read(dir, 'swipeui-theme.css')).not.toContain('#663399');
    const manifest = JSON.parse(await read(dir, 'package.json')) as {
      dependencies: Record<string, string>;
    };
    manifest.dependencies.clsx = '2.1.1';
    manifest.dependencies['tailwind-merge'] = '3.7.0';
    await writeFile(path.join(dir, 'package.json'), JSON.stringify(manifest));
    const doctor = await cli(dir, ['doctor', '--json']);
    expect(doctor.json()).toMatchObject({ problems: 0 });
  });

  it('lists presets without requiring an app and leaves files untouched on fetch errors', async () => {
    const dir = await project({});
    expect((await cli(dir, ['theme', 'list', '--json'])).code).toBe(0);
    const app = await project({ 'package.json': expoPackage });
    expect((await cli(app, ['init', '--theme', 'missing', '--skip-install', '--json'])).code).toBe(
      1,
    );
    await expect(read(app, 'global.css')).rejects.toThrow();
    await expect(read(app, 'swipeui-theme.css')).rejects.toThrow();
  });
});

/**
 * The free items of this repository, with imports between items written as the registry serves them.
 * They come from each item's own `item.json`, or from one `registry.json` where there are none.
 */
async function sourceRegistry(): Promise<typeof fetch> {
  const root = path.resolve(import.meta.dirname, '../../..');
  type Source = {
    name: string;
    files?: { path: string; target: string; content?: string }[];
    meta: { version: string };
  };
  const items = new Map<string, Source>();
  const targets = new Map<string, string>();
  const bare = (file: string) => file.replace(/\.tsx?$/, '');
  const sources: Source[] = [];
  for await (const file of glob('registry/free/**/item.json', { cwd: root })) {
    sources.push(JSON.parse(await readFile(path.join(root, file), 'utf8')) as Source);
  }
  if (sources.length === 0) {
    const whole = await readFile(path.join(root, 'registry.json'), 'utf8');
    sources.push(...(JSON.parse(whole) as { items: Source[] }).items);
  }
  for (const item of sources) {
    items.set(item.name, item);
    for (const { path: from, target } of item.files ?? []) targets.set(bare(from), bare(target));
  }
  return async (input) => {
    const name = path.basename(new URL(String(input)).pathname, '.json');
    if (name === 'index') {
      const entries = [...items.values()].map((item) => ({
        ...catalogue.items[0],
        name: item.name,
        version: item.meta.version,
      }));
      return Response.json({ ...catalogue, items: entries });
    }
    const item = items.get(name);
    if (!item) return new Response('{}', { status: 404 });
    const files = (item.files ?? []).map(async (file) => {
      const source = await readFile(path.join(root, file.path), 'utf8');
      const content = source.replace(/(from ')(\.[^']+)'/g, (whole, from: string, to: string) => {
        const target = targets.get(path.posix.join(path.posix.dirname(file.path), to));
        return target ? `${from}@/${target}'` : whole;
      });
      return { ...file, content: addStamp(content, { name, version: item.meta.version }) };
    });
    return Response.json({ ...item, files: await Promise.all(files) });
  };
}

describe('a new file in an item the project already has', () => {
  it('is added beside the older file, so the part that imports it resolves', async () => {
    const tokensPath = 'src/components/swipeui/lib/tokens.ts';
    const tokens = addStamp(
      await readFile(
        path.resolve(import.meta.dirname, '../../../registry/free/lib/tokens/tokens.ts'),
        'utf8',
      ),
      { name: 'tokens', version: '1.3.0' },
    );
    const dir = await project({
      'package.json': expoPackage,
      'tsconfig.json': aliasTsconfig,
      'components.json': components,
      [tokensPath]: tokens,
    });
    const argv = ['add', 'theme-switch', '--skip-install', '--json'];
    const add = await cli(dir, argv, [], await sourceRegistry());
    expect(add.code, add.out).toBe(0);
    const files = add.json().files as { path: string; action: string }[];
    expect(files).toContainEqual(expect.objectContaining({ path: tokensPath, action: 'skip' }));
    expect(files).toContainEqual({
      path: 'src/components/swipeui/lib/reads-on.ts',
      action: 'create',
    });
    expect(await read(dir, tokensPath)).toBe(tokens);

    const part = await read(dir, 'src/components/swipeui/ui/theme-switch.tsx');
    const imports = [...part.matchAll(/from '@\/([^']+)'/g)].map((match) => match[1] ?? '');
    expect(imports).toContain('components/swipeui/lib/reads-on');
    for (const target of imports) {
      const found = ['ts', 'tsx'].map((end) => access(path.join(dir, `src/${target}.${end}`)));
      await expect(Promise.any(found), target).resolves.toBeUndefined();
    }
  });
});
