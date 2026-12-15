import { describe, expect, it } from 'vitest';
import { presetFixture, reusablesCss, uniwindMetro } from './test/fixtures.ts';
import { applyTheme, planTheme } from './theme.ts';
import {
  extraThemeNames,
  inspectTheme,
  planThemeFile,
  readThemeFile,
  removePreset,
  serializeTheme,
  themeValues,
  variantNodes,
  writePreset,
} from './theme-file.ts';
import { planExtraThemes, registeredThemes, uniwindTypes } from './theme-metro.ts';

const standard = presetFixture('ink');
const cinema = presetFixture('cinema');

describe('owned theme file', () => {
  it.each(['ink', 'cinema', 'ride', 'tempo', 'cupertino'])(
    'initializes %s from a clean app and remains idempotent',
    (name) => {
      const preset = presetFixture(name);
      const first = planThemeFile('', undefined, {}, preset);
      const doc = readThemeFile(first.themeCss);
      expect(doc.base).toBe(name);
      expect(themeValues(doc, 'light')['color-primary']).toBe(
        preset.cssVars.light['color-primary'],
      );
      expect(themeValues(doc, 'dark')['color-background']).toBe(
        preset.cssVars.dark['color-background'],
      );
      expect(first.themeCss).toContain(`--swipeui-base-preset: ${name}`);
      expect(first.globalCss.match(/swipeui-theme\.css/g)).toHaveLength(1);
      expect(planThemeFile(first.globalCss, first.themeCss, {}, preset)).toMatchObject({
        globalCss: first.globalCss,
        themeCss: first.themeCss,
      });
    },
  );

  it('adds component roles to an existing file while preserving customized geometry and material', () => {
    const first = planThemeFile('', undefined, {}, standard);
    const oldFile = first.themeCss.replace(
      /^ +--(?:radius-demo-action|radius-field|swipeui-material):.*\n/gm,
      '',
    );
    const migrated = planThemeFile(first.globalCss, oldFile, {}, standard);
    const doc = readThemeFile(migrated.themeCss);
    expect(themeValues(doc, 'light')).toMatchObject({
      'radius-demo-action': '9999px',
      'radius-field': '10px',
      'swipeui-material': 'preset',
    });
    variantNodes(doc.root)
      .get('light')
      ?.walkDecls('--swipeui-material', (node) => {
        node.value = 'glass';
      });
    writePreset(doc, cinema, { extra: false, previous: standard });
    expect(themeValues(doc, 'light')).toMatchObject({
      'radius-demo-action': '4px',
      'radius-field': '4px',
      'swipeui-material': 'glass',
    });
    expect(themeValues(doc, 'dark')['swipeui-material']).toBe('preset');
  });

  it('moves old inline definitions while preserving edits, unrelated CSS and scoped selectors', () => {
    const legacy = applyTheme('', planTheme('', {}).block).replace(
      '--color-primary: #2b54e0;',
      '--color-primary: #663399;',
    );
    const css = `${legacy}\n/* App-owned styles */\n.brand { --color-primary: red; }\n@utility screen-gap { gap: 12px; }`;
    const first = planThemeFile(css, undefined, {}, standard);
    expect(first.globalCss).toContain('.brand { --color-primary: red; }');
    expect(first.globalCss).toContain('@utility screen-gap');
    expect(first.globalCss).not.toContain('swipeui:theme:start');
    expect(themeValues(readThemeFile(first.themeCss), 'light')['color-primary']).toBe('#663399');
    expect(planThemeFile(first.globalCss, first.themeCss, {}, standard).themeCss).toBe(
      first.themeCss,
    );
  });

  it('keeps Reusables values and HeroUI meanings while adding complete sets', () => {
    const reusables = planThemeFile(reusablesCss, undefined, {}, standard);
    expect(themeValues(readThemeFile(reusables.themeCss), 'light')['color-background']).toBe(
      'oklch(1 0 0)',
    );
    const hero = planThemeFile(
      "@import 'tailwindcss';\n@import 'uniwind';\n@import 'heroui-native/styles';",
      undefined,
      { 'heroui-native': '1.0.11' },
      standard,
    );
    const values = themeValues(readThemeFile(hero.themeCss), 'light');
    expect(values['color-primary']).toBe('var(--accent)');
    expect(values['color-muted']).toBe('var(--muted)');
    expect(values['color-accent']).toBe('var(--accent)');
  });

  it('preserves edited values and comments on set, and overwrites only when requested', () => {
    const first = planThemeFile('', undefined, {}, standard);
    const doc = readThemeFile(`/* before */\n${first.themeCss}\n/* after */`);
    variantNodes(doc.root)
      .get('light')
      ?.walkDecls('--color-primary', (node) => {
        node.value = '#663399';
      });
    writePreset(doc, cinema, { extra: false, previous: standard });
    expect(themeValues(doc, 'light')['color-primary']).toBe('#663399');
    expect(themeValues(doc, 'light')['color-background']).toBe(
      cinema.cssVars.light['color-background'],
    );
    const result = serializeTheme(doc);
    expect(result).toContain('/* before */');
    expect(result).toContain('/* after */');
    writePreset(doc, cinema, { extra: false, overwrite: true });
    expect(themeValues(doc, 'light')['color-primary']).toBe(cinema.cssVars.light['color-primary']);
  });

  it('adds, preserves and removes extra presets without removing the base', () => {
    const doc = readThemeFile(planThemeFile('', undefined, {}, standard).themeCss);
    writePreset(doc, cinema, { extra: true });
    expect(extraThemeNames(doc)).toEqual(['cinema-light', 'cinema-dark']);
    variantNodes(doc.root)
      .get('cinema-light')
      ?.walkDecls('--color-primary', (node) => {
        node.value = '#663399';
      });
    writePreset(doc, cinema, { extra: true });
    expect(themeValues(doc, 'cinema-light')['color-primary']).toBe('#663399');
    expect(
      Object.keys(inspectTheme(serializeTheme(doc)).variants.get('cinema-light') ?? {}).sort(),
    ).toEqual(Object.keys(themeValues(doc, 'light')).sort());
    expect(() => removePreset(doc, 'ink')).toThrow(/base preset/);
    removePreset(doc, 'cinema');
    expect(extraThemeNames(doc)).toEqual([]);
  });

  it('reports the static theme values with the variants', () => {
    const theme = inspectTheme(planThemeFile('', undefined, {}, standard).themeCss);
    expect(theme.base).toBe('ink');
    expect(Object.keys(theme.statics).some((key) => key.startsWith('radius-'))).toBe(true);
    expect(theme.variants.has('light') && theme.variants.has('dark')).toBe(true);
  });

  it('uses shared platform aliases so editing a font role affects both platforms', () => {
    const doc = readThemeFile(planThemeFile('', undefined, {}, standard).themeCss);
    expect(themeValues(doc, 'light')['font-display']).toBe('var(--swipeui-system-sans)');
    expect(serializeTheme(doc)).toContain('--swipeui-system-sans: sans-serif');
    expect(serializeTheme(doc)).not.toContain('--font-display: sans-serif');
    variantNodes(doc.root)
      .get('light')
      ?.walkDecls('--font-display', (node) => {
        node.value = 'LoadedFace';
      });
    writePreset(doc, cinema, { extra: false, previous: standard });
    expect(themeValues(doc, 'light')['font-display']).toBe('LoadedFace');
  });

  it('refuses malformed markers and CSS rather than writing a partial migration', () => {
    expect(() => readThemeFile('/* swipeui:theme:start */')).toThrow(/marker/);
    expect(() => planThemeFile('@layer theme {', undefined, {}, standard)).toThrow(/parsed/);
    expect(() => readThemeFile(':root { --custom: 1; }')).toThrow(/markers/);
  });
});

