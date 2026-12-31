import { describe, expect, it } from 'vitest';
import { catalogue, items } from './test/fixtures.ts';
import { CliError } from './errors.ts';
import { formatCommand, installCommands } from './install.ts';
import {
  isOlderVersion,
  itemNotes,
  parseItemArgument,
  planDependencies,
  planItemFiles,
  resolveItems,
  rewriteItemImports,
  skippedNotes,
} from './items.ts';

const fetchItem = async (name: string) => {
  const item = items[name];
  if (!item) throw new Error(`unexpected fetch of ${name}`);
  return item;
};

describe('resolveItems', () => {
  it('fetches requested items first, then each registry dependency once', async () => {
    const fetched: string[] = [];
    const resolved = await resolveItems(['button'], catalogue, async (name) => {
      fetched.push(name);
      return fetchItem(name);
    });
    expect(resolved.map((item) => item.name)).toEqual(['button', 'cn', 'text']);
    expect(fetched).toEqual(['button', 'cn', 'text']);
  });

  it('suggests close names for unknown items', async () => {
    const error = await resolveItems(['butto'], catalogue, fetchItem).catch(
      (thrown: unknown) => thrown,
    );
    expect(error).toBeInstanceOf(CliError);
    expect((error as CliError).fix).toContain('Did you mean button?');
  });

  it('accepts namespaced names and rejects others', () => {
    expect(parseItemArgument('@swipeui/button')).toBe('button');
    expect(parseItemArgument('@swipeui-pro/tab-bar-glass')).toBe('tab-bar-glass');
    expect(() => parseItemArgument('@acme/button')).toThrow(CliError);
    expect(() => parseItemArgument('Button')).toThrow('Names are kebab-case');
  });
});

describe('rewriteItemImports', () => {
  const source =
    "import { cn } from '@/components/swipeui/lib/cn';\nimport { View } from 'react-native';\n";

  it('uses the project’s alias', () => {
    expect(
      rewriteItemImports(source, 'components/swipeui/ui/button.tsx', {
        importStyle: 'alias',
        alias: { prefix: '~/', dir: '' },
      }),
    ).toContain("from '~/components/swipeui/lib/cn'");
  });

  it('writes relative imports when Metro can’t resolve aliases', () => {
    const out = rewriteItemImports(source, 'components/swipeui/ui/button.tsx', {
      importStyle: 'relative',
      alias: undefined,
    });
    expect(out).toContain("from '../lib/cn'");
    expect(out).toContain("from 'react-native'");
    expect(
      rewriteItemImports(
        "import { Text } from '@/components/swipeui/ui/text';",
        'components/swipeui/ui/button.tsx',
        { importStyle: 'relative', alias: undefined },
      ),
    ).toContain("from './text'");
  });
});

describe('planItemFiles', () => {
  const project = { importStyle: 'relative' as const, alias: undefined, baseDir: 'src' };
  const button = items.button;
  if (!button) throw new Error('fixture');
  const [first] = planItemFiles([button], project, new Map(), { overwrite: false });

  it('creates new files with the stamp kept on the first line', () => {
    expect(first).toMatchObject({
      path: 'src/components/swipeui/ui/button.tsx',
      action: 'create',
      detail: 'button@1.0.0',
    });
    expect(first?.content?.startsWith('// swipeui:button@1.0.0\n')).toBe(true);
  });

  it('reports identical files as up to date and skips edited ones unless overwriting', () => {
    const same = new Map([[first?.path ?? '', first?.content ?? '']]);
    expect(planItemFiles([button], project, same, { overwrite: false })[0]?.action).toBe(
      'unchanged',
    );
    const edited = new Map([[first?.path ?? '', `${first?.content ?? ''}// my change\n`]]);
    const [skipped] = planItemFiles([button], project, edited, { overwrite: false });
    expect(skipped?.action).toBe('skip');
    expect(skipped?.detail).toContain('--overwrite');
    expect(skipped?.content).toBeUndefined();
    expect(skipped?.outdated).toBeUndefined();
    expect(skippedNotes(planItemFiles([button], project, edited, { overwrite: false }))).toEqual([
      '1 file was left as it was because it differs from the registry. Use --overwrite to replace it.',
    ]);
    expect(planItemFiles([button], project, edited, { overwrite: true })[0]?.action).toBe('update');
  });

  it('names the items that are an older version here, with the command that updates them', () => {
    const older = (first?.content ?? '').replace('button@1.0.0', 'button@0.9.12');
    const changes = planItemFiles([button], project, new Map([[first?.path ?? '', older]]), {
      overwrite: false,
    });
    expect(changes[0]?.outdated).toEqual({ name: 'button', installed: '0.9.12', latest: '1.0.0' });
    expect(skippedNotes(changes)[1]).toBe(
      'Older versions here: button 0.9.12 (1.0.0 is out). What you add may need the newer ones. To update, which replaces any edits: npx @swipeui/cli add button --overwrite',
    );
    expect(isOlderVersion('1.10.0', '1.9.3')).toBe(false);
    expect(isOlderVersion('1.9.3', '1.10.0')).toBe(true);
  });
});

