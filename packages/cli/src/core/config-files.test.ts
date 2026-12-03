import { configSchema, rawConfigSchema } from 'shadcn/schema';
import { describe, expect, it } from 'vitest';
import { uniwindMetro } from '../test/fixtures.ts';
import {
  babelHasWorklets,
  newComponentsJson,
  planComponentsJson,
  planCssDeclaration,
  planCssImport,
  planGitignore,
  planMetro,
  registryUrlFromComponentsJson,
} from './config-files.ts';

const options = { baseUrl: 'https://registry.example', aliasPrefix: '@/', globalCss: 'global.css' };

describe('planMetro', () => {
  it('creates the Expo default when there is no metro.config.js', () => {
    const edit = planMetro(undefined, { cssEntry: './global.css', kind: 'expo' });
    expect(edit).toEqual({ action: 'create', content: uniwindMetro });
  });

  it('leaves a wrapped config alone', () => {
    expect(planMetro(uniwindMetro, { cssEntry: './global.css', kind: 'expo' })).toEqual({
      action: 'unchanged',
    });
  });

  it('wraps a one-line export and adds the require after the others', () => {
    const source = `const { getDefaultConfig } = require('expo/metro-config');\n\nconst config = getDefaultConfig(__dirname);\n\nmodule.exports = config;\n`;
    const edit = planMetro(source, { cssEntry: './src/global.css', kind: 'expo' });
    expect(edit.action).toBe('update');
    expect(edit.action === 'update' && edit.content).toBe(
      `const { getDefaultConfig } = require('expo/metro-config');\nconst { withUniwindConfig } = require('uniwind/metro');\n\nconst config = getDefaultConfig(__dirname);\n\nmodule.exports = withUniwindConfig(config, {\n  cssEntryFile: './src/global.css',\n});\n`,
    );
  });

  it('wraps the React Native template’s mergeConfig export', () => {
    const source = `const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');\nconst config = {};\nmodule.exports = mergeConfig(getDefaultConfig(__dirname), config);\n`;
    const edit = planMetro(source, { cssEntry: './global.css', kind: 'bare' });
    expect(edit.action === 'update' && edit.content).toContain(
      "module.exports = withUniwindConfig(mergeConfig(getDefaultConfig(__dirname), config), {\n  cssEntryFile: './global.css',\n});",
    );
  });

  it('asks for a manual step for shapes it doesn’t know', () => {
    const multiLine = `module.exports = withSomething(\n  getDefaultConfig(__dirname),\n);\n`;
    expect(planMetro(multiLine, { cssEntry: './global.css', kind: 'expo' }).action).toBe('manual');
    expect(
      planMetro('export default config;\n', { cssEntry: './global.css', kind: 'expo' }).action,
    ).toBe('manual');
    expect(planMetro(undefined, { cssEntry: './global.css', kind: 'bare' }).action).toBe('manual');
  });
});

describe('components.json', () => {
  it('writes a file shadcn accepts, with both registries and the licence key left as a variable', () => {
    const config = newComponentsJson(options);
    expect(rawConfigSchema.safeParse(config).success).toBe(true);
    const resolved = {
      ...config,
      resolvedPaths: {
        cwd: '/',
        tailwindConfig: '',
        tailwindCss: '/global.css',
        utils: '/u',
        components: '/c',
        lib: '/l',
        hooks: '/h',
        ui: '/ui',
      },
    };
    expect(configSchema.safeParse(resolved).success).toBe(true);
    expect(JSON.stringify(config)).toContain('Bearer ${SWIPEUI_LICENSE_KEY}');
    expect(registryUrlFromComponentsJson(JSON.stringify(config))).toBe('https://registry.example');
  });

  it('adds the registries to an existing components.json and keeps everything else', () => {
    const existing = JSON.stringify({
      style: 'new-york',
      aliases: { ui: '@/components/ui' },
      registries: { '@acme': 'https://acme.dev/{name}.json' },
    });
    const edit = planComponentsJson(existing, options);
    expect(edit.action).toBe('update');
    const next =
      edit.action === 'update'
        ? (JSON.parse(edit.content) as Record<string, Record<string, unknown>>)
        : {};
    expect(next.aliases).toEqual({ ui: '@/components/ui' });
    expect(Object.keys(next.registries ?? {})).toEqual(['@acme', '@swipeui', '@swipeui-pro']);
    expect(planComponentsJson(edit.action === 'update' ? edit.content : '', options)).toEqual({
      action: 'unchanged',
    });
  });

  it('explains invalid JSON', () => {
    expect(() => planComponentsJson('{', options)).toThrow("components.json isn't valid JSON.");
  });
});

describe('small edits', () => {
  it('imports global.css from the entry file with a relative path', () => {
    const edit = planCssImport(
      'src/app/_layout.tsx',
      "import { Stack } from 'expo-router';\n",
      'global.css',
    );
    expect(edit).toEqual({
      action: 'update',
      content: "import '../../global.css';\nimport { Stack } from 'expo-router';\n",
    });
    expect(planCssImport('App.tsx', "import './global.css';\n", 'global.css')).toEqual({
      action: 'unchanged',
    });
  });

  it('declares *.css once for TypeScript', () => {
    const edit = planCssDeclaration(
      new Map([['expo-env.d.ts', '/// <reference types="expo/types" />']]),
    );
    expect(edit.action === 'create' && edit.content).toContain("declare module '*.css';");
    expect(planCssDeclaration(new Map([['types.d.ts', 'declare module "*.css";']]))).toEqual({
      action: 'unchanged',
    });
    expect(planCssDeclaration(new Map([['src/css.d.ts', "declare module '*.css'"]]))).toEqual({
      action: 'unchanged',
    });
  });

  it('ignores env files once', () => {
    expect(planGitignore('node_modules/\n.env*.local\n')).toEqual({ action: 'unchanged' });
    expect(planGitignore('.env*\n')).toEqual({ action: 'unchanged' });
    const edit = planGitignore('node_modules/');
    expect(edit.action === 'update' && edit.content).toBe(
      'node_modules/\n\n# Local env files, including the SwipeUI licence key\n.env*.local\n',
    );
  });

  it('knows which Babel setups load the worklets plugin', () => {
    expect(babelHasWorklets(undefined, 'expo')).toBe(true);
    expect(babelHasWorklets("module.exports = { presets: ['babel-preset-expo'] };", 'bare')).toBe(
      true,
    );
    expect(
      babelHasWorklets(
        "module.exports = { presets: ['module:@react-native/babel-preset'] };",
        'bare',
      ),
    ).toBe(false);
  });
});
