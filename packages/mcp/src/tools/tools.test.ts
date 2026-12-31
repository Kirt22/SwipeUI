import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { itemLine } from '../core/catalogue.ts';
import { createRegistryAccess } from '../core/registry.ts';
import type { ToolResult } from '../core/results.ts';
import { defaultSkillsRoot } from '../core/skill-files.ts';
import type { ServerContext, ToolDefinition } from '../core/tool.ts';
import { SITE, fixtureApp, fixtureFetch, richCatalogue } from '../test/fixtures.ts';
import { auditScreen } from './audit-screen.ts';
import { getComponent } from './get-component.ts';
import { getInstallCommand } from './get-install-command.ts';
import { getProfile } from './get-profile.ts';
import { getTheme, providerProps } from './get-theme.ts';
import { getTokens } from './get-tokens.ts';
import { listComponents } from './list-components.ts';
import { listThemes } from './list-themes.ts';
import { searchComponents } from './search-components.ts';

function context(cwd = fixtureApp(), requests: string[] = []): ServerContext {
  return {
    registry: createRegistryAccess({
      env: { SWIPEUI_REGISTRY_URL: SITE },
      fetch: fixtureFetch(requests),
    }),
    env: {},
    cwd,
    skillsRoot: defaultSkillsRoot(),
    loadTypeScript: () => ts,
  };
}

async function run(tool: ToolDefinition, input: Record<string, unknown>, ctx = context()) {
  const result: ToolResult = await tool.run(input, ctx);
  return { ...result, text: result.content.map((block) => block.text).join('\n\n') };
}

describe('search_components', () => {
  it('finds the item for a job, free first, with its install command', async () => {
    const result = await run(searchComponents, { query: 'toggle a setting on or off' });
    expect(result.isError).toBeUndefined();
    expect(result.text).toMatch(/^1 match|^\d+ matches/);
    expect(result.text.indexOf('1. switch')).toBeGreaterThan(-1);
    expect(result.text).toContain('Install: npx @swipeui/cli add switch');
    expect(result.text).toContain('Next: call get_component');
  });

  it('never lists unlisted items and honours filters', async () => {
    const all = await run(searchComponents, { query: 'press tap button' });
    expect(all.text).not.toMatch(/\bpressable ·/);
    const blocks = await run(searchComponents, { query: 'settings', kind: 'block' });
    expect(blocks.text).toContain('settings-grouped');
    expect(blocks.text).not.toContain('switch ·');
    const pro = await run(searchComponents, { query: 'like heart', tier: 'pro' });
    expect(pro.text).toContain('like-button');
  });

  it('says plainly when nothing matches', async () => {
    const result = await run(searchComponents, { query: 'zzqx' });
    expect(result.text).toMatch(/No SwipeUI item matches/);
  });
});

describe('an item that was held back when this release was packed', () => {
  // The registry has it, so it has been released since. `shop-core` is unlisted for good.
  const [sample] = richCatalogue.items.filter((item) => item.name === 'switch');
  if (!sample) throw new Error('The fixture catalogue has no switch.');
  const later = {
    ...richCatalogue,
    items: ['switch', 'island-toast', 'shop-core'].map((name) => ({ ...sample, name })),
  };
  const newer = () => ({
    ...context(),
    registry: createRegistryAccess({
      env: { SWIPEUI_REGISTRY_URL: SITE },
      fetch: async () => new Response(JSON.stringify(later)),
    }),
  });

  it('is found by a search and in the list, and an unlisted item is not', async () => {
    for (const result of [
      await run(searchComponents, { query: 'toggle a setting on or off' }, newer()),
      await run(listComponents, {}, newer()),
    ]) {
      expect(result.text).toContain('island-toast');
      expect(result.text).not.toContain('shop-core');
    }
  });

  it('is not called unlisted', () => {
    expect(itemLine({ ...sample, name: 'island-toast' })).not.toContain('unlisted');
    expect(itemLine({ ...sample, name: 'shop-core' })).toContain('unlisted');
  });
});

