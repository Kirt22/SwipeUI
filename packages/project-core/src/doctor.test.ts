import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  aliasTsconfig,
  expoPackage,
  snapshot,
  uniwindMetro,
  presetFixture,
} from './test/fixtures.ts';
import {
  planThemeFile,
  readThemeFile,
  serializeTheme,
  variantNodes,
  writePreset,
} from './theme-file.ts';
import { runChecks } from './doctor.ts';
import type { Check } from './doctor.ts';
import { detectProject } from './project.ts';

const showcaseCss = readFileSync(
  fileURLToPath(new URL('./test/fixtures/showcase-global.css', import.meta.url)),
  'utf8',
);
const components = '{"registries":{"@swipeui":"https://registry.example/r/{name}.json"}}';
const themeFixture = planThemeFile(showcaseCss, undefined, {}, presetFixture('default'));
const healthy = {
  'package.json': expoPackage,
  'tsconfig.json': aliasTsconfig,
  'metro.config.js': uniwindMetro,
  'global.css': themeFixture.globalCss,
  'swipeui-theme.css': themeFixture.themeCss,
  'src/app/_layout.tsx': "import '../../global.css';\n",
  'components.json': components,
  '.gitignore': '.env*.local\n',
};

function check(checks: Check[], id: string) {
  return checks.find((entry) => entry.id === id);
}

describe('runChecks', () => {
  it('passes a healthy project', () => {
    const snap = snapshot(healthy);
    const checks = runChecks(snap, detectProject(snap), new Map(), {});
    expect(checks.filter((entry) => entry.status !== 'ok')).toEqual([]);
    expect(check(checks, 'expo-sdk')?.message).toBe('Expo SDK 58 (supported: 57 and 58)');
    expect(check(checks, 'license-key')?.message).toBe(
      'Licence key: not set (only needed for Pro)',
    );
  });

  it('reports missing packages, unresolvable aliases and missing stamps with fixes', () => {
    const snap = snapshot(healthy);
    const installed = new Map([
      [
        'src/components/swipeui/ui/switch.tsx',
        "// swipeui:switch@1.0.0\nimport { x } from 'class-variance-authority';\nimport { cn } from '@/components/swipeui/lib/cn';\n",
      ],
      ['src/components/swipeui/ui/raw.tsx', "import { cn } from '~/components/swipeui/lib/cn';\n"],
    ]);
    const checks = runChecks(snap, detectProject(snap), installed, {});
    expect(check(checks, 'dependency:class-variance-authority')).toMatchObject({
      status: 'problem',
      message: 'class-variance-authority is missing (switch needs it).',
      fix: 'npx expo install class-variance-authority',
    });
    expect(check(checks, 'alias')?.message).toContain('src/components/swipeui/ui/raw.tsx');
    expect(check(checks, 'stamps')?.status).toBe('warn');
  });

  it('flags old SDKs, a missing Uniwind setup and missing tokens', () => {
    const pkg = expoPackage.replace('~58.0.16', '~55.0.0');
    const snap = snapshot({
      ...healthy,
      'package.json': pkg,
      'metro.config.js': 'module.exports = {};',
      'global.css': '@import "tailwindcss";',
    });
    const checks = runChecks(snap, detectProject(snap), new Map(), {});
    expect(check(checks, 'expo-sdk')?.status).toBe('problem');
    expect(check(checks, 'uniwind')?.message).toContain(
      'metro.config.js isn’t wrapped with withUniwindConfig',
    );
    expect(check(checks, 'uniwind')?.message).toContain(
      'global.css doesn’t import tailwindcss and uniwind',
    );
    expect(check(checks, 'tokens')?.status).toBe('problem');
  });

  it('warns about an SDK newer than the tested ones, and never says to go back to an older one', () => {
    const pkg = expoPackage.replace('~58.0.16', '~59.0.7');
    const snap = snapshot({ ...healthy, 'package.json': pkg });
    const checks = runChecks(snap, detectProject(snap), new Map(), {});
    expect(check(checks, 'expo-sdk')).toEqual({
      id: 'expo-sdk',
      status: 'warn',
      message: 'Expo SDK 59 is newer than the SDKs this CLI was tested with (57 and 58).',
      fix: expect.stringContaining('npx @swipeui/cli@latest doctor') as string,
    });
    expect(check(checks, 'expo-sdk')?.fix).not.toContain('expo install');
  });

  it('never prints the licence key and catches EXPO_PUBLIC_ keys', () => {
    const secret = 'test-licence-key-not-real';
    const set = snapshot({ ...healthy, '.env.local': `SWIPEUI_LICENSE_KEY=${secret}\n` });
    const checks = runChecks(set, detectProject(set), new Map(), {});
    expect(check(checks, 'license-key')?.message).toBe('Licence key: set');
    expect(JSON.stringify(checks)).not.toContain(secret);
    const exposed = snapshot({ ...healthy, '.env': `EXPO_PUBLIC_SWIPEUI_LICENSE_KEY=${secret}\n` });
    const exposedChecks = runChecks(exposed, detectProject(exposed), new Map(), {});
    expect(check(exposedChecks, 'license-key')?.status).toBe('problem');
    expect(JSON.stringify(exposedChecks)).not.toContain(secret);
    const unignored = snapshot({
      ...healthy,
      '.gitignore': 'node_modules\n',
      '.env.local': `SWIPEUI_LICENSE_KEY=${secret}\n`,
    });
    expect(
      check(runChecks(unignored, detectProject(unignored), new Map(), {}), 'license-key')?.status,
    ).toBe('problem');
  });

  it('checks Reanimated’s worklets setup', () => {
    const pkg = JSON.stringify({
      dependencies: {
        expo: '~58.0.0',
        'react-native': '0.88.0',
        uniwind: '1',
        'react-native-reanimated': '4.7.1',
      },
    });
    const snap = snapshot({ ...healthy, 'package.json': pkg });
    expect(check(runChecks(snap, detectProject(snap), new Map(), {}), 'reanimated')).toMatchObject({
      status: 'problem',
      fix: 'npx expo install react-native-worklets',
    });
  });
});

