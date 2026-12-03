import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { reusablesCss } from '../test/fixtures.ts';
import * as registryTokens from '../../../../registry/free/lib/tokens/tokens.ts';
import {
  COLOR_TOKENS,
  DEFAULT_COLORS,
  EXTRA_TOKENS,
  RADIUS_TOKENS,
  TEXT_TOKENS,
  applyTheme,
  detectTheme,
  missingTokens,
  planTheme,
} from './theme.ts';

const showcaseCss = ['global.css', 'swipeui-theme.css']
  .map((file) =>
    readFileSync(
      fileURLToPath(new URL(`../test/fixtures/showcase-${file}`, import.meta.url)),
      'utf8',
    ),
  )
  .join('\n');

describe('token lists', () => {
  it('match the registry tokens item', () => {
    expect([...COLOR_TOKENS]).toEqual([...registryTokens.COLOR_TOKENS]);
    expect(
      Object.fromEntries(
        Object.entries(RADIUS_TOKENS).map(([key, value]) => [key, Number.parseInt(value, 10)]),
      ),
    ).toEqual(registryTokens.RADIUS);
    expect(
      Object.fromEntries(
        Object.entries(TEXT_TOKENS).map(([key, value]) => [key, Number.parseInt(value, 10)]),
      ),
    ).toEqual(
      Object.fromEntries(
        Object.entries(registryTokens.TYPE_SCALE).map(([key, style]) => [key, style.fontSize]),
      ),
    );
  });
});

describe('v2 tokens', () => {
  it('keeps shape, size, font and shadow roles aligned with the registry', () => {
    for (const [role, value] of Object.entries(registryTokens.RADIUS_ROLES)) {
      const ref = EXTRA_TOKENS[`radius-${role}` as keyof typeof EXTRA_TOKENS];
      const scale = /--radius-([a-z]+)/.exec(ref)?.[1] as keyof typeof RADIUS_TOKENS;
      expect(Number.parseInt(RADIUS_TOKENS[scale], 10)).toBe(value);
    }
    for (const [size, value] of Object.entries(registryTokens.CONTROL_HEIGHT)) {
      expect(EXTRA_TOKENS[`spacing-control-${size}` as keyof typeof EXTRA_TOKENS]).toBe(
        `${value}px`,
      );
    }
    for (const role of registryTokens.FONT_ROLES)
      expect(EXTRA_TOKENS).toHaveProperty(`font-${role}`);
    for (const role of registryTokens.SHADOW_ROLES)
      expect(EXTRA_TOKENS).toHaveProperty(`shadow-${role}`);
  });

  it('preserves existing v1 values and edited v2 values', () => {
    expect(DEFAULT_COLORS.primary).toEqual({ light: '#2b54e0', dark: '#6d8dff' });
    const edited =
      '--radius-control: 19px; --font-display: MyLoadedFont; --spacing-control-md: 48px; --shadow-card: none;';
    const plan = planTheme(edited, {});
    for (const token of ['radius-control', 'font-display', 'spacing-control-md', 'shadow-card']) {
      expect(plan.added).not.toContain(token);
    }
    expect(plan.block).toContain('@utility shadow-floating');
    expect(plan.block).toContain('--font-sans: sans-serif;');
    expect(plan.block).toContain('--font-mono: monospace;');
  });
});

describe('planTheme', () => {
  it('writes the full default theme for a project without one, with imports', () => {
    const plan = planTheme('', {});
    expect(plan.source).toBe('none');
    expect(plan.added).toHaveLength(
      COLOR_TOKENS.length + 5 + 11 + Object.keys(EXTRA_TOKENS).length,
    );
    const css = applyTheme('', plan.block);
    expect(css.startsWith("@import 'tailwindcss';\n@import 'uniwind';\n")).toBe(true);
    expect(css).toContain('--color-primary: #2b54e0;');
    expect(css).toContain('@variant dark {');
    expect(css).toContain('--text-large-title: 34px;');
    expect(css.trimEnd().endsWith('/* swipeui:theme:end */')).toBe(true);
    // Everything is defined now, so a second run adds nothing.
    expect(planTheme(css, {}).block).toBeUndefined();
    expect(missingTokens(css, {}).colors).toEqual([]);
  });

  it('adds nothing to the apps’ starter theme, which already has every token', () => {
    expect(detectTheme(showcaseCss, {})).toBe('swipeui');
    expect(planTheme(showcaseCss, {}).block).toBeUndefined();
    expect(applyTheme(showcaseCss, undefined)).toBe(showcaseCss);
  });

  it('derives only the missing extras from a React Native Reusables theme', () => {
    const plan = planTheme(reusablesCss, {});
    expect(plan.source).toBe('shadcn');
    expect(plan.added).not.toContain('color-background');
    expect(plan.added).not.toContain('radius-sm');
    expect(plan.block).toContain('--color-surface: var(--color-card);');
    expect(plan.block).toContain('--color-tab-active: var(--color-primary);');
    expect(plan.block).toContain(
      '--color-glass-tint: color-mix(in oklab, var(--color-card) 60%, transparent);',
    );
    expect(plan.block).toContain(
      '--color-destructive-foreground: var(--color-primary-foreground);',
    );
    // No source token for these, so the defaults are used.
    expect(plan.block).toContain('--color-destructive: #b42323;');
    expect(plan.block).toContain('--radius-md: 10px;');
    const css = applyTheme(reusablesCss, plan.block);
    expect(css.startsWith('@import "tailwindcss";')).toBe(true);
    expect(planTheme(css, {}).block).toBeUndefined();
  });

  it('points SwipeUI tokens at HeroUI Native variables without redefining HeroUI’s own', () => {
    const css = "@import 'tailwindcss';\n@import 'uniwind';\n@import 'heroui-native/styles';\n";
    const plan = planTheme(css, { 'heroui-native': '1.0.11' });
    expect(plan.source).toBe('heroui');
    expect(plan.block).toContain('--color-primary: var(--accent);');
    expect(plan.block).toContain('--color-destructive: var(--danger);');
    expect(plan.block).toContain('--color-muted-foreground: var(--muted);');
    for (const token of ['background', 'muted', 'accent', 'border', 'surface']) {
      expect(plan.block).not.toMatch(new RegExp(`--color-${token}:`));
    }
    expect(plan.added).not.toContain('radius-md');
    expect(plan.added).toContain('radius-full');
    expect(plan.block).toContain('--color-success: var(--success);');
    expect(plan.block).toContain('--color-warning: var(--warning);');
  });
});
