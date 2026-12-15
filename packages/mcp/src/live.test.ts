import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { createRegistryAccess } from './core/registry.ts';
import { defaultSkillsRoot } from './core/skill-files.ts';
import type { ServerContext } from './core/tool.ts';
import { fixtureApp } from './test/fixtures.ts';
import { getComponent } from './tools/get-component.ts';
import { getInstallCommand } from './tools/get-install-command.ts';
import { listThemes } from './tools/list-themes.ts';
import { searchComponents } from './tools/search-components.ts';

/**
 * Read-only checks against a real registry: production by default, or the one
 * SWIPEUI_REGISTRY_URL names (a local `pnpm registry:serve`, or the preview).
 * Opt in with `pnpm --filter @swipeui/mcp test:live`; plain `test` skips them.
 */
const live = process.env.SWIPEUI_MCP_LIVE === '1';

function context(): ServerContext {
  return {
    registry: createRegistryAccess({ env: process.env }),
    env: {},
    cwd: fixtureApp(),
    skillsRoot: defaultSkillsRoot(),
    loadTypeScript: () => ts,
  };
}
const textOf = (result: { content: { text: string }[] }) =>
  result.content.map((block) => block.text).join('\n');

describe.skipIf(!live)(
  `the live registry (${process.env.SWIPEUI_REGISTRY_URL ?? 'production'})`,
  () => {
    const ctx = context();

    it('finds a switch for a settings toggle, free first', async () => {
      const result = await searchComponents.run({ query: 'toggle a setting on or off' }, ctx);
      expect(result.isError).toBeFalsy();
      expect(textOf(result)).toMatch(/1\. switch/);
    });

    it('reads a component with its props, and a Pro one without source', async () => {
      const free = textOf(await getComponent.run({ name: 'switch' }, ctx));
      expect(free).toMatch(/Install: npx @swipeui\/cli add switch/);
      const pro = await searchComponents.run({ query: 'like', tier: 'pro', limit: 1 }, ctx);
      const name = /1\. ([a-z0-9-]+)/.exec(textOf(pro))?.[1];
      expect(name).toBeDefined();
      const answer = textOf(await getComponent.run({ name: name ?? '', source: true }, ctx));
      expect(answer).toMatch(/Pro source isn't served here/);
    });

    it('builds install commands and lists the presets', async () => {
      const install = textOf(await getInstallCommand.run({ names: ['switch', 'list-row'] }, ctx));
      expect(install).toContain('npx @swipeui/cli add switch list-row');
      expect(textOf(await listThemes.run({}, ctx))).toMatch(/ink|cinema/);
    });
  },
);
