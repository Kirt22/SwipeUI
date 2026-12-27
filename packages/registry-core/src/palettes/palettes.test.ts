import { describe, expect, it } from 'vitest';
import { SUCCESS_BASE } from '../success-palette.ts';
import { contrast, luminance, lowestContrast, mix } from './color.ts';
import {
  PALETTE_COLLECTIONS,
  PALETTE_REFS,
  findCollection,
  findPalette,
} from './collections/index.ts';
import { apricotPetrol } from './collections/apricot-petrol.ts';
import { brandAligned } from './collections/brand-aligned.ts';
import { evolution } from './collections/evolution.ts';
import { liquidGlass } from './collections/liquid-glass.ts';
import { minimalSpectrum } from './collections/minimal-spectrum.ts';
import { siliconSunset } from './collections/silicon-sunset.ts';
import {
  KEPT_TOKENS,
  PALETTE_TOKENS,
  contrastReport,
  paletteAccent,
  paletteBackdrop,
  paletteLightest,
  paletteOverrides,
  paletteTokens,
  stepUsage,
} from './roles.ts';
import {
  gradientPaletteSchema,
  pairPaletteSchema,
  paletteCollectionSchema,
  paletteSchema,
  setPaletteSchema,
} from './schema.ts';
import { collectionSlides, posterSlide } from './slides.ts';
import {
  DARK_BASE,
  PALE_END,
  darkestFirst,
  isGradient,
  isPair,
  isSet,
  lightestFirst,
  pairParts,
  paletteTone,
  setParts,
  themeRamp,
} from './tone.ts';

const schemes = ['light', 'dark'] as const;
const all = PALETTE_COLLECTIONS.flatMap((collection) =>
  collection.palettes.map((palette) => ({ collection, palette })),
);

