import { describe, expect, it } from 'vitest';
import {
  builtItemSchema,
  itemGuidanceSchema,
  parseRegistryDependency,
  registryDependencyFor,
  sourceItemSchema,
} from './item.ts';

const cn = {
  $schema: 'https://ui.shadcn.com/schema/registry-item.json',
  name: 'cn',
  type: 'registry:lib',
  title: 'cn',
  description: 'Joins class names.',
  dependencies: ['clsx@^2.1.1', 'tailwind-merge'],
  files: [
    {
      path: 'registry/free/lib/cn/cn.ts',
      type: 'registry:lib',
      target: 'components/swipeui/lib/cn.ts',
    },
  ],
  meta: {
    version: '1.0.0',
    releasedAt: '2026-10-23',
    pro: false,
    family: 'lib',
    variants: [],
    platforms: ['ios', 'android'],
    minExpoSdk: 57,
    needsDevBuild: false,
    category: 'Foundations',
    keywords: ['classes'],
    whenToUse: ['Merge classes.'],
    whenNotToUse: ['Static strings suffice.'],
    interactions: [],
    accessibility: [],
    motion: { roles: [], notes: [] },
    layout: [],
    performance: [],
    aiNotes: [],
    related: [],
    examples: [],
    exports: ['cn'],
  },
};

describe('sourceItemSchema', () => {
  it('accepts a complete item', () => {
    expect(sourceItemSchema.parse(cn)).toMatchObject({ name: 'cn' });
  });

  it.each([
    ['a non-kebab name', { ...cn, name: 'Button' }],
    ['a pre-release version', { ...cn, meta: { ...cn.meta, version: '1.0.0-beta.1' } }],
    ['a bad date', { ...cn, meta: { ...cn.meta, releasedAt: '23/10/2026' } }],
    ['an unknown meta field', { ...cn, meta: { ...cn.meta, price: 10 } }],
    ['an unknown top-level field', { ...cn, cssVars: {} }],
    ['no platforms', { ...cn, meta: { ...cn.meta, platforms: [] } }],
    ['an un-namespaced registry dependency', { ...cn, registryDependencies: ['tokens'] }],
    ['a URL registry dependency', { ...cn, registryDependencies: ['https://x.dev/r/a.json'] }],
    [
      'a target outside components/swipeui',
      { ...cn, files: [{ ...cn.files[0], target: 'lib/cn.ts' }] },
    ],
    [
      'a source outside registry/',
      { ...cn, files: [{ ...cn.files[0], path: 'apps/mobile-showcase/src/lib/cn.ts' }] },
    ],
    ['inline file content', { ...cn, files: [{ ...cn.files[0], content: 'x' }] }],
    ['no files', { ...cn, files: [] }],
  ])('rejects %s', (_label, item) => {
    expect(sourceItemSchema.safeParse(item).success).toBe(false);
  });
});

describe('builtItemSchema', () => {
  it('requires file contents', () => {
    expect(builtItemSchema.safeParse(cn).success).toBe(false);
    const built = { ...cn, files: [{ ...cn.files[0], content: '// swipeui:cn@1.0.0\n' }] };
    expect(builtItemSchema.parse(built).files[0]?.content).toContain('swipeui:cn');
  });
});

describe('registry dependencies', () => {
  it('round-trips free and Pro names', () => {
    expect(registryDependencyFor('cn', false)).toBe('@swipeui/cn');
    expect(registryDependencyFor('tab-bar-glass', true)).toBe('@swipeui-pro/tab-bar-glass');
    expect(parseRegistryDependency('@swipeui-pro/tab-bar-glass')).toEqual({
      namespace: '@swipeui-pro',
      name: 'tab-bar-glass',
      pro: true,
    });
  });
});

const theme = {
  ...cn,
  name: 'theme-test',
  type: 'registry:theme',
  files: [],
  dependencies: undefined,
  cssVars: {
    theme: { 'radius-control': '4px' },
    light: { 'color-background': '#ffffff' },
    dark: { 'color-background': '#000000' },
  },
  meta: {
    ...cn.meta,
    family: 'theme',
    preset: {
      look: 'A test palette.',
      motion: 'smooth',
      haptics: 'light',
      glass: 'solid',
      schemes: ['light', 'dark'],
    },
  },
};

describe('theme schema v2', () => {
  it('accepts source presets and normalizes fileless shadcn output', () => {
    expect(sourceItemSchema.parse(theme).files).toEqual([]);
    const { files: _files, ...fileless } = theme;
    expect(builtItemSchema.parse(fileless).files).toEqual([]);
  });

  it('requires matched schemes, preset metadata, and a free theme family', () => {
    for (const item of [
      { ...theme, cssVars: undefined },
      { ...theme, cssVars: { ...theme.cssVars, dark: {} } },
      { ...theme, meta: { ...theme.meta, preset: undefined } },
      { ...theme, meta: { ...theme.meta, pro: true } },
      { ...theme, meta: { ...theme.meta, family: 'ui' } },
      { ...theme, files: cn.files },
    ])
      expect(sourceItemSchema.safeParse(item).success).toBe(false);
  });

  it('requires v2 guidance at build time while accepting legacy built metadata', () => {
    const legacy = Object.fromEntries(
      Object.entries(cn.meta).filter(([field]) => !(field in itemGuidanceSchema.shape)),
    );
    expect(sourceItemSchema.safeParse({ ...cn, meta: legacy }).success).toBe(false);
    expect(
      builtItemSchema.safeParse({
        ...cn,
        meta: legacy,
        files: [{ ...cn.files[0], content: 'export {};' }],
      }).success,
    ).toBe(true);
  });

  it.each(['AI', 'Social media'])('accepts the %s category in source items', (category) => {
    expect(sourceItemSchema.safeParse({ ...cn, meta: { ...cn.meta, category } }).success).toBe(
      true,
    );
  });

  it('lets built items carry any category, so a newer category never breaks an older reader', () => {
    expect(
      builtItemSchema.safeParse({
        ...cn,
        meta: { ...cn.meta, category: 'A category from the future' },
        files: [{ ...cn.files[0], content: 'export {};' }],
      }).success,
    ).toBe(true);
  });

  it('rejects unknown roles, categories, and injected source fields in metadata', () => {
    expect(
      sourceItemSchema.safeParse({
        ...cn,
        meta: { ...cn.meta, motion: { roles: ['arbitrary'], notes: [] } },
      }).success,
    ).toBe(false);
    expect(
      sourceItemSchema.safeParse({ ...cn, meta: { ...cn.meta, category: 'Unknown' } }).success,
    ).toBe(false);
    expect(sourceItemSchema.safeParse({ ...cn, meta: { ...cn.meta, files: [] } }).success).toBe(
      false,
    );
  });
});
