import { describe, expect, it } from 'vitest';
import {
  BLOCK_FAMILIES,
  isBlockFamily,
  isComponentItem,
  isScreenBlock,
  itemDocumentationPath,
  itemMarkdownPath,
} from './item-routes.ts';
describe('canonical item routes', () => {
  it('routes reusable controls and native/custom navigation surfaces to components', () => {
    for (const item of [
      { name: 'checkbox', family: 'ui' },
      { name: 'glass-surface', family: 'glass', type: 'registry:component', variants: ['opaque'] },
      { name: 'glass-button', family: 'glass', type: 'registry:component', variants: ['default'] },
      {
        name: 'header-large-title-preset',
        family: 'header',
        type: 'registry:lib',
        variants: ['default'],
      },
      {
        name: 'header-collapsing-hero',
        family: 'header',
        type: 'registry:component',
        variants: ['default'],
      },
      {
        name: 'native-tabs-preset',
        family: 'tab-bar',
        type: 'registry:lib',
        variants: ['default'],
      },
      { name: 'tab-bar-glass', family: 'tab-bar', type: 'registry:block', variants: ['default'] },
      { name: 'sheet', family: 'sheet', type: 'registry:block', variants: ['native', 'gorhom'] },
    ]) {
      expect(isComponentItem(item)).toBe(true);
      expect(isScreenBlock(item)).toBe(false);
      expect(itemDocumentationPath(item)).toBe(`/components/${item.name}`);
    }
  });
  it('keeps helpers, themes and future screens at their distinct destinations', () => {
    expect(itemDocumentationPath({ name: 'tab-bar-core', family: 'tab-bar', variants: [] })).toBe(
      '/docs/components/tab-bars',
    );
    expect(itemDocumentationPath({ name: 'motion', family: 'lib' })).toBe('/docs/motion');
    expect(itemDocumentationPath({ name: 'theme-cinema', family: 'theme' })).toBe('/themes#cinema');
    expect(itemDocumentationPath({ name: 'date-utils', family: 'lib' })).toBe(
      '/docs/hooks#date-utils',
    );
    expect(itemDocumentationPath({ name: 'theme', family: 'lib' })).toBe('/docs/theming#presets');
    expect(itemDocumentationPath({ name: 'glass-theme-cards', family: 'lib' })).toBe(
      '/docs/guides/liquid-glass#glass-for-cards',
    );
    expect(
      itemDocumentationPath({ name: 'welcome-flow', family: 'flow', type: 'registry:block' }),
    ).toBe('/blocks/welcome-flow');
  });
  it('routes every kit screen to /blocks and keeps kit cores on their docs page', () => {
    // The thirteen kits (decision 2026-11-23; Habit joined on 2026-12-18, Shop on 2026-12-20 and
    // Water on 2026-12-22) plus the generic families.
    expect([...BLOCK_FAMILIES].sort()).toEqual(
      [
        'assistant',
        'chat',
        'energy',
        'fitness',
        'flow',
        'food',
        'habit',
        'music',
        'screen',
        'settings',
        'shop',
        'social',
        'stocks',
        'video',
        'water',
      ].sort(),
    );
    for (const family of BLOCK_FAMILIES) {
      const screen = {
        name: `${family}-home`,
        family,
        type: 'registry:block',
        variants: ['default'],
      };
      expect(isBlockFamily(family)).toBe(true);
      expect(isScreenBlock(screen)).toBe(true);
      expect(isComponentItem(screen)).toBe(false);
      expect(itemDocumentationPath(screen)).toBe(`/blocks/${family}-home`);
    }
    const core = { name: 'settings-core', family: 'settings', type: 'registry:lib', variants: [] };
    expect(isScreenBlock(core)).toBe(false);
    expect(isComponentItem(core)).toBe(false);
    expect(itemDocumentationPath(core)).toBe('/docs/components/settings-core');
  });
  it('points markdown at the page, without the section anchor', () => {
    expect(itemMarkdownPath({ name: 'use-haptics', family: 'hooks' })).toBe('/docs/hooks.md');
    expect(itemMarkdownPath({ name: 'theme-cinema', family: 'theme' })).toBe('/docs/theming.md');
    expect(itemMarkdownPath({ name: 'checkbox', family: 'ui' })).toBe('/components/checkbox.md');
    expect(itemMarkdownPath({ name: 'settings-core', family: 'settings' })).toBe(
      '/docs/components/settings-core.md',
    );
  });
  it('keeps free kit parts in the ui family on component pages', () => {
    // chat-thread and chat-composer are reusable parts, not screens (blocks briefs, Messaging).
    const part = { name: 'chat-thread', family: 'ui', type: 'registry:ui', variants: ['default'] };
    expect(isBlockFamily('ui')).toBe(false);
    expect(isScreenBlock(part)).toBe(false);
    expect(itemDocumentationPath(part)).toBe('/components/chat-thread');
    expect(
      isScreenBlock({ name: 'tab-bar-glass', family: 'tab-bar', type: 'registry:block' }),
    ).toBe(false);
  });
});