describe('data', () => {
  it('every collection matches the schema', () => {
    for (const collection of PALETTE_COLLECTIONS)
      expect(paletteCollectionSchema.parse(collection)).toEqual(collection);
  });

  it('Minimal Spectrum keeps the post order and the printed names', () => {
    expect(minimalSpectrum.palettes.map((palette) => palette.name)).toEqual([
      'Void',
      'Orbit',
      'Radiance',
      'Plasma',
      'Fusion',
      'Ignition',
      'Flare',
      'Aurora',
      'Dusk',
      'Dawn',
    ]);
    for (const palette of minimalSpectrum.palettes)
      expect(palette.id).toBe(palette.name.toLowerCase());
    expect(minimalSpectrum.material).toBeUndefined();
  });

  it('Liquid Glass keeps the post order, the printed names and its material', () => {
    expect(liquidGlass.palettes.map((palette) => palette.name)).toEqual([
      'Frost',
      'Aqua',
      'Nova',
      'Orchid',
      'Flux',
      'Solar',
      'Lime',
      'Cyan',
      'Aurora',
      'Haze',
    ]);
    for (const palette of liquidGlass.palettes) {
      expect(palette.id).toBe(palette.name.toLowerCase());
      // Printed from the palest tint to the vivid colour.
      expect(palette.steps[0]).toBe(paletteLightest(palette));
    }
    expect(liquidGlass.material).toBe('glass');
  });

  it('Evolution keeps the post order, the printed names and its gradient', () => {
    expect(evolution.palettes.map((palette) => palette.name)).toEqual([
      'Molten',
      'First Life',
      'Oxygen',
      'Snowball',
      'First Eyes',
      'Coal Forest',
      'Last Sunset',
      'Ice Age',
      'Harvest',
      'Tonight',
    ]);
    for (const palette of evolution.palettes) {
      expect(palette.id).toBe(palette.name.toLowerCase().replace(' ', '-'));
      // From, via, via and to, as printed: a gradient's colours, not a ramp.
      expect(palette.steps).toHaveLength(4);
      expect(isGradient(palette)).toBe(true);
    }
    expect(evolution.gradient).toEqual({ angle: 180 });
    expect(evolution.material).toBeUndefined();
    // A gradient collection may hold dark and light palettes side by side.
    expect(new Set(evolution.palettes.map(paletteTone))).toEqual(new Set(['dark', 'light']));
  });

  it('Brand Aligned keeps the post order, the printed names and each main colour', () => {
    expect(brandAligned.palettes.map((palette) => palette.name)).toEqual([
      'Apple',
      'Spotify',
      'Figma',
      'Airbnb',
      'Dropbox',
      'Stripe',
      'Discord',
      'Slack',
      'Duolingo',
      'Asana',
    ]);
    for (const palette of brandAligned.palettes) {
      expect(palette.id).toBe(palette.name.toLowerCase());
      // Four colours as printed, in no order of lightness, and the one the buttons take.
      expect(palette.steps).toHaveLength(4);
      expect(isSet(palette)).toBe(true);
      expect(isGradient(palette)).toBe(false);
      expect('main' in palette && palette.steps.includes(palette.main)).toBe(true);
    }
    expect(brandAligned.gradient).toBeUndefined();
    expect(brandAligned.material).toBeUndefined();
  });

  it('Silicon Sunset and Apricot and Petrol are colour pairs, with the post in their slides', () => {
    expect(siliconSunset.pair?.slides.map((slide) => slide.name)).toEqual([
      'Sunset',
      'Computer',
      'Bridge',
      'Floppy',
      'Highway',
      'Keyboard',
      'Campus',
      'Satellite',
      'Violet',
      'Typography',
    ]);
    expect(apricotPetrol.pair?.slides.map((slide) => slide.name)).toEqual([
      'Apricot',
      'Citrus',
      'Architecture',
      'Glass',
      'Coast',
      'Balloon',
      'Botanical',
      'Shell',
      'Petrol',
      'Typography',
    ]);
    for (const collection of [siliconSunset, apricotPetrol]) {
      const [palette] = collection.palettes;
      expect(collection.palettes).toHaveLength(1);
      expect(palette && isPair(palette)).toBe(true);
      expect(palette && (isSet(palette) || isGradient(palette))).toBe(false);
      // A pair's slides are shown whole, and every one opens its one palette.
      expect(collection.slide.artHeight).toBe(collection.slide.height);
      expect(collectionSlides(collection).map((slide) => slide.palette)).toEqual(
        Array.from({ length: 10 }, () => palette),
      );
      expect(palette && posterSlide(collection, palette).id).toBe(collection.pair?.poster);
    }
    // Silicon Sunset's slides print its shades as exact swatches: the palest and the deepest are
    // kept. Apricot and Petrol's are soft photographs, so only its two codes are.
    const [sunset] = siliconSunset.palettes;
    const [petrol] = apricotPetrol.palettes;
    expect(sunset && pairParts(sunset)).toEqual({
      light: '#F8A36C',
      deep: '#534080',
      pale: '#FFF1E4',
      dark: '#251B40',
    });
    const apricot = petrol && pairParts(petrol);
    expect(apricot?.light).toBe('#FFC486');
    expect(apricot?.deep).toBe('#103D40');
    // Petrol is dark enough to be dark mode's screen as printed; the pale screen is worked out.
    expect(apricot?.dark).toBe('#103D40');
    expect(luminance(apricot?.pale ?? '#000000')).toBeGreaterThanOrEqual(PALE_END);
  });

  it('refuses a colour pair without a post, or a post with more than the pair', () => {
    const [pair] = siliconSunset.palettes;
    expect(pairPaletteSchema.safeParse(pair).success).toBe(true);
    expect(pairPaletteSchema.safeParse({ ...pair, steps: ['#F8A36C', '#F8A36C'] }).success).toBe(
      false,
    );
    // Shades come after the two colours: the palest, then the deepest.
    expect(
      pairPaletteSchema.safeParse({ ...pair, steps: ['#F8A36C', '#534080', '#251B40', '#FFF1E4'] })
        .success,
    ).toBe(false);
    const { pair: _post, ...withoutPost } = siliconSunset;
    expect(paletteCollectionSchema.safeParse(withoutPost).success).toBe(false);
    expect(
      paletteCollectionSchema.safeParse({
        ...siliconSunset,
        palettes: [...siliconSunset.palettes, ...apricotPetrol.palettes],
      }).success,
    ).toBe(false);
    expect(
      paletteCollectionSchema.safeParse({
        ...siliconSunset,
        pair: { ...siliconSunset.pair, poster: 'nope' },
      }).success,
    ).toBe(false);
    expect(
      paletteCollectionSchema.safeParse({ ...minimalSpectrum, pair: siliconSunset.pair }).success,
    ).toBe(false);
  });

  it('lists the newest collection first', () => {
    expect(PALETTE_COLLECTIONS.map((collection) => collection.slug)).toEqual([
      'silicon-sunset',
      'apricot-petrol',
      'brand-aligned',
      'floral',
      'galaxy-black-hole',
      'evolution',
      'liquid-glass',
      'minimal-spectrum',
    ]);
  });

  it('has one reference per palette and finds them again', () => {
    expect(new Set(PALETTE_REFS).size).toBe(all.length);
    expect(PALETTE_REFS[0]).toBe('silicon-sunset/sunset-and-violet');
    expect(findPalette('minimal-spectrum/dawn')?.palette.name).toBe('Dawn');
    expect(findPalette('minimal-spectrum/nope')).toBeUndefined();
    expect(findPalette('nope/void')).toBeUndefined();
    expect(findCollection('minimal-spectrum')).toBe(minimalSpectrum);
  });

  it('takes colours darkest or lightest first, and refuses them out of order', () => {
    const void_ = minimalSpectrum.palettes[0];
    expect(paletteSchema.safeParse(void_).success).toBe(true);
    expect(paletteSchema.safeParse({ ...void_, steps: void_?.steps.toReversed() }).success).toBe(
      true,
    );
    const [first, second, ...rest] = void_?.steps ?? [];
    expect(paletteSchema.safeParse({ ...void_, steps: [second, first, ...rest] }).success).toBe(
      false,
    );
    expect(
      paletteSchema.safeParse({ ...void_, steps: [...rest.toReversed(), first, second] }).success,
    ).toBe(false);
  });

  it('refuses colours in lowercase, or not five', () => {
    const void_ = minimalSpectrum.palettes[0];
    expect(
      paletteSchema.safeParse({ ...void_, steps: void_?.steps.map((step) => step.toLowerCase()) })
        .success,
    ).toBe(false);
    expect(paletteSchema.safeParse({ ...void_, steps: void_?.steps.slice(0, 4) }).success).toBe(
      false,
    );
    expect(
      paletteCollectionSchema.safeParse({
        ...minimalSpectrum,
        palettes: [void_, void_],
      }).success,
    ).toBe(false);
  });

  it('keeps the slug `page` for the palettes index after its first page', () => {
    expect(paletteCollectionSchema.safeParse({ ...minimalSpectrum, slug: 'page' }).success).toBe(
      false,
    );
  });

  it("takes a gradient's four colours only in a gradient collection", () => {
    const [molten] = evolution.palettes;
    const [void_] = minimalSpectrum.palettes;
    if (!molten || !void_) throw new Error('Missing palettes.');
    // Any order: a gradient can run dark to light and back.
    expect(gradientPaletteSchema.safeParse(molten).success).toBe(true);
    expect(paletteSchema.safeParse(molten).success).toBe(false);
    expect(gradientPaletteSchema.safeParse(void_).success).toBe(false);
    for (const collection of [
      { ...evolution, palettes: [molten, void_] },
      { ...minimalSpectrum, palettes: [void_, molten] },
      { ...evolution, gradient: undefined },
    ])
      expect(paletteCollectionSchema.safeParse(collection).success).toBe(false);
  });

  it("takes a colour set's four colours and main one only in a colour set", () => {
    const [apple, spotify] = brandAligned.palettes;
    const [molten] = evolution.palettes;
    const [void_] = minimalSpectrum.palettes;
    if (!apple || !spotify || !molten || !void_) throw new Error('Missing palettes.');
    expect(setPaletteSchema.safeParse(apple).success).toBe(true);
    // The main colour is one of the four, and a set palette is neither a gradient nor five steps.
    expect(setPaletteSchema.safeParse({ ...apple, main: '#123456' }).success).toBe(false);
    expect(gradientPaletteSchema.safeParse(apple).success).toBe(false);
    expect(paletteSchema.safeParse(apple).success).toBe(false);
    for (const collection of [
      { ...brandAligned, palettes: [apple, molten] },
      { ...brandAligned, palettes: [apple, void_] },
      { ...brandAligned, gradient: { angle: 180 } },
      { ...evolution, palettes: [molten, apple] },
    ])
      expect(paletteCollectionSchema.safeParse(collection).success).toBe(false);
    // A set's palettes may differ in tone: Spotify has a pale end, Figma none.
    expect(
      paletteCollectionSchema.safeParse({ ...brandAligned, palettes: [apple, spotify] }).success,
    ).toBe(true);
  });

  it('prints every palette in a collection the same way, all dark or all light', () => {
    const [void_, orbit] = minimalSpectrum.palettes;
    const [frost] = liquidGlass.palettes;
    if (!void_ || !orbit || !frost) throw new Error('Missing palettes.');
    const flipped = { ...orbit, steps: orbit.steps.toReversed() as typeof orbit.steps };
    expect(lightestFirst(flipped)).toBe(true);
    for (const palettes of [
      [void_, flipped],
      [void_, frost],
    ])
      expect(paletteCollectionSchema.safeParse({ ...minimalSpectrum, palettes }).success).toBe(
        false,
      );
  });
});

