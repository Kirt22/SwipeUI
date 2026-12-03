import { describe, expect, it } from 'vitest';
import {
  aliasTsconfig,
  barePackage,
  expoPackage,
  snapshot,
  uniwindMetro,
} from '../test/fixtures.ts';
import { CliError } from './errors.ts';
import { destinationFor, detectProject, findAlias, packageManagerFor } from './project.ts';

describe('detectProject', () => {
  it('detects an Expo Router app with an alias', () => {
    const project = detectProject(
      snapshot({
        'package.json': expoPackage,
        'tsconfig.json': aliasTsconfig,
        'metro.config.js': uniwindMetro,
        'global.css': '',
      }),
    );
    expect(project).toMatchObject({
      kind: 'expo',
      expoSdk: 58,
      reactNative: '0.88.0',
      packageManager: 'pnpm',
      alias: { prefix: '@/', dir: 'src' },
      importStyle: 'alias',
      baseDir: 'src',
      styling: 'uniwind',
      globalCss: 'global.css',
      metroConfig: 'metro.config.js',
    });
    expect(destinationFor(project, 'components/swipeui/ui/button.tsx')).toBe(
      'src/components/swipeui/ui/button.tsx',
    );
  });

  it('uses relative imports in a bare app, even with an alias, because the React Native CLI starts Metro', () => {
    const project = detectProject(
      snapshot({ 'package.json': barePackage, 'tsconfig.json': aliasTsconfig }),
    );
    expect(project.kind).toBe('bare');
    expect(project.importStyle).toBe('relative');
    expect(project.baseDir).toBe('src');
    expect(project.expoSdk).toBe(58);
  });

  it('writes to the project root when there is no alias and no src folder', () => {
    const project = detectProject(
      snapshot({ 'package.json': expoPackage }, { hasSrcDir: false, lockfiles: [] }),
    );
    expect(project.importStyle).toBe('relative');
    expect(project.baseDir).toBe('');
    expect(project.packageManager).toBe('npm');
  });

  it('finds global.css through metro.config.js', () => {
    const metro = uniwindMetro.replace('./global.css', './src/styles.css');
    const project = detectProject(
      snapshot({
        'package.json': expoPackage,
        'metro.config.js': metro,
        'src/styles.css': '',
        'global.css': '',
      }),
    );
    expect(project.globalCss).toBe('src/styles.css');
  });

  it('detects NativeWind', () => {
    const pkg = JSON.stringify({
      dependencies: { expo: '~58.0.0', 'react-native': '0.88.0', nativewind: '4.0.0' },
    });
    expect(detectProject(snapshot({ 'package.json': pkg })).styling).toBe('nativewind');
  });

  it('explains a missing package.json and a non-React Native project', () => {
    expect(() => detectProject(snapshot({}))).toThrow(CliError);
    expect(() => detectProject(snapshot({}))).toThrow('No package.json here.');
    expect(() =>
      detectProject(snapshot({ 'package.json': '{"dependencies":{"react":"19.3.0"}}' })),
    ).toThrow("This project doesn't depend on react-native.");
  });
});

describe('findAlias', () => {
  it('prefers @/*, then ~/*, and honours baseUrl', () => {
    expect(findAlias('{"compilerOptions":{"paths":{"~/*":["./*"],"@/*":["src/*"]}}}')).toEqual({
      prefix: '@/',
      dir: 'src',
    });
    expect(findAlias('{"compilerOptions":{"paths":{"~/*":["./*"]}}}')).toEqual({
      prefix: '~/',
      dir: '',
    });
    expect(findAlias('{"compilerOptions":{"baseUrl":"app","paths":{"#/*":["lib/*"]}}}')).toEqual({
      prefix: '#/',
      dir: 'app/lib',
    });
  });

  it('ignores missing, exact and outside aliases', () => {
    expect(findAlias(undefined)).toBeUndefined();
    expect(findAlias('{"compilerOptions":{"paths":{"@ui":["./ui/index.ts"]}}}')).toBeUndefined();
    expect(findAlias('{"compilerOptions":{"paths":{"@/*":["../shared/*"]}}}')).toBeUndefined();
  });
});

describe('packageManagerFor', () => {
  it('reads the lockfile', () => {
    expect(packageManagerFor(['yarn.lock'])).toBe('yarn');
    expect(packageManagerFor(['bun.lock'])).toBe('bun');
    expect(packageManagerFor(['package-lock.json'])).toBe('npm');
  });
});