describe('theme doctor', () => {
  it('requires the owned file and exactly one import', () => {
    const snap = snapshot({
      ...healthy,
      'global.css': "@import 'tailwindcss';\n@import 'uniwind';",
    });
    expect(check(runChecks(snap, detectProject(snap), new Map(), {}), 'theme-file')?.status).toBe(
      'problem',
    );
    const duplicate = snapshot({
      ...healthy,
      'global.css': `${themeFixture.globalCss}\n@import './swipeui-theme.css';`,
    });
    expect(
      check(runChecks(duplicate, detectProject(duplicate), new Map(), {}), 'theme-file')?.status,
    ).toBe('problem');
  });

  it('finds incomplete per-theme variables even if a static fallback exists', () => {
    const source = themeFixture.themeCss;
    const doc = readThemeFile(source);
    variantNodes(doc.root)
      .get('dark')
      ?.walkDecls('--radius-control', (node) => {
        node.remove();
      });
    const snap = snapshot({ ...healthy, 'swipeui-theme.css': serializeTheme(doc) });
    expect(
      check(runChecks(snap, detectProject(snap), new Map(), {}), 'theme-variants'),
    ).toMatchObject({
      status: 'problem',
      message: 'Theme variants have incomplete variable sets: dark.',
      fix: 'npx @swipeui/cli init',
    });
  });

  it('completes an extra preset with theme add, because init only completes the base', () => {
    const doc = readThemeFile(themeFixture.themeCss);
    writePreset(doc, presetFixture('ride'), { extra: true });
    for (const name of ['ride-light', 'ride-dark'])
      variantNodes(doc.root)
        .get(name)
        ?.walkDecls('--radius-control', (node) => {
          node.remove();
        });
    const snap = snapshot({ ...healthy, 'swipeui-theme.css': serializeTheme(doc) });
    expect(
      check(runChecks(snap, detectProject(snap), new Map(), {}), 'theme-variants'),
    ).toMatchObject({
      message: 'Theme variants have incomplete variable sets: ride-light, ride-dark.',
      fix: 'npx @swipeui/cli theme add ride',
    });
  });

  it('finds unregistered extra themes', () => {
    const doc = readThemeFile(themeFixture.themeCss);
    writePreset(doc, presetFixture('ride'), { extra: true });
    const snap = snapshot({ ...healthy, 'swipeui-theme.css': serializeTheme(doc) });
    expect(
      check(runChecks(snap, detectProject(snap), new Map(), {}), 'extra-themes')?.message,
    ).toContain('ride-light');
  });
});
