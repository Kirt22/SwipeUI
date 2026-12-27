import { fromOklab, luminance, mix, toOklab } from './color.ts';

/**
 * A palette's colours in the order its slide prints them: five, four (a gradient or a set), or a
 * colour pair's two, with two shades where its slides print them.
 */
type Steps =
  | readonly [string, string, string, string, string]
  | readonly [string, string, string, string]
  | readonly [string, string];

/**
 * What the tone of a palette depends on: its colours, a colour set's main one, and a colour pair's
 * names, which mark it as a pair.
 */
export type PaletteColours = {
  readonly steps: Steps;
  readonly main?: string;
  readonly names?: readonly [string, string];
};

/** The five steps a theme reads, darkest first (see {@link themeRamp}). */
export type Ramp = readonly [string, string, string, string, string];

/** Below this luminance, a palette's darkest colour can be dark mode's background. */
export const DARK_BASE = 0.05;

/** From this luminance up, a gradient's lightest colour can be light mode's background. */
export const PALE_END = 0.6;

const WHITE = '#ffffff';

/** Whether a palette is a gradient's four colours (from, via, via, to). */
export function isGradient(palette: PaletteColours): boolean {
  return palette.steps.length === 4 && palette.main === undefined && palette.names === undefined;
}

/** Whether a palette is a colour set's: four colours in no order of lightness and its main one. */
export function isSet(palette: PaletteColours): boolean {
  return palette.main !== undefined;
}

/** Whether a palette is a colour pair: two named colours, and the shades its slides print. */
export function isPair(palette: PaletteColours): boolean {
  return palette.names !== undefined;
}

/**
 * A colour pair's colours by what its theme does with them. `light` is the lighter of its two
 * colours: the buttons, links and active tab in dark mode, and the secondary buttons in light.
 * `deep` is the other: the buttons, links and active tab in light mode, and the surfaces of dark
 * mode. `pale` is light mode's screen and dark mode's text: the palest shade its slides print, or
 * a pale tint of the light colour. `dark` is dark mode's screen and light mode's text: the deepest
 * shade its slides print, else the deep colour itself when it is dark enough for a screen, else a
 * deep shade of it.
 */
export type PairParts = {
  readonly light: string;
  readonly deep: string;
  readonly pale: string;
  readonly dark: string;
};

/** A colour's hue at another OKLab lightness, its chroma scaled. */
function tone(colour: string, lightness: number, chroma: number): string {
  const [, a, b] = toOklab(colour);
  return fromOklab([lightness, a * chroma, b * chroma]);
}

/** A colour pair's colours by role (see {@link PairParts}); for any other palette, undefined. */
export function pairParts(palette: PaletteColours): PairParts | undefined {
  if (palette.names === undefined) return undefined;
  const [first, second, palest, deepest] = palette.steps;
  const [light, deep] = luminance(first) >= luminance(second) ? [first, second] : [second, first];
  return {
    light,
    deep,
    pale: palest ?? tone(light, 0.97, 0.25),
    dark: deepest ?? (luminance(deep) <= DARK_BASE ? deep : tone(deep, 0.22, 0.6)),
  };
}

/**
 * A colour set's colours by what its theme does with them. `main` is the buttons, links and active
 * tab. Of the other three, the darkest is `dark` when it is very dark: the text in light mode and
 * the screen in dark mode. The lightest is `pale` when it is pale enough for a screen: the screen
 * in light mode and the text in dark mode. The rest are `others`, in the slide's order: secondary
 * buttons and charts. A set without a dark or a pale colour has a shade of its main colour work
 * as one.
 */
export type SetParts = {
  readonly main: string;
  readonly dark?: string;
  readonly pale?: string;
  readonly others: readonly string[];
};

/** A colour set's colours by role (see {@link SetParts}); for any other palette, undefined. */
export function setParts(palette: PaletteColours): SetParts | undefined {
  const { main, steps } = palette;
  if (main === undefined) return undefined;
  const rest = steps.filter((step) => step !== main);
  const sorted = rest.toSorted((a, b) => luminance(a) - luminance(b));
  const darkest = sorted[0];
  const palest = sorted.at(-1);
  const dark = darkest !== undefined && luminance(darkest) <= DARK_BASE ? darkest : undefined;
  const pale = palest !== undefined && luminance(palest) >= PALE_END ? palest : undefined;
  return {
    main,
    ...(dark === undefined ? {} : { dark }),
    ...(pale === undefined ? {} : { pale }),
    others: rest.filter((step) => step !== dark && step !== pale),
  };
}

