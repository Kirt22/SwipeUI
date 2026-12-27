import {
  composite,
  contrast,
  ensureContrast,
  fromOklab,
  lowestContrast,
  luminance,
  mix,
  toOklab,
  toOklch,
  withAlpha,
} from './color.ts';
import type { Palette } from './schema.ts';
import { darkestFirst, pairParts, paletteTone, setParts, themeRamp } from './tone.ts';
import type { PairParts, PaletteColours, Ramp, SetParts } from './tone.ts';

export type PaletteScheme = 'light' | 'dark';

/** The colour tokens a palette sets, in the theme file's order. */
export const PALETTE_TOKENS = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'border',
  'input',
  'ring',
  'surface',
  'surface-elevated',
  'glass-tint',
  'tab-active',
  'tab-inactive',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
] as const;
export type PaletteToken = (typeof PALETTE_TOKENS)[number];
export type PaletteTokens = Readonly<Record<PaletteToken, string>>;

/**
 * Tokens a palette leaves as the theme has them: the status colours and the scrim. A palette never
 * changes what an error, a warning or success looks like (success stays #66FF00).
 */
export const KEPT_TOKENS = [
  'destructive',
  'destructive-foreground',
  'success',
  'success-foreground',
  'warning',
  'warning-foreground',
  'info',
  'info-foreground',
  'scrim',
] as const;

/** WCAG AA for text is 4.5:1; derived colours aim a little higher so rounding never decides. */
const AA = 4.6;
/** WCAG's 3:1 for controls: a field's edge and an empty checkbox stand out from the screen. */
const CONTROL = 3.1;
const WHITE = '#ffffff';

/**
 * The colour a palette is known by: a dark palette's accent, a light palette's vivid end, a colour
 * set's main colour, a colour pair's first. Always one of its printed colours: for a gradient, its
 * brightest or its deepest.
 */
export function paletteAccent(palette: PaletteColours): string {
  if (palette.main !== undefined) return palette.main;
  if (palette.names !== undefined) return palette.steps[0];
  const ramp = themeRamp(palette);
  return paletteTone(palette) === 'dark' ? ramp[3] : ramp[0];
}

/** A palette's lightest printed colour. */
export function paletteLightest(palette: PaletteColours): string {
  return darkestFirst(palette).at(-1) ?? WHITE;
}

/** A colour's hue at another OKLab lightness, its chroma scaled: a deep shade of it, say. */
function shade(colour: string, lightness: number, chroma: number): string {
  const [, a, b] = toOklab(colour);
  return fromOklab([lightness, a * chroma, b * chroma]);
}

const firstReadable = (
  candidates: readonly string[],
  backgrounds: readonly string[],
  target = AA,
): string | undefined =>
  candidates.find((candidate) => lowestContrast(candidate, backgrounds) >= target);

/** Dark: the five steps as they are, from the base up. */
function darkTokens(steps: Ramp): PaletteTokens {
  const [base, surface, mid, accent, highlight] = steps.map((step) => step.toLowerCase()) as [
    string,
    string,
    string,
    string,
    string,
  ];
  const card = mix(base, surface, 0.35);
  const elevated = mix(base, surface, 0.55);
  const glassTint = withAlpha(base, 0.8);
  const glass = [base, card, elevated].map((under) => composite(glassTint, under));
  const foreground = ensureContrast(
    mix(WHITE, highlight, 0.3),
    [base, card, elevated, surface, ...glass],
    7,
  );
  const quiet = ensureContrast(mix(foreground, mid, 0.5), [base, card, elevated, ...glass], AA);
  const accentFill = mix(base, mid, 0.3);
  return {
    background: base,
    foreground,
    card,
    'card-foreground': foreground,
    popover: elevated,
    'popover-foreground': foreground,
    primary: accent,
    'primary-foreground': ensureContrast(base, [accent], AA),
    secondary: surface,
    // A mid-tone gradient's surface can be too light for light text; its buttons take a dark label.
    'secondary-foreground':
      contrast(foreground, surface) >= AA ? foreground : ensureContrast(base, [surface], AA),
    muted: card,
    'muted-foreground': quiet,
    accent: accentFill,
    'accent-foreground':
      firstReadable([accent, highlight], [accentFill]) ??
      ensureContrast(highlight, [accentFill], AA),
    border: mix(base, mid, 0.4),
    input: ensureContrast(mix(base, mid, 0.65), [base, card], CONTROL),
    ring: accent,
    surface: base,
    'surface-elevated': elevated,
    'glass-tint': glassTint,
    'tab-active': ensureContrast(accent, [base, ...glass], AA),
    'tab-inactive': quiet,
    'chart-1': accent,
    'chart-2': highlight,
    'chart-3': mid,
    'chart-4': mix(accent, highlight, 0.5),
    'chart-5': mix(mid, accent, 0.5),
  };
}