describe('list_components', () => {
  it('groups listed items by category', async () => {
    const result = await run(listComponents, {});
    expect(result.text).toMatch(/## Actions/);
    expect(result.text).toContain('- switch (free, component)');
    expect(result.text).not.toContain('- pressable');
  });

  it('still answers when the registry is newer than this release', async () => {
    // What a later registry may serve: a category added since, a field added since, and an
    // entry this release can't read at all.
    const later = {
      ...richCatalogue,
      items: richCatalogue.items.flatMap((item) =>
        item.name === 'switch'
          ? [
              { ...item, badge: 'new', meta: { ...item.meta, category: 'Wearables' } },
              { ...item, name: 'later-item', tier: 'team' },
            ]
          : [item],
      ),
    };
    const registry = createRegistryAccess({
      env: { SWIPEUI_REGISTRY_URL: SITE },
      fetch: async () => new Response(JSON.stringify(later)),
    });
    const result = await run(listComponents, {}, { ...context(), registry });
    expect(result.isError).toBeUndefined();
    expect(result.text).toMatch(/## Wearables\n- switch \(free, component\)/);
    expect(result.text).not.toContain('later-item');
    expect(result.text).not.toContain('badge');
  });

  it('lists the categories when a filter matches nothing', async () => {
    const result = await run(listComponents, { category: 'Nope' });
    expect(result.text).toMatch(/Categories: .*Actions/);
  });
});

describe('get_component', () => {
  it('returns the header, the SwipeUI-first rule and the item page', async () => {
    const result = await run(getComponent, { name: 'switch' });
    expect(result.text).toMatch(/^switch · Switch · free · component/);
    expect(result.text).toContain('Install: npx @swipeui/cli add switch');
    expect(result.text).toMatch(/SwipeUI first: configure this item/);
    expect(result.text).toContain('`fixtureProp?`');
  });

  it('falls back to the catalogue guidance when the page is unreachable', async () => {
    const ctx = context();
    ctx.registry = createRegistryAccess({
      env: { SWIPEUI_REGISTRY_URL: SITE },
      fetch: async (input) => {
        const url = new URL(String(input));
        if (url.pathname.endsWith('.md')) throw new Error('offline');
        return fixtureFetch()(input);
      },
    });
    const result = await run(getComponent, { name: 'switch' }, ctx);
    expect(result.text).toMatch(/## When to use it/);
    expect(result.text).toMatch(/## When not to use it/);
  });

  it('adds free source on request', async () => {
    const result = await run(getComponent, { name: 'switch', source: true });
    expect(result.text).toMatch(/## Source \(switch@/);
    expect(result.text).toContain('components/swipeui/ui/switch.tsx');
  });

  it('never returns Pro source and never asks the Pro endpoint', async () => {
    const requests: string[] = [];
    const result = await run(
      getComponent,
      { name: 'like-button', source: true },
      context(fixtureApp(), requests),
    );
    expect(result.text).toMatch(/Pro source isn't served here/);
    expect(result.text).not.toMatch(/```tsx\n\/\/ swipeui:like-button/);
    expect(requests.some((url) => url.includes('/api/r/pro/'))).toBe(false);
    expect(requests.some((url) => url.endsWith('/r/like-button.json'))).toBe(false);
  });

  it('suggests close names for a typo', async () => {
    const result = await run(getComponent, { name: 'swich' });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/Did you mean .*switch/);
  });
});

describe('get_install_command', () => {
  it('gives one add command, theme commands and the notes that matter', async () => {
    const result = await run(getInstallCommand, {
      names: ['switch', 'list-row', 'like-button', 'theme-cinema'],
    });
    expect(result.text).toContain('npx @swipeui/cli add switch list-row like-button');
    expect(result.text).toContain('npx @swipeui/cli theme add cinema');
    expect(result.text).toMatch(/like-button is Pro: the CLI needs SWIPEUI_LICENSE_KEY/);
    expect(result.text).toMatch(/Never paste the key/);
  });

  it('rejects unknown names with suggestions', async () => {
    const result = await run(getInstallCommand, { names: ['switch', 'buton'] });
    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/"buton" \(did you mean .*button/);
  });
});

describe('list_themes', () => {
  it('lists presets with their commands', async () => {
    const result = await run(listThemes, {});
    expect(result.text).toContain('- cinema:');
    expect(result.text).toContain('npx @swipeui/cli theme set cinema');
  });
});

describe('project tools', () => {
  it('get_tokens reads the theme file', async () => {
    const result = await run(getTokens, {});
    expect(result.text).toMatch(/base preset ink/);
    expect(result.text).toMatch(/--color-primary: light .* · dark/);
    expect(result.text).toMatch(/--radius-card: .*\(use: rounded-card\)/);
  });

  it('get_tokens explains a project without a SwipeUI theme', async () => {
    const root = fixtureApp();
    writeFileSync(path.join(root, 'swipeui-theme.css'), '');
    const empty = await run(getTokens, {}, context(root));
    expect(empty.text).toMatch(/base preset ink|No SwipeUI theme file/);
    const bare = await run(getTokens, {}, context(fixtureApp({ 'global.css': '' }), []));
    expect(bare.isError).toBeUndefined();
  });

  it('get_theme reports presets, registered themes, providers and installed items', async () => {
    const result = await run(getTheme, {});
    expect(result.text).toMatch(/Base preset: ink/);
    expect(result.text).toMatch(/Metro extraThemes: cinema-light, cinema-dark/);
    expect(result.text).toMatch(
      /ThemeProvider in app\/_layout.tsx: preset=ink, motion=springy, scheme=set in code/,
    );
    expect(result.text).toMatch(/MotionProvider: not found/);
    expect(result.text).toMatch(/Installed SwipeUI items: switch/);
  });

  it('reads provider props literally', () => {
    expect(
      providerProps('<ThemeProvider preset="cinema" haptics={false}>', 'ThemeProvider'),
    ).toEqual({
      preset: 'cinema',
      haptics: 'set in code',
    });
    expect(providerProps('<Other />', 'ThemeProvider')).toBeUndefined();
  });

  it('get_profile returns the files, checks the profile, or explains their absence', async () => {
    const none = await run(getProfile, {});
    expect(none.text).toMatch(/no DESIGN.md and no .swipeui\/profile.json/);
    const root = fixtureApp({
      'DESIGN.md': '# Design\nCalm and quiet.',
      '.swipeui/profile.json': JSON.stringify({ version: 1, style: { motion: 'wobbly' } }),
    });
    const result = await run(getProfile, {}, context(root));
    expect(result.text).toMatch(/style.motion/);
    expect(result.text).toContain('Calm and quiet.');
  });

  it('confines the project to its folder', async () => {
    const outside = await run(getTokens, { project: '../..' });
    expect(outside.isError).toBe(true);
    const absolute = await run(getTokens, { project: '/etc' });
    expect(absolute.isError).toBe(true);
  });

  it('never follows a symbolic link out of the project', async () => {
    const root = fixtureApp();
    const secret = path.join(os.tmpdir(), `swipeui-secret-${Date.now()}.css`);
    writeFileSync(
      secret,
      '/* swipeui:theme:start base=leak version=2 */\n/* swipeui:theme:end */\n',
    );
    mkdirSync(path.join(root, 'linked'), { recursive: true });
    writeFileSync(path.join(root, 'global.css'), '');
    symlinkSync(secret, path.join(root, 'linked', 'swipeui-theme.css'));
    writeFileSync(
      path.join(root, 'metro.config.js'),
      "module.exports = withUniwindConfig(config, { cssEntryFile: './linked/global.css' });\n",
    );
    const result = await run(getTokens, {}, context(root));
    expect(result.text).not.toContain('leak');
  });
});

describe('audit_screen', () => {
  it('reports SwipeUI-first, accessibility, architecture and token problems with fixes', async () => {
    const result = await run(auditScreen, { path: 'src/features' });
    expect(result.text).toMatch(/Audited 1 file at src\/features: \d+ violations?/);
    expect(result.text).toMatch(
      /## SwipeUI first[\s\S]*React Native's Switch has a SwipeUI equivalent: switch \(installed\)/,
    );
    expect(result.text).toMatch(/## Architecture[\s\S]*view-io/);
    expect(result.text).toMatch(/## Accessibility[\s\S]*icon-label[\s\S]*touch-target/);
    expect(result.text).toMatch(/radius-scale/);
    expect(result.text).toMatch(/Fix: /);
    expect(result.text).toMatch(/## Not checked[\s\S]*rendered screen/);
  });

  it('checks text size safety only when the project has the text limit', async () => {
    const without = await run(auditScreen, { path: 'src/features' });
    expect(without.text).toMatch(/## Not checked[\s\S]*Text size safety/);
    expect(without.text).not.toMatch(/text-cap|fixed-text-box/);
    const root = fixtureApp({
      'components/swipeui/ui/text.tsx':
        "// swipeui:text@1.2.0\nexport { Text } from 'react-native';\n",
      'src/features/cart/components/total-row.tsx': [
        "import { Text, View } from 'react-native';",
        'export const TotalRow = () => (',
        '  <View className="h-11"><Text>Total due today</Text></View>',
        ');',
        '',
      ].join('\n'),
    });
    const result = await run(auditScreen, { path: 'src/features/cart' }, context(root));
    expect(result.text).toMatch(/## Checks \(look before acting\)[\s\S]*fixed-text-box/);
    expect(result.text).toMatch(/text-cap[\s\S]*Fix: Use SwipeUI's Text/);
    expect(result.text).not.toMatch(/Text size safety/);
  });

  it("never audits SwipeUI's installed files", async () => {
    const result = await run(auditScreen, { path: 'components' });
    expect(result.text).toMatch(/Audited 0 files/);
  });

  it('explains a missing path and a missing compiler', async () => {
    const missing = await run(auditScreen, { path: 'src/nowhere' });
    expect(missing.isError).toBe(true);
    const ctx = context();
    ctx.loadTypeScript = () => undefined;
    const noCompiler = await run(auditScreen, { path: 'src' }, ctx);
    expect(noCompiler.isError).toBe(true);
    expect(noCompiler.text).toMatch(/TypeScript compiler/);
    const escape = await run(auditScreen, { path: '../' });
    expect(escape.isError).toBe(true);
  });
});
