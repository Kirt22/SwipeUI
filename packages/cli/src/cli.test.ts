import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { run } from './cli.ts';
import {
  aliasTsconfig,
  barePackage,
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

async function cli(cwd: string, argv: string[], requests: string[] = []) {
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
    fetch: registryFetch(requests),
  });
  return { code, out, err, json: () => JSON.parse(out) as Record<string, unknown> };
}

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

  it('reports unknown items and bad flags', async () => {
    const dir = await project({ 'package.json': expoPackage, 'components.json': '{}' });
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