/**
 * Light: near-white surfaces tinted by the palette's light end, the base as text, and a primary
 * that is always one of the palette's own colours: the middle step with white text where that
 * reads, otherwise the accent with a dark label.
 */
function lightTokens(steps: Ramp): PaletteTokens {
  const [base, surface, mid, accent, highlight] = steps.map((step) => step.toLowerCase()) as [
    string,
    string,
    string,
    string,
    string,
  ];
  const tint = mix(accent, highlight, 0.5);
  const background = mix(WHITE, tint, 0.08);
  const card = mix(WHITE, tint, 0.22);
  const secondary = mix(WHITE, tint, 0.38);
  const accentFill = mix(WHITE, mid, 0.14);
  const glassTint = withAlpha(background, 0.6);
  const glass = [background, card].map((under) => composite(glassTint, under));
  const foreground = ensureContrast(base, [background, card, secondary, ...glass], 7);
  const quiet = ensureContrast(mix(base, mid, 0.7), [background, card, ...glass], AA);
  const midReads = contrast(WHITE, mid) >= AA;
  const primary = midReads ? mid : accent;
  // Coloured text, links and the active tab: the first step that reads on the light surfaces.
  const ink =
    firstReadable([mid, surface], [background, card, accentFill, ...glass]) ??
    ensureContrast(surface, [background, card, accentFill, ...glass], AA);
  return {
    background,
    foreground,
    card,
    'card-foreground': foreground,
    popover: background,
    'popover-foreground': foreground,
    primary,
    'primary-foreground': midReads ? WHITE : ensureContrast(base, [primary], AA),
    secondary,
    'secondary-foreground': foreground,
    muted: card,
    'muted-foreground': quiet,
    accent: accentFill,
    'accent-foreground': ink,
    border: mix(background, mid, 0.3),
    input: ensureContrast(mix(background, mid, 0.6), [background, card], CONTROL),
    ring: ink,
    surface: background,
    'surface-elevated': card,
    'glass-tint': glassTint,
    'tab-active': ink,
    'tab-inactive': quiet,
    'chart-1': mid,
    'chart-2': accent,
    'chart-3': surface,
    'chart-4': mix(mid, accent, 0.5),
    'chart-5': mix(surface, mid, 0.5),
  };
}

/** A light palette's five steps, named from its vivid end to its palest. */
function paleRamp(steps: Ramp) {
  const [vivid, strong, mid, soft, pale] = steps.map((step) => step.toLowerCase()) as [
    string,
    string,
    string,
    string,
    string,
  ];
  return { vivid, strong, mid, soft, pale };
}

/**
 * Quiet and coloured text in a light palette's light mode reach this on the screen, not just AA, so
 * they still read at AA over the palette's colours behind glass (see {@link paletteBackdrop}).
 */
const OVER_COLOUR = 6.5;