/**
 * Whether a slide prints its palette from the lightest colour to the darkest. A gradient's colours
 * follow the gradient instead, so never for one.
 */
export function lightestFirst(palette: { readonly steps: Steps }): boolean {
  const { steps } = palette;
  return steps.length === 5 && luminance(steps[0]) > luminance(steps[4]);
}

/**
 * A palette's colours darkest first, as a new list: five steps, or a gradient's, a set's or a
 * pair's by lightness.
 */
export function darkestFirst(palette: { readonly steps: Steps }): string[] {
  const { steps } = palette;
  if (steps.length !== 5) return [...steps].sort((a, b) => luminance(a) - luminance(b));
  return lightestFirst(palette) ? [...steps].reverse() : [...steps];
}

/**
 * A palette's tone. A dark palette rises from a near-black base, which dark mode uses as its
 * background (Minimal Spectrum). A light palette runs from pale tints to one vivid colour and has
 * no dark colour of its own, so its text and its dark mode are drawn from that vivid colour (Liquid
 * Glass). A gradient's tone is its theme ramp's (see {@link themeRamp}), so one collection can hold
 * both. A colour set is light when one of its colours is pale enough for a screen, and dark
 * otherwise; both its schemes are worked out from its parts (see {@link setParts}).
 */
export type PaletteTone = 'dark' | 'light';

/**
 * Whether a palette is dark or light: see {@link PaletteTone}. A colour pair counts as dark: its
 * scenes are drawn on its deep colour, with its light colour shining out of them.
 */
export function paletteTone(palette: PaletteColours): PaletteTone {
  if (isPair(palette)) return 'dark';
  const parts = setParts(palette);
  if (parts) return parts.pale === undefined ? 'dark' : 'light';
  const [base] = themeRamp(palette);
  return luminance(base) <= DARK_BASE ? 'dark' : 'light';
}

/**
 * The five steps a theme reads, darkest first. A five-colour palette gives its own. A gradient's
 * four colours are sorted by lightness and one step is worked out:
 * - a dark gradient's darkest colour is the screen and its brightest the accent, so it gains a
 *   light highlight above that, halfway to white, to tint text;
 * - a pale gradient's palest colour is the screen and its deepest the buttons, so it gains the
 *   step halfway across its widest gap in lightness;
 * - a gradient with no colour dark enough or pale enough for a screen gains one below its darkest
 *   colour: a deep shade of it, as a light palette's dark mode has, and its own colours become the
 *   cards, borders, buttons and highlights.
 *
 * A colour set's four colours give the same ramp as a gradient's, sorted by lightness, but its
 * theme reads its parts instead (see {@link setParts}). So does a colour pair's: its ramp runs from
 * its dark part to its pale one, through its deep colour, the two colours' mix and its light colour
 * (see {@link pairParts}).
 */
export function themeRamp(palette: PaletteColours): Ramp {
  const { steps } = palette;
  const pair = pairParts(palette);
  if (pair) return [pair.dark, pair.deep, mix(pair.deep, pair.light, 0.5), pair.light, pair.pale];
  if (steps.length === 5) {
    const [a, b, c, d, e] = lightestFirst(palette) ? [...steps].reverse() : steps;
    return [a ?? WHITE, b ?? WHITE, c ?? WHITE, d ?? WHITE, e ?? WHITE];
  }
  const [a = WHITE, b = WHITE, c = WHITE, d = WHITE] = darkestFirst(palette);
  if (luminance(a) <= DARK_BASE) return [a, b, c, d, mix(WHITE, d, 0.5)];
  if (luminance(d) < PALE_END) {
    const [, chromaA, chromaB] = toOklab(a);
    return [fromOklab([0.2, chromaA * 0.5, chromaB * 0.5]), a, b, c, d];
  }
  const sorted = [a, b, c, d];
  const lightness = sorted.map((colour) => toOklab(colour)[0]);
  const gap = (index: number) => (lightness[index + 1] ?? 0) - (lightness[index] ?? 0);
  const widest = [0, 1, 2].reduce((best, index) => (gap(index) > gap(best) ? index : best));
  const step = mix(sorted[widest] ?? a, sorted[widest + 1] ?? d, 0.5);
  const [first, second, third, fourth, fifth] = sorted.toSpliced(widest + 1, 0, step);
  return [first ?? a, second ?? b, third ?? c, fourth ?? d, fifth ?? d];
}
