import { describe, expect, it } from 'vitest';
import { PALETTE_COLLECTIONS } from './collections/index.ts';
import { liquidGlass } from './collections/liquid-glass.ts';
import { minimalSpectrum } from './collections/minimal-spectrum.ts';
import { KEPT_TOKENS, PALETTE_TOKENS, paletteTokens } from './roles.ts';
import {
  colourCode,
  isGlass,
  paletteGradient,
  palettePrompt,
  paletteUrl,
  themeCode,
} from './snippets.ts';

const all = PALETTE_COLLECTIONS.flatMap((collection) =>
  collection.palettes.map((palette) => ({ collection, palette })),
);

/** The lines inside `@variant <name> { … }`, or inside the `<name>: { … }` object entry. */
function block(code: string, opener: RegExp): string[] {
  const match = opener.exec(code);
  if (!match) throw new Error(`No block for ${String(opener)}`);
  const start = match.index + match[0].length;
  return code
    .slice(start, code.indexOf('}', start))
    .split('\n')
    .filter((line) => line.trim());
}

describe.each(all)('$collection.slug/$palette.id', ({ collection, palette }) => {
  it('theme file: each colour line once per scheme, with the palette values', () => {
    const code = themeCode(collection, palette, 'theme-file');
    const material = isGlass(collection) ? ['  --swipeui-material: glass;'] : [];
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = paletteTokens(palette, scheme);
      expect(block(code, new RegExp(`@variant ${scheme} \\{`))).toEqual([
        ...material,
        ...PALETTE_TOKENS.map((token) => `  --color-${token}: ${tokens[token]};`),
      ]);
    }
    expect(code).not.toMatch(/swipeui:theme/);
    for (const kept of KEPT_TOKENS) expect(code).not.toContain(`--color-${kept}:`);
    // Only colour declarations, and a glass palette's material: nothing else in the file changes.
    expect(
      code
        .match(/^\s*--[a-z0-9-]+:/gm)
        ?.every((line) => line.includes('--color-') || line.includes('--swipeui-material')),
    ).toBe(true);
  });

  it('ThemeProvider: the documented import and each colour once per scheme', () => {
    const code = themeCode(collection, palette, 'theme-provider');
    expect(code).toContain("import { ThemeProvider } from '@/components/swipeui/lib/theme';");
    // A glass palette's app is wrapped in the documented glass provider; a solid one's isn't.
    expect(
      code.includes("import { GlassThemeProvider } from '@/components/swipeui/lib/glass-theme';"),
    ).toBe(isGlass(collection));
    expect(code.includes('<GlassThemeProvider material="glass">')).toBe(isGlass(collection));
    for (const scheme of ['light', 'dark'] as const) {
      const tokens = paletteTokens(palette, scheme);
      expect(block(code, new RegExp(`  ${scheme}: \\{`))).toEqual(
        PALETTE_TOKENS.map((token) => `    '--color-${token}': '${tokens[token]}',`),
      );
    }
    expect(code).toMatch(/<ThemeProvider overrides=\{[a-z][A-Za-z0-9]*Palette\}>/);
  });

  it('plain colours, in every format', () => {
    expect(colourCode(collection, palette, 'hex').trim().split('\n')).toEqual(palette.steps);
    expect(JSON.parse(colourCode(collection, palette, 'json'))).toEqual({
      name: palette.name,
      collection: collection.title,
      colors: palette.steps,
      ...(collection.gradient ? { angle: collection.gradient.angle } : {}),
    });
    expect(
      colourCode(collection, palette, 'css').match(/--[a-z-]+-\d: #[0-9A-F]{6};/g),
    ).toHaveLength(palette.steps.length);
    expect(
      colourCode(collection, palette, 'tailwind').match(/--color-[a-z-]+-\d: #[0-9A-F]{6};/g),
    ).toHaveLength(palette.steps.length);
    // A gradient collection's palette is also the CSS gradient its slide shows.
    expect(paletteGradient(collection, palette) === undefined).toBe(!collection.gradient);
    expect(colourCode(collection, palette, 'gradient')).toBe(
      `background: linear-gradient(${collection.gradient?.angle ?? 180}deg, ${palette.steps.join(', ')});\n`,
    );
  });

  it('a prompt and a link that name the palette', () => {
    expect(palettePrompt(collection, palette)).toContain(`${collection.slug}/${palette.id}`);
    expect(palettePrompt(collection, palette).includes('Glass material')).toBe(isGlass(collection));
    // The prompt links the palette's markdown page, where its exact lines are.
    expect(palettePrompt(collection, palette)).toContain(`${paletteUrl(collection, palette)}.md `);
    expect(paletteUrl(collection, palette)).toBe(
      `https://swipeui.app/palettes/${collection.slug}/${palette.id}`,
    );
  });
});

describe('variable names', () => {
  it('turns ids into names that are not reserved words', () => {
    const void_ = minimalSpectrum.palettes[0];
    if (!void_) throw new Error('No Void.');
    expect(themeCode(minimalSpectrum, void_, 'theme-provider')).toContain('const voidPalette = {');
    expect(themeCode(minimalSpectrum, { ...void_, id: 'deep-sea' }, 'theme-provider')).toContain(
      'const deepSeaPalette = {',
    );
  });
});

describe('glass', () => {
  it('marks Liquid Glass, and only it, as glass', () => {
    expect(PALETTE_COLLECTIONS.filter(isGlass)).toEqual([liquidGlass]);
  });
});