/**
 * A light palette in light mode: its palest colour as the screen, frosted surfaces whiter than it,
 * text in a deep shade of its vivid colour, and the vivid colour itself on buttons, with whichever
 * label reads. The glass tint is a soft, see-through wash of the palette.
 */
function paleLightTokens(steps: Ramp): PaletteTokens {
  const { vivid, strong, mid, soft, pale } = paleRamp(steps);
  const background = pale;
  const card = mix(WHITE, pale, 0.45);
  const elevated = mix(WHITE, pale, 0.25);
  const secondary = soft;
  const accentFill = mix(WHITE, mid, 0.4);
  const glassTint = withAlpha(mix(WHITE, soft, 0.5), 0.5);
  const glass = [background, card, elevated].map((under) => composite(glassTint, under));
  const foreground = ensureContrast(
    shade(vivid, 0.3, 0.55),
    [background, card, elevated, secondary, ...glass],
    7,
  );
  const quiet = ensureContrast(
    mix(foreground, vivid, 0.45),
    [background, card, elevated, ...glass],
    OVER_COLOUR,
  );
  // Coloured text, links, the ring and the active tab: the vivid colour, deepened until it reads.
  const ink = ensureContrast(vivid, [background, card, accentFill, ...glass], OVER_COLOUR);
  const label =
    firstReadable([WHITE, foreground], [vivid]) ?? ensureContrast(foreground, [vivid], AA);
  return {
    background,
    foreground,
    card,
    'card-foreground': foreground,
    popover: elevated,
    'popover-foreground': foreground,
    primary: vivid,
    'primary-foreground': label,
    secondary,
    'secondary-foreground': foreground,
    muted: card,
    'muted-foreground': quiet,
    accent: accentFill,
    'accent-foreground': ink,
    border: mix(background, mid, 0.55),
    input: ensureContrast(mix(background, strong, 0.45), [background, card], CONTROL),
    ring: ink,
    surface: background,
    'surface-elevated': elevated,
    'glass-tint': glassTint,
    'tab-active': ink,
    'tab-inactive': quiet,
    'chart-1': vivid,
    'chart-2': strong,
    'chart-3': mid,
    'chart-4': mix(vivid, foreground, 0.4),
    'chart-5': mix(strong, mid, 0.5),
  };
}

/**
 * A light palette in dark mode: a deep shade of its vivid colour as the screen, surfaces lit a
 * little by that colour, its palest colour as text, and on buttons the vivid colour, or the next
 * step where that reads better. The glass tint is the screen, lit by the vivid colour.
 */
function paleDarkTokens(steps: Ramp): PaletteTokens {
  const { vivid, strong, mid, soft, pale } = paleRamp(steps);
  const background = shade(vivid, 0.2, 0.5);
  const card = mix(background, vivid, 0.1);
  const elevated = mix(background, vivid, 0.16);
  const secondary = mix(background, mid, 0.22);
  const accentFill = mix(background, strong, 0.18);
  const glassTint = withAlpha(mix(background, vivid, 0.3), 0.6);
  const glass = [background, card, elevated].map((under) => composite(glassTint, under));
  const foreground = ensureContrast(pale, [background, card, elevated, secondary, ...glass], 7);
  const quiet = ensureContrast(mix(pale, mid, 0.5), [background, card, elevated, ...glass], AA);
  const ink =
    firstReadable([strong, mid, soft], [background, card, accentFill, ...glass]) ??
    ensureContrast(mid, [background, card, accentFill, ...glass], AA);
  // A button keeps one of the palette's own colours: the first fill with a label that reads.
  const button = [vivid, strong]
    .flatMap((fill) => [background, WHITE].map((label) => [fill, label] as const))
    .find(([fill, label]) => contrast(fill, label) >= AA);
  const [primary, label] = button ?? [strong, ensureContrast(background, [strong], AA)];
  return {
    background,
    foreground,
    card,
    'card-foreground': foreground,
    popover: elevated,
    'popover-foreground': foreground,
    primary,
    'primary-foreground': label,
    secondary,
    'secondary-foreground': foreground,
    muted: card,
    'muted-foreground': quiet,
    accent: accentFill,
    'accent-foreground': ink,
    border: mix(background, mid, 0.28),
    input: ensureContrast(mix(background, mid, 0.42), [background, card], CONTROL),
    ring: ink,
    surface: background,
    'surface-elevated': elevated,
    'glass-tint': glassTint,
    'tab-active': ink,
    'tab-inactive': quiet,
    'chart-1': vivid,
    'chart-2': strong,
    'chart-3': mid,
    'chart-4': soft,
    'chart-5': mix(vivid, pale, 0.5),
  };
}