describe('tone', () => {
  it('reads a dark palette from its near-black base, and a light one from its pale end', () => {
    for (const palette of minimalSpectrum.palettes) {
      expect(paletteTone(palette)).toBe('dark');
      expect(darkestFirst(palette)).toEqual(palette.steps);
      expect(paletteAccent(palette)).toBe(palette.steps[3]);
    }
    for (const palette of liquidGlass.palettes) {
      expect(paletteTone(palette)).toBe('light');
      expect(darkestFirst(palette)).toEqual(palette.steps.toReversed());
      expect(paletteAccent(palette)).toBe(palette.steps[4]);
    }
  });

  it('reads each gradient by its darkest colour, and knows it by a printed colour', () => {
    const tones = Object.fromEntries(evolution.palettes.map((p) => [p.id, paletteTone(p)]));
    expect(tones).toEqual({
      molten: 'dark',
      'first-life': 'light',
      oxygen: 'light',
      snowball: 'light',
      'first-eyes': 'light',
      'coal-forest': 'dark',
      'last-sunset': 'dark',
      'ice-age': 'light',
      harvest: 'light',
      tonight: 'dark',
    });
    for (const palette of evolution.palettes) {
      const sorted = darkestFirst(palette);
      // A dark gradient's accent is its brightest colour; a light one's, its deepest.
      expect(paletteAccent(palette)).toBe(
        paletteTone(palette) === 'dark' ? sorted.at(-1) : sorted[0],
      );
      expect(paletteLightest(palette)).toBe(sorted.at(-1));
    }
  });

  it("reads a colour set's parts: the main colour, a very dark one, a pale end and the rest", () => {
    const parts = Object.fromEntries(brandAligned.palettes.map((p) => [p.id, setParts(p)]));
    expect(parts.apple).toEqual({
      main: '#0071E3',
      dark: '#000000',
      pale: '#F5F5F7',
      others: ['#B8BEC3'],
    });
    expect(parts.dropbox).toEqual({
      main: '#0061FF',
      dark: '#0C1E7F',
      pale: '#FFFFFF',
      others: ['#BDEAFF'],
    });
    // No very dark colour: the text and dark mode's screen are shades of the main colour.
    expect(parts.duolingo).toEqual({
      main: '#58CC02',
      pale: '#FFFFFF',
      others: ['#FFD600', '#FF9600'],
    });
    // Neither end: four strong colours.
    expect(parts.figma).toEqual({ main: '#A259FF', others: ['#F7762E', '#1ABCFE', '#0ACF83'] });
    expect(
      setParts(
        minimalSpectrum.palettes[0] ?? { steps: ['#000000', '#000000', '#000000', '#000000'] },
      ),
    ).toBeUndefined();
    for (const palette of brandAligned.palettes) {
      expect(paletteAccent(palette)).toBe('main' in palette ? palette.main : undefined);
      expect(paletteTone(palette)).toBe(setParts(palette)?.pale === undefined ? 'dark' : 'light');
    }
  });

  it('gives five-colour palettes their own steps as the theme ramp', () => {
    for (const palette of minimalSpectrum.palettes)
      expect(themeRamp(palette)).toEqual(palette.steps);
    for (const palette of liquidGlass.palettes)
      expect(themeRamp(palette)).toEqual(palette.steps.toReversed());
  });

  it("works out a gradient's fifth step: a highlight for a dark one, a middle step for a light one", () => {
    for (const palette of evolution.palettes) {
      const ramp = themeRamp(palette);
      const sorted = darkestFirst(palette);
      // Every printed colour stays, darkest first, and the ramp rises.
      expect(ramp.filter((step) => palette.steps.includes(step as never))).toEqual(sorted);
      for (let i = 1; i < 5; i += 1)
        expect(luminance(ramp[i] ?? '')).toBeGreaterThanOrEqual(luminance(ramp[i - 1] ?? ''));
      if (luminance(sorted[0] ?? '') <= DARK_BASE)
        expect(ramp[4]).toBe(mix('#ffffff', sorted[3] ?? '', 0.5));
      else if (luminance(sorted[3] ?? '') >= PALE_END) {
        // The palest printed colour stays the screen, and the deepest the buttons.
        expect(ramp[0]).toBe(sorted[0]);
        expect(ramp[4]).toBe(sorted[3]);
      } else {
        // Neither end is a screen: a deep shade of the darkest colour becomes one.
        expect(ramp.slice(1)).toEqual(sorted);
        expect(luminance(ramp[0])).toBeLessThanOrEqual(DARK_BASE);
        expect(paletteTone(palette)).toBe('dark');
      }
    }
  });
});

