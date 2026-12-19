// swipeui:snowfall@1.0.0
/**
 * Snow is artwork, not a UI colour: white snow on a white screen vanishes, so each scheme has its
 * own flake. Pass any part through Snowfall's `palette` prop to change it.
 */
export type SnowfallPalette = {
  /** The flakes' colour. */
  flake: string;
  /** A soft ring around the larger flakes, so pale flakes keep an edge on pale screens. */
  rim: string;
  /** The ring's opacity, from 0 (no ring) to 1. */
  rimOpacity: number;
  /** How much wider than its flake the ring is, as a share of the flake's size. */
  rimSpread: number;
  /** How much the far flakes fade, from 0 (every depth equally strong) to 1. */
  depthFade: number;
};

/** The built-in snow for each scheme. */
export const SNOWFALL_PALETTES: Record<'light' | 'dark', SnowfallPalette> = {
  // Soft blue-grey flakes with a faint deeper edge, so snow reads on white and pale screens.
  light: { flake: '#b5c5d9', rim: '#8b9eb7', rimOpacity: 0.35, rimSpread: 0.3, depthFade: 0.55 },
  // Plain white flakes: on a dark screen any ring reads as an outline.
  dark: { flake: '#ffffff', rim: '#ffffff', rimOpacity: 0, rimSpread: 0.5, depthFade: 1 },
};