/** From this luminance up, a colour set's light screen counts as white. */
const NEAR_WHITE = 0.97;

/** Up to this OKLCH chroma a colour set's other colour is a soft tint, kept as printed on buttons. */
const SOFT_TINT = 0.13;

/** A chart colour must stand this far from the screen to show as a line or a bar. */
const SHOWS = 1.5;

/**
 * A colour set's five chart colours: its own colours that show on the screen, the main one first,
 * then mixes of the main colour toward the text and the screen.
 */
function setCharts(
  own: readonly string[],
  background: string,
  foreground: string,
): Pick<PaletteTokens, 'chart-1' | 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5'> {
  const [main = foreground] = own;
  const shown = own.filter((colour) => contrast(colour, background) >= SHOWS);
  const fills = [
    mix(main, foreground, 0.45),
    mix(main, background, 0.4),
    mix(main, foreground, 0.7),
    mix(main, background, 0.6),
  ];
  const [one, two, three, four, five] = [...new Set([main, ...shown, ...fills])];
  return {
    'chart-1': one ?? main,
    'chart-2': two ?? main,
    'chart-3': three ?? main,
    'chart-4': four ?? main,
    'chart-5': five ?? main,
  };
}

/**
 * A colour set in light mode: its pale colour as the screen (or a near-white tint of its main
 * colour), its dark colour as text (or a deep shade of the main colour), and the main colour on
 * buttons with whichever label reads. Secondary buttons take its next colour: as printed when it
 * is a soft tint, washed toward the screen when it is strong.
 */
function setLightTokens(parts: SetParts): PaletteTokens {
  const main = parts.main.toLowerCase();
  const dark = parts.dark?.toLowerCase();
  const others = parts.others.map((other) => other.toLowerCase());
  const [other] = others;
  const background = parts.pale?.toLowerCase() ?? mix(WHITE, main, 0.06);
  // On a white screen, cards take a faint tint of the main colour, so they and muted fills show.
  const white = luminance(background) >= NEAR_WHITE;
  const card = white ? mix(background, main, 0.05) : mix(WHITE, background, 0.45);
  const elevated = white ? background : mix(WHITE, background, 0.25);
  const secondary =
    other === undefined
      ? mix(background, main, 0.16)
      : toOklch(other).c <= SOFT_TINT
        ? other
        : mix(background, other, 0.35);
  const accentFill = mix(background, main, 0.12);
  const glassTint = withAlpha(background, 0.6);
  const glass = [background, card, elevated].map((under) => composite(glassTint, under));
  const foreground = ensureContrast(
    dark ?? shade(main, 0.3, 0.55),
    [background, card, elevated, secondary, ...glass],
    7,
  );
  const quiet = ensureContrast(
    mix(foreground, main, 0.35),
    [background, card, elevated, ...glass],
    AA,
  );
  // Coloured text, links, the ring and the active tab: the main colour, deepened where it must be.
  const ink = ensureContrast(main, [background, card, accentFill, ...glass], AA);
  const label =
    firstReadable([WHITE, foreground], [main]) ?? ensureContrast(foreground, [main], AA);
  return {
    background,
    foreground,
    card,
    'card-foreground': foreground,
    popover: elevated,
    'popover-foreground': foreground,
    primary: main,
    'primary-foreground': label,
    secondary,
    'secondary-foreground': foreground,
    muted: card,
    'muted-foreground': quiet,
    accent: accentFill,
    'accent-foreground': ink,
    border: mix(background, foreground, 0.12),
    input: ensureContrast(mix(background, foreground, 0.3), [background, card], CONTROL),
    ring: ink,
    surface: background,
    'surface-elevated': elevated,
    'glass-tint': glassTint,
    'tab-active': ink,
    'tab-inactive': quiet,
    ...setCharts([main, ...others, ...(dark ? [dark] : [])], background, foreground),
  };
}

