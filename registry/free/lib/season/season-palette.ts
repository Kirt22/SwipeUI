// swipeui:season@1.4.0
/** The colours a season's drawn parts use. They are artwork, not theme roles, so they live here. */
export type SeasonPalette = {
  /** Snow resting on a component. */
  snow: string;
  /** The cool shade under the snow and along its edge. */
  snowShade: string;
  /** The red stripe of a candy cane. */
  caneRed: string;
  /** The white stripe of a candy cane. */
  caneWhite: string;
  /** Holly leaves. */
  holly: string;
  /** Holly berries. */
  berry: string;
  /** The bell's metal. */
  bell: string;
  /** The bell's shaded side, lip and clapper. */
  bellShade: string;
  /** A falling flake. */
  flake: string;
  /** The soft edge round the larger falling flakes. */
  flakeEdge: string;
};

/** Christmas on a light scheme: clean snow with a blue-grey shade so it reads on a white page. */
const CHRISTMAS_LIGHT: SeasonPalette = {
  snow: '#FFFFFF',
  snowShade: '#94AFD6',
  caneRed: '#D7263D',
  caneWhite: '#FFFFFF',
  holly: '#1E7A4A',
  berry: '#D7263D',
  bell: '#F5B93A',
  bellShade: '#B5740F',
  flake: '#C6D1F1',
  flakeEdge: '#AEBDE8',
};

/** Christmas on a dark scheme: slightly cooler snow and brighter accents against dark surfaces. */
const CHRISTMAS_DARK: SeasonPalette = {
  snow: '#F3F7FF',
  snowShade: '#8198BE',
  caneRed: '#E5404F',
  caneWhite: '#F6F8FC',
  holly: '#2B9A60',
  berry: '#EF4A5B',
  bell: '#F8C64E',
  bellShade: '#B97F16',
  flake: '#C6D1F1',
  flakeEdge: '#AEBDE8',
};

/** The built-in season colours, by resolved colour scheme. */
export const SEASON_PALETTE: Record<'light' | 'dark', SeasonPalette> = {
  light: CHRISTMAS_LIGHT,
  dark: CHRISTMAS_DARK,
};

/**
 * How the falling snow is drawn. White flakes vanish on a white screen and, with an edge added,
 * read as bubbles on a pale one; one pale cold blue with a slightly deeper edge reads as snow on
 * white, on black and on a screen that mixes the two, so both schemes share it.
 */
export const SEASON_SNOWFALL = {
  /** The edge's opacity, from 0 (no edge) to 1. */
  rimOpacity: 0.6,
  /** How much wider than its flake the edge is, as a share of the flake's size. */
  rimSpread: 0.3,
  /** How much the far flakes fade, from 0 (every depth equally strong) to 1. */
  depthFade: 0.5,
} as const;
