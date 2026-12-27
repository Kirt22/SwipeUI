/**
 * Colour palettes: data, colour maths, the tokens a palette gives a SwipeUI theme, and copyable
 * code. Palettes are not presets: they change a theme's colours and nothing else.
 */
export {
  alphaOf,
  composite,
  contrast,
  ensureContrast,
  formatOklch,
  formatRgb,
  fromOklab,
  lowestContrast,
  luminance,
  mix,
  parseHex,
  toHex,
  toOklab,
  toOklch,
  withAlpha,
} from './color.ts';
export type { Oklab, Rgb } from './color.ts';
export {
  PALETTE_COLLECTIONS,
  PALETTE_REFS,
  findCollection,
  findPalette,
} from './collections/index.ts';
export type { PaletteRef } from './collections/index.ts';
export {
  CONTRAST_PAIRS,
  KEPT_TOKENS,
  PALETTE_TOKENS,
  contrastReport,
  paletteAccent,
  paletteBackdrop,
  paletteLightest,
  paletteOverrides,
  paletteTokens,
  paletteVariables,
  stepUsage,
} from './roles.ts';
export type {
  ContrastCheck,
  PaletteScheme,
  PaletteToken,
  PaletteTokens,
  PaletteVariables,
} from './roles.ts';
export {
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
export type { PairParts, PaletteColours, PaletteTone, Ramp, SetParts } from './tone.ts';
export { collectionSlides, posterSlide } from './slides.ts';
export type { CollectionSlide } from './slides.ts';
export {
  colourCode,
  isGlass,
  paletteGradient,
  paletteLabel,
  palettePrompt,
  paletteUrl,
  themeCode,
} from './snippets.ts';
export type { ColourFormat, ThemeCodeTarget } from './snippets.ts';
export type {
  PairPalette,
  PairPost,
  PairSlide,
  Palette,
  PaletteCollection,
  PaletteGradient,
  PaletteMaterial,
  PaletteSlide,
  SetPalette,
} from './schema.ts';