/**
 * A colour set in dark mode: its dark colour as the screen (or a deep shade of its main colour),
 * its pale colour as text, and the main colour on buttons with whichever label reads. A set with a
 * dark colour keeps its surfaces neutral, lit a little by its light end; one without lights them
 * with its main colour.
 */
function setDarkTokens(parts: SetParts): PaletteTokens {
  const main = parts.main.toLowerCase();
  const dark = parts.dark?.toLowerCase();
  const pale = parts.pale?.toLowerCase();
  const others = parts.others.map((other) => other.toLowerCase());
  const background = dark ?? shade(main, 0.2, 0.5);
  const lift = dark === undefined ? main : (pale ?? WHITE);
  const [base] = toOklab(background);
  // The screen lit toward a colour until it reaches a lightness: a step above the screen, and never
  // darker than iOS's dark cards, so a pure black screen still shows its cards and borders.
  const lit = (toward: string, step: number, floor: number) => {
    const [end] = toOklab(toward);
    const target = Math.max(base + step, floor);
    return end > base
      ? mix(background, toward, Math.min(1, (target - base) / (end - base)))
      : background;
  };
  // Secondary buttons stay in the screen's own family: a colour of another hue mixed into a dark
  // screen turns muddy, so the set's other colours go to the charts instead.
  const card = lit(lift, 0.05, 0.22);
  const elevated = lit(lift, 0.09, 0.27);
  const secondary = lit(lift, 0.15, 0.32);
  const accentFill = lit(main, 0.08, 0.25);
  const glassTint = withAlpha(background, 0.8);
  const glass = [background, card, elevated].map((under) => composite(glassTint, under));
  const foreground = ensureContrast(
    pale ?? mix(WHITE, main, 0.08),
    [background, card, elevated, secondary, ...glass],
    7,
  );
  const quiet = ensureContrast(
    mix(foreground, main, 0.45),
    [background, card, elevated, ...glass],
    AA,
  );
  // Coloured text, links, the ring and the active tab: the main colour, lightened where it must be.
  const ink = ensureContrast(main, [background, card, accentFill, ...glass], AA);
  const label =
    firstReadable([WHITE, background], [main]) ?? ensureContrast(background, [main], AA);
  return {
    background,
    foreground,
    card,
    'card-foreground': foreground,
    popover: elevated,
    'popover-foreground': foreground,
    primary: main,
    'primary-foreground': label,
    secondary,
    'secondary-foreground': foreground,
    muted: card,
    'muted-foreground': quiet,
    accent: accentFill,
    'accent-foreground': ink,
    border: lit(lift, 0.12, 0.3),
    input: ensureContrast(lit(lift, 0.25, 0.45), [background, card], CONTROL),
    ring: ink,
    surface: background,
    'surface-elevated': elevated,
    'glass-tint': glassTint,
    'tab-active': ink,
    'tab-inactive': quiet,
    ...setCharts([main, ...others, ...(pale ? [pale] : [])], background, foreground),
  };
}

/**
 * A colour pair's five chart colours: its two colours, then its third printed colour where it has
 * one apart from them and the screen (else their mix), a tint of the first, and the second turned a
 * little toward the first, each deepened or lightened only as far as it takes to show on the screen.
 */
