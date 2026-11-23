// swipeui:listing-card@1.0.3
/**
 * Artwork colours for the listing card's controls on the photo. They sit on a photo, which doesn't
 * follow the app's theme, so they're artwork rather than tokens.
 */
export type ListingCardPalette = {
  /** The heart's outline. */
  heartStroke: string;
  /** The heart's fill before it's saved: a soft shade that keeps the outline readable. */
  heartIdle: string;
  /** The heart's fill and outline once saved. */
  heartSaved: string;
  /** The page dots. */
  dot: string;
  /** How visible the dots for other photos are, from 0 to 1. */
  dotIdleOpacity: number;
};

export const LISTING_CARD_PALETTE: ListingCardPalette = {
  heartStroke: '#FFFFFF',
  heartIdle: 'rgba(0, 0, 0, 0.3)',
  heartSaved: '#E8364F',
  dot: '#FFFFFF',
  dotIdleOpacity: 0.6,
};