describe('dependencies', () => {
  const resolved = ['button', 'cn', 'text']
    .map((name) => items[name])
    .filter((item) => item !== undefined);

  it('installs only what is missing, once, with Expo’s installer in Expo projects', () => {
    const plan = planDependencies(resolved, { clsx: '2.1.1' }, ['uniwind']);
    expect(plan.dependencies).toEqual([
      'uniwind',
      'expo-haptics',
      'class-variance-authority@^0.7.1',
      'tailwind-merge@^3.7.0',
    ]);
    const [command] = installCommands(
      { dependencies: { expo: '~58.0.0' }, packageManager: 'pnpm' },
      plan,
    );
    expect(command && formatCommand(command)).toBe(
      'npx expo install uniwind expo-haptics class-variance-authority@^0.7.1 tailwind-merge@^3.7.0',
    );
    const [bare] = installCommands(
      { dependencies: {}, packageManager: 'yarn' },
      { dependencies: ['clsx'], devDependencies: ['x'] },
    );
    expect(bare && formatCommand(bare)).toBe('yarn add clsx');
    expect(
      installCommands(
        { dependencies: {}, packageManager: 'npm' },
        { dependencies: [], devDependencies: ['x'] },
      ).map(formatCommand),
    ).toEqual(['npm install --save-dev x']);
  });

  it('notes items that need a development build and new native packages', () => {
    const plan = planDependencies(resolved, {});
    const expo = { kind: 'expo', dependencies: { expo: '~58.0.16' }, expoSdk: 58 } as const;
    const bare = { kind: 'bare', dependencies: { expo: '~58.0.16' }, expoSdk: 58 } as const;
    expect(itemNotes(resolved, plan, expo, true)).toEqual([
      'button needs a development build; it doesn’t run in Expo Go.',
      'New native package (expo-haptics): if you use a development build, rebuild it (npx expo run:ios, npx expo run:android).',
    ]);
    const installed = planDependencies(resolved, {
      'expo-haptics': '1',
      'class-variance-authority': '1',
    });
    expect(itemNotes(resolved, installed, expo, true)).toEqual([
      'button needs a development build; it doesn’t run in Expo Go.',
    ]);
    expect(itemNotes(resolved, plan, bare, true)).toEqual([
      'New native package (expo-haptics): run pod install in ios/, then rebuild the app.',
    ]);
  });

  it('names the items that need a newer Expo SDK than the project has', () => {
    const [button] = resolved;
    if (!button) throw new Error('fixture item is missing');
    const newer = { ...button, meta: { ...button.meta, minExpoSdk: 58, needsDevBuild: false } };
    const notes = (expoSdk: number | undefined) =>
      itemNotes(
        [newer],
        { dependencies: [], devDependencies: [] },
        { kind: 'expo', dependencies: {}, expoSdk },
        true,
      );
    expect(notes(57)).toEqual([
      'button needs Expo SDK 58 or later, and this project is on SDK 57. Upgrade Expo first: it wasn’t made for SDK 57.',
    ]);
    expect(notes(58)).toEqual([]);
    expect(notes(undefined)).toEqual([]);
  });

  it('tells a bare app what the new packages need: the Babel plugin and Expo modules', () => {
    const plan = {
      dependencies: ['react-native-reanimated', 'react-native-worklets', 'expo-haptics'],
      devDependencies: [],
    };
    const notes = itemNotes(
      [],
      plan,
      { kind: 'bare', dependencies: {}, expoSdk: undefined },
      false,
    );
    expect(notes).toEqual([
      expect.stringContaining('run pod install in ios/'),
      expect.stringContaining("add 'react-native-worklets/plugin' as the last entry"),
      "expo-haptics needs Expo modules, which this app doesn't have: npx install-expo-modules@latest",
    ]);
  });
});