function pairCharts(
  first: string,
  second: string,
  third: string | undefined,
  background: string,
): Pick<PaletteTokens, 'chart-1' | 'chart-2' | 'chart-3' | 'chart-4' | 'chart-5'> {
  const shows = (colour: string) => ensureContrast(colour, [background], SHOWS);
  const one = shows(first);
  const two = shows(second);
  const own = third !== undefined && ![first, second, background].includes(third);
  return {
    'chart-1': one,
    'chart-2': two,
    'chart-3': shows(own ? third : mix(one, two, 0.5)),
    'chart-4': shows(mix(one, background, 0.4)),
    'chart-5': shows(mix(two, one, 0.3)),
  };
}

/** A colour pair's parts in lower case, as tokens are written. */
function lowerPair(parts: PairParts): PairParts {
  return {
    light: parts.light.toLowerCase(),
    deep: parts.deep.toLowerCase(),
    pale: parts.pale.toLowerCase(),
    dark: parts.dark.toLowerCase(),
  };
}

/**
 * A colour pair in light mode: its pale part as the screen, with cards a little
 * whiter, its dark part as text, and its deep colour on buttons, links and the active tab under a
 * white label. Its light colour, as printed, fills secondary buttons, so both colours show.
 */
function pairLightTokens(parts: PairParts): PaletteTokens {
  const { light, deep, pale, dark } = lowerPair(parts);
  const background = pale;
  const card = mix(WHITE, background, 0.45);
  const elevated = mix(WHITE, background, 0.25);
  const accentFill = mix(background, deep, 0.1);
  const glassTint = withAlpha(background, 0.6);
  const glass = [background, card, elevated].map((under) => composite(glassTint, under));
  const foreground = ensureContrast(dark, [background, card, elevated, ...glass], 7);
  // Quiet text: the text eased toward the screen, as far as AA allows. A pair's deep colour can
  // be its text as well, so easing toward it would change nothing.
  const quiet = ensureContrast(
    mix(foreground, background, 0.4),
    [background, card, elevated, ...glass],
    AA,
  );
  // Coloured text, links, the ring and the active tab: the deep colour, deepened where it must be.
  const ink = ensureContrast(deep, [background, card, accentFill, ...glass], AA);
  const label =
    firstReadable([WHITE, background], [deep]) ?? ensureContrast(background, [deep], AA);
  return {
    background,
    foreground,
    card,
    'card-foreground': foreground,
    popover: elevated,
    'popover-foreground': foreground,
    primary: deep,
    'primary-foreground': label,
    secondary: light,
    'secondary-foreground': ensureContrast(foreground, [light], AA),
    muted: card,
    'muted-foreground': quiet,
    accent: accentFill,
    'accent-foreground': ink,
    border: mix(background, foreground, 0.12),
    input: ensureContrast(mix(background, foreground, 0.3), [background, card], CONTROL),
    ring: ink,
    surface: background,
    'surface-elevated': elevated,
    'glass-tint': glassTint,
    'tab-active': ink,
    'tab-inactive': quiet,
    ...pairCharts(deep, light, dark, background),
  };
}

/** A dark screen lit toward a colour until it reaches a lightness (see `setDarkTokens`). */
function litToward(background: string, toward: string, step: number, floor: number): string {
  const [base] = toOklab(background);
  const [end] = toOklab(toward);
  const target = Math.max(base + step, floor);
  return end > base
    ? mix(background, toward, Math.min(1, (target - base) / (end - base)))
    : background;
}

/**
 * A colour pair in dark mode: its dark part as the screen, surfaces lit toward its
 * deep colour (toward its pale part when the deep colour is the screen itself), its deep colour as
 * printed on secondary buttons where it isn't the screen, its pale part as text, and its light
 * colour on buttons, links and the active tab, with whichever label reads.
 */