describe('safe Metro extraThemes edits', () => {
  it('adds names to a literal wrapper and preserves other options and custom names', () => {
    const edit = planExtraThemes(uniwindMetro, ['cinema-light', 'cinema-dark']);
    expect(edit.action).toBe('update');
    if (edit.action !== 'update') return;
    expect(registeredThemes(edit.content)).toEqual(['cinema-light', 'cinema-dark']);
    expect(edit.content).toContain("cssEntryFile: './global.css'");
    expect(planExtraThemes(edit.content, ['cinema-light']).action).toBe('unchanged');
    const added = planExtraThemes(edit.content, ['custom-light']);
    if (added.action !== 'update') throw new Error('expected a second update');
    const removed = planExtraThemes(added.content, [], ['cinema-light', 'cinema-dark']);
    if (removed.action !== 'update') throw new Error('expected removal');
    expect(registeredThemes(removed.content)).toEqual(['custom-light']);
  });

  it.each([
    'module.exports = withUniwindConfig(config, options);',
    'module.exports = withUniwindConfig(config, { ...options });',
    'module.exports = withUniwindConfig(config, { extraThemes: [...themes] });',
    'module.exports = withUniwindConfig(config, { [key]: [] });',
    'not valid javascript',
  ])('prints a manual step for dynamic or unrecognized config', (source) => {
    expect(planExtraThemes(source, ['cinema-light']).action).toBe('manual');
  });
});

describe("Uniwind's types before Metro's first start", () => {
  it('writes the file Metro would: the default path, the extra themes and a literal dtsFile', () => {
    expect(uniwindTypes(uniwindMetro, './src/global.css')).toEqual({
      file: 'uniwind-types.d.ts',
      args: ['generate-artifacts', '--css', './src/global.css'],
    });
    const themed = planExtraThemes(uniwindMetro, ['ride-light', 'ride-dark']);
    if (themed.action !== 'update') throw new Error('expected an update');
    const custom = themed.content.replace(
      "cssEntryFile: './global.css'",
      "cssEntryFile: './global.css', dtsFile: './src/uniwind-types.d.ts'",
    );
    expect(uniwindTypes(custom, './global.css')).toEqual({
      file: 'src/uniwind-types.d.ts',
      args: [
        'generate-artifacts',
        '--css',
        './global.css',
        '--theme',
        'ride-light',
        '--theme',
        'ride-dark',
        '--dts',
        './src/uniwind-types.d.ts',
      ],
    });
  });

  it.each([
    'module.exports = getDefaultConfig(__dirname);',
    'module.exports = withUniwindConfig(config, options);',
    'module.exports = withUniwindConfig(config, { ...options });',
    'module.exports = withUniwindConfig(config, { dtsFile: path.join(root, "types.d.ts") });',
    "module.exports = withUniwindConfig(config, { dtsFile: '../types/uniwind.d.ts' });",
    "module.exports = withUniwindConfig(config, { dtsFile: '/tmp/uniwind.d.ts' });",
    'not valid javascript',
  ])('leaves it to Metro when it cannot read the options or the file is outside', (source) => {
    expect(uniwindTypes(source, './global.css')).toBeUndefined();
  });
});
