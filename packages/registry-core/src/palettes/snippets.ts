import { DEFAULT_REGISTRY_URL } from '../config.ts';
import { PALETTE_TOKENS, paletteTokens } from './roles.ts';
import type { PaletteScheme } from './roles.ts';
import type { Palette, PaletteCollection } from './schema.ts';

/** The palette page's address. */
export function paletteUrl(collection: PaletteCollection, palette: Palette): string {
  return `${DEFAULT_REGISTRY_URL}/palettes/${collection.slug}/${palette.id}`;
}

/**
 * A palette's name and its collection's, "Void · Minimal Spectrum": the palette's alone where they
 * are the same, as a colour pair's can be.
 */
export const paletteLabel = (collection: PaletteCollection, palette: Palette) =>
  palette.name === collection.title ? palette.name : `${palette.name} · ${collection.title}`;

const label = (collection: PaletteCollection, palette: Palette) =>
  `${paletteLabel(collection, palette)} (${paletteUrl(collection, palette).replace('https://', '')})`;

/** `void` and other reserved words stay usable as a variable name. */
const variableName = (palette: Palette) =>
  `${palette.id.replace(/-([a-z0-9])/g, (_, letter: string) => letter.toUpperCase())}Palette`;

/** Whether a collection's palettes are made for the Glass material. */
export const isGlass = (collection: PaletteCollection) => collection.material === 'glass';

/**
 * A gradient collection's palette as the CSS gradient its slide shows: its four colours at the
 * collection's angle, evenly spaced. Undefined for a palette that isn't a gradient.
 */
export function paletteGradient(
  collection: PaletteCollection,
  palette: Palette,
): string | undefined {
  if (!collection.gradient) return undefined;
  return `linear-gradient(${collection.gradient.angle}deg, ${palette.steps.join(', ')})`;
}

function declarations(
  collection: PaletteCollection,
  palette: Palette,
  scheme: PaletteScheme,
  indent: string,
) {
  const tokens = paletteTokens(palette, scheme);
  return [
    ...(isGlass(collection) ? [`${indent}--swipeui-material: glass;`] : []),
    ...PALETTE_TOKENS.map((token) => `${indent}--color-${token}: ${tokens[token]};`),
  ].join('\n');
}

function entries(palette: Palette, scheme: PaletteScheme, indent: string) {
  const tokens = paletteTokens(palette, scheme);
  return PALETTE_TOKENS.map((token) => `${indent}'--color-${token}': '${tokens[token]}',`).join(
    '\n',
  );
}

/** Where a palette's theme code goes. */
export type ThemeCodeTarget = 'theme-file' | 'theme-provider';

/**
 * The palette as SwipeUI theme code, in both schemes. The theme file version replaces matching
 * `--color-*` lines in `swipeui-theme.css`; the `ThemeProvider` version applies the same values at
 * runtime through `overrides`. Status colours (success, warning, info, destructive) and the scrim
 * are left out, so they keep the theme's values.
 *
 * A glass palette also turns the Glass material on: `--swipeui-material: glass` in the theme file,
 * or `GlassThemeProvider` around the app. The Pro `glass-theme` item draws the glass on SwipeUI's
 * surfaces; without it they stay solid, and the free `GlassSurface` still makes glass of your own.
 */
export function themeCode(
  collection: PaletteCollection,
  palette: Palette,
  target: ThemeCodeTarget,
): string {
  const glass = isGlass(collection);
  if (target === 'theme-file')
    return [
      `/* ${label(collection, palette)}`,
      '   In swipeui-theme.css, replace these lines inside @variant light and',
      ...(glass
        ? [
            '   @variant dark. Leave every other line as it is. The material line',
            '   turns on the Glass material: the Pro glass-theme item draws it on',
            '   every surface, and the free GlassSurface makes glass of your own. */',
          ]
        : ['   @variant dark. Leave every other line as it is. */']),
      '@variant light {',
      declarations(collection, palette, 'light', '  '),
      '}',
      '',
      '@variant dark {',
      declarations(collection, palette, 'dark', '  '),
      '}',
      '',
    ].join('\n');
  const name = variableName(palette);
  return [
    `// ${label(collection, palette)}`,
    "import { ThemeProvider } from '@/components/swipeui/lib/theme';",
    ...(glass
      ? [
          '// Glass on every surface: the Pro glass-theme item.',
          "import { GlassThemeProvider } from '@/components/swipeui/lib/glass-theme';",
        ]
      : []),
    '',
    `const ${name} = {`,
    '  light: {',
    entries(palette, 'light', '    '),
    '  },',
    '  dark: {',
    entries(palette, 'dark', '    '),
    '  },',
    '};',
    '',
    `<ThemeProvider overrides={${name}}>`,
    ...(glass
      ? ['  <GlassThemeProvider material="glass">', '    <App />', '  </GlassThemeProvider>']
      : ['  <App />']),
    '</ThemeProvider>;',
    '',
  ].join('\n');
}

/**
 * Plain colour formats, for any stack. `gradient` is the CSS gradient a gradient collection's slide
 * shows (see {@link paletteGradient}).
 */
export type ColourFormat = 'hex' | 'css' | 'tailwind' | 'json' | 'gradient';

/** The palette's colours alone, in the order the slide prints them. */
export function colourCode(
  collection: PaletteCollection,
  palette: Palette,
  format: ColourFormat,
): string {
  const { steps } = palette;
  switch (format) {
    case 'hex':
      return `${steps.join('\n')}\n`;
    case 'css':
      return `:root {\n${steps.map((step, i) => `  --${palette.id}-${i + 1}: ${step};`).join('\n')}\n}\n`;
    case 'tailwind':
      return `@theme {\n${steps.map((step, i) => `  --color-${palette.id}-${i + 1}: ${step};`).join('\n')}\n}\n`;
    case 'json':
      return `${JSON.stringify(
        {
          name: palette.name,
          collection: collection.title,
          colors: steps,
          ...(collection.gradient ? { angle: collection.gradient.angle } : {}),
        },
        null,
        2,
      )}\n`;
    case 'gradient':
      return `background: ${paletteGradient(collection, palette) ?? `linear-gradient(180deg, ${steps.join(', ')})`};\n`;
  }
}

/**
 * A request to paste into an AI editor. It links the palette's markdown page, which has its exact
 * colour lines, so it works with or without the SwipeUI design skill and MCP server.
 */
export function palettePrompt(collection: PaletteCollection, palette: Palette): string {
  const glass = isGlass(collection);
  return `Add the SwipeUI palette ${palette.name} (${collection.slug}/${palette.id}) to this app's theme. Take its ${glass ? 'colour and material' : 'colour'} lines from ${paletteUrl(collection, palette)}.md and follow the swipeui-design skill's palettes reference if you have it: show me the diff first, change only those lines in swipeui-theme.css for light and dark, and keep success, warning, info and destructive as they are.${glass ? ' It is a glass palette, so its lines turn on the Glass material.' : ''}`;
}