function pairDarkTokens(parts: PairParts): PaletteTokens {
  const { light, deep, pale, dark } = lowerPair(parts);
  const background = dark;
  const own = deep !== dark;
  const lift = own ? deep : pale;
  const card = litToward(background, lift, 0.05, 0.22);
  const elevated = litToward(background, lift, 0.09, 0.27);
  const secondary = own ? deep : litToward(background, lift, 0.15, 0.32);
  const accentFill = litToward(background, light, 0.08, 0.25);
  const glassTint = withAlpha(background, 0.8);
  const glass = [background, card, elevated].map((under) => composite(glassTint, under));
  const foreground = ensureContrast(pale, [background, card, elevated, ...glass], 7);
  const quiet = ensureContrast(
    mix(foreground, light, 0.45),
    [background, card, elevated, ...glass],
    AA,
  );
  // Coloured text, links, the ring and the active tab: the light colour, lightened where it must be.
  const ink = ensureContrast(light, [background, card, accentFill, ...glass], AA);
  const label =
    firstReadable([WHITE, background], [light]) ?? ensureContrast(background, [light], AA);
  return {
    background,
    foreground,
    card,
    'card-foreground': foreground,
    popover: elevated,
    'popover-foreground': foreground,
    primary: light,
    'primary-foreground': label,
    secondary,
    'secondary-foreground': ensureContrast(foreground, [secondary], AA),
    muted: card,
    'muted-foreground': quiet,
    accent: accentFill,
    'accent-foreground': ink,
    border: litToward(background, lift, 0.12, 0.3),
    input: ensureContrast(litToward(background, lift, 0.25, 0.45), [background, card], CONTROL),
    ring: ink,
    surface: background,
    'surface-elevated': elevated,
    'glass-tint': glassTint,
    'tab-active': ink,
    'tab-inactive': quiet,
    ...pairCharts(light, deep, pale, background),
  };
}

const cache = new WeakMap<Palette, Record<PaletteScheme, PaletteTokens>>();

/**
 * The colour tokens a palette gives an app in one scheme, without the `--color-` prefix. Tokens in
 * {@link KEPT_TOKENS} are not included: they keep the theme's values.
 */
export function paletteTokens(palette: Palette, scheme: PaletteScheme): PaletteTokens {
  let tokens = cache.get(palette);
  if (!tokens) {
    const pair = pairParts(palette);
    const parts = setParts(palette);
    const ramp = themeRamp(palette);
    tokens = pair
      ? { light: pairLightTokens(pair), dark: pairDarkTokens(pair) }
      : parts
        ? { light: setLightTokens(parts), dark: setDarkTokens(parts) }
        : paletteTone(palette) === 'dark'
          ? { light: lightTokens(ramp), dark: darkTokens(ramp) }
          : { light: paleLightTokens(ramp), dark: paleDarkTokens(ramp) };
    cache.set(palette, tokens);
  }
  return tokens[scheme];
}

/** CSS variable names and values, as `ThemeProvider`'s `overrides` and the theme file use them. */
export type PaletteVariables = Readonly<Record<`--color-${PaletteToken}`, string>>;

/** One scheme's tokens as CSS variables (`--color-background` and the rest). */
export function paletteVariables(palette: Palette, scheme: PaletteScheme): PaletteVariables {
  const tokens = paletteTokens(palette, scheme);
  return Object.fromEntries(
    PALETTE_TOKENS.map((token) => [`--color-${token}`, tokens[token]]),
  ) as Record<`--color-${PaletteToken}`, string>;
}

/** A palette as `ThemeProvider` overrides: both schemes, colour tokens only. */
export function paletteOverrides(palette: Palette): {
  light: PaletteVariables;
  dark: PaletteVariables;
} {
  return { light: paletteVariables(palette, 'light'), dark: paletteVariables(palette, 'dark') };
}