describe.each(all)('$collection.slug/$palette.id', ({ palette }) => {
  it.each(schemes)('%s: sets every palette token, in lowercase hex', (scheme) => {
    const tokens = paletteTokens(palette, scheme);
    expect(Object.keys(tokens)).toEqual([...PALETTE_TOKENS]);
    for (const token of PALETTE_TOKENS)
      expect(tokens[token]).toMatch(token === 'glass-tint' ? /^#[0-9a-f]{8}$/ : /^#[0-9a-f]{6}$/);
    for (const kept of KEPT_TOKENS) expect(kept in tokens).toBe(false);
  });

  it.each(schemes)('%s: every text pair reads at AA (4.5:1), on glass too', (scheme) => {
    for (const check of contrastReport(palette, scheme))
      expect(
        check.ratio,
        `${scheme}: ${check.foreground} on ${check.background} is ${check.ratio.toFixed(2)}:1`,
      ).toBeGreaterThanOrEqual(4.5);
  });

  it('dark: success (#66FF00, never changed) reads on the dark surfaces', () => {
    const tokens = paletteTokens(palette, 'dark');
    for (const background of ['background', 'card', 'surface-elevated'] as const)
      expect(contrast(SUCCESS_BASE, tokens[background])).toBeGreaterThanOrEqual(4.5);
  });

  it('uses its own colours for the main roles', () => {
    const printed = palette.steps.map((step) => step.toLowerCase());
    const ramp = themeRamp(palette).map((step) => step.toLowerCase());
    const dark = paletteTokens(palette, 'dark');
    const light = paletteTokens(palette, 'light');
    const usage = (scheme: 'light' | 'dark', colour = '') =>
      stepUsage(palette, scheme)[printed.indexOf(colour)];
    // A mid-tone gradient's screen is a deep shade of its darkest colour (see themeRamp).
    const ownBase = printed.includes(ramp[0] ?? '');
    const parts = setParts(palette);
    const pair = pairParts(palette);
    if (pair) {
      // A colour pair: its deep colour is light mode's button and its light colour dark mode's, and
      // the other fills secondary buttons where it isn't the screen; its pale and dark parts are
      // the screens and the text.
      const [deep, shine] = [pair.deep.toLowerCase(), pair.light.toLowerCase()];
      expect(shine).not.toBe(deep);
      expect(light.primary).toBe(deep);
      expect(light.secondary).toBe(shine);
      expect(dark.primary).toBe(shine);
      expect(light.background).toBe(pair.pale.toLowerCase());
      expect(dark.foreground).toBe(pair.pale.toLowerCase());
      expect(dark.background).toBe(pair.dark.toLowerCase());
      expect(light.foreground).toBe(pair.dark.toLowerCase());
      if (pair.dark !== pair.deep) expect(dark.secondary).toBe(deep);
      expect(usage('light', deep)).toEqual(expect.arrayContaining(['primary', 'chart-1']));
      expect(usage('dark', shine)).toEqual(expect.arrayContaining(['primary', 'chart-1']));
    } else if (parts) {
      // A colour set: its main colour is the button in both schemes, and its own ends, where it
      // has them, are the screens and the text.
      const main = parts.main.toLowerCase();
      expect(light.primary).toBe(main);
      expect(dark.primary).toBe(main);
      expect(usage('light', main)).toEqual(expect.arrayContaining(['primary', 'chart-1']));
      expect(usage('dark', main)).toEqual(expect.arrayContaining(['primary', 'chart-1']));
      if (parts.pale) {
        expect(light.background).toBe(parts.pale.toLowerCase());
        expect(dark.foreground).toBe(parts.pale.toLowerCase());
      }
      if (parts.dark) {
        expect(dark.background).toBe(parts.dark.toLowerCase());
        expect(light.foreground).toBe(parts.dark.toLowerCase());
      }
    } else if (paletteTone(palette) === 'dark') {
      // The base is dark mode's screen and light mode's text; the accent is the button.
      expect(printed).toEqual(expect.arrayContaining([ramp[1], ramp[3]]));
      expect(ownBase || isGradient(palette)).toBe(true);
      expect(dark.background).toBe(ramp[0]);
      expect(dark.secondary).toBe(ramp[1]);
      expect(dark.primary).toBe(ramp[3]);
      expect([ramp[2], ramp[3]]).toContain(light.primary);
      expect(light.foreground).toBe(ramp[0]);
      if (ownBase)
        expect(usage('dark', ramp[0])).toEqual(expect.arrayContaining(['background', 'surface']));
      expect(usage('dark', ramp[3])).toEqual(expect.arrayContaining(['primary', 'ring']));
    } else {
      // The pale end is light mode's screen and dark mode's text, and the vivid end is the button
      // (or, in dark mode where it reads better, the step beside it).
      expect(printed).toEqual(expect.arrayContaining([ramp[0], ramp[4]]));
      expect(light.background).toBe(ramp[4]);
      expect(light.secondary).toBe(ramp[3]);
      expect(light.primary).toBe(ramp[0]);
      expect(dark.foreground).toBe(ramp[4]);
      expect([ramp[1], ramp[0]]).toContain(dark.primary);
      expect(usage('light', ramp[4])).toEqual(expect.arrayContaining(['background', 'surface']));
      expect(usage('light', ramp[0])).toEqual(expect.arrayContaining(['primary', 'chart-1']));
    }
  });

  it.each(schemes)('%s: fields and empty checkboxes stand out at 3:1', (scheme) => {
    const tokens = paletteTokens(palette, scheme);
    expect(lowestContrast(tokens.input, [tokens.background, tokens.card])).toBeGreaterThanOrEqual(
      3,
    );
  });

  it.each(schemes)('%s: text reads at AA on the backdrop behind glass', (scheme) => {
    const tokens = paletteTokens(palette, scheme);
    for (const colour of paletteBackdrop(palette, scheme))
      expect(
        lowestContrast(colour, [
          tokens.foreground,
          tokens['muted-foreground'],
          tokens['tab-active'],
        ]),
        `${scheme}: ${colour}`,
      ).toBeGreaterThanOrEqual(4.5);
  });

  it('gives ThemeProvider overrides for both schemes', () => {
    const overrides = paletteOverrides(palette);
    for (const scheme of schemes) {
      expect(Object.keys(overrides[scheme])).toEqual(
        PALETTE_TOKENS.map((token) => `--color-${token}`),
      );
      expect(overrides[scheme]['--color-primary']).toBe(paletteTokens(palette, scheme).primary);
    }
  });
});