/** Which tokens use each of a palette's printed colours unchanged, in one scheme. */
export function stepUsage(palette: Palette, scheme: PaletteScheme): PaletteToken[][] {
  const tokens = paletteTokens(palette, scheme);
  return palette.steps.map((step) =>
    PALETTE_TOKENS.filter((token) => tokens[token] === step.toLowerCase()),
  );
}

/**
 * Three soft colours of a palette for a backdrop behind glass, such as a gradient behind a screen of
 * glass cards: glass shows what is behind it, so over a flat colour it hardly shows. Each colour is
 * eased toward the scheme's background, by at least a third so it stays soft, and further until
 * text, quiet text and coloured text all read on it at AA, so text can sit on the backdrop as well
 * as on the glass.
 */
export function paletteBackdrop(
  palette: Palette,
  scheme: PaletteScheme,
): readonly [string, string, string] {
  const tokens = paletteTokens(palette, scheme);
  const ramp = themeRamp(palette).map((step) => step.toLowerCase());
  const parts = setParts(palette);
  const pair = pairParts(palette);
  // A colour set's main colour and the two after it; a colour pair's two colours and their mix; a
  // light palette's vivid end and the steps after it; a dark palette's accent, middle and light end.
  const setSources = parts
    ? [parts.main, ...parts.others, parts.pale ?? parts.main, parts.main].map((step) =>
        step.toLowerCase(),
      )
    : pair
      ? [pair.light, pair.deep, mix(pair.light, pair.deep, 0.5)].map((step) => step.toLowerCase())
      : undefined;
  const sources =
    setSources ??
    (paletteTone(palette) === 'light' ? [ramp[0], ramp[1], ramp[2]] : [ramp[3], ramp[2], ramp[4]]);
  const texts = [tokens.foreground, tokens['muted-foreground'], tokens['tab-active']];
  const [first, second, third] = sources.map((source = tokens.background) => {
    for (let step = 7; step <= 20; step += 1) {
      const candidate = mix(source, tokens.background, step / 20);
      if (lowestContrast(candidate, texts) >= AA) return candidate;
    }
    return tokens.background;
  });
  return [first ?? tokens.background, second ?? tokens.background, third ?? tokens.background];
}

/** A text colour on a background, with its WCAG contrast ratio. */
export type ContrastCheck = {
  foreground: PaletteToken;
  /** A token, or text over the glass tint on top of a token. */
  background: PaletteToken | `glass on ${'background' | 'card' | 'surface-elevated'}`;
  ratio: number;
};

/** The text pairs every palette meets at 4.5:1 or more, as the theme presets do. */
export const CONTRAST_PAIRS: readonly (readonly [PaletteToken, PaletteToken])[] = [
  ['card-foreground', 'card'],
  ['popover-foreground', 'popover'],
  ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'],
  ['muted-foreground', 'muted'],
  ['accent-foreground', 'accent'],
  ['foreground', 'background'],
  ['foreground', 'surface'],
  ['foreground', 'surface-elevated'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'card'],
  ['muted-foreground', 'surface'],
  ['muted-foreground', 'surface-elevated'],
  ['tab-active', 'surface'],
  ['tab-inactive', 'surface'],
];

/** Every text pair of a palette in one scheme, including text over the glass tint. */
export function contrastReport(palette: Palette, scheme: PaletteScheme): ContrastCheck[] {
  const tokens = paletteTokens(palette, scheme);
  const checks: ContrastCheck[] = CONTRAST_PAIRS.map(([foreground, background]) => ({
    foreground,
    background,
    ratio: contrast(tokens[foreground], tokens[background]),
  }));
  for (const under of ['background', 'card', 'surface-elevated'] as const) {
    const glass = composite(tokens['glass-tint'], tokens[under]);
    for (const foreground of ['foreground', 'tab-active', 'tab-inactive'] as const)
      checks.push({
        foreground,
        background: `glass on ${under}`,
        ratio: contrast(tokens[foreground], glass),
      });
  }
  return checks;
}
