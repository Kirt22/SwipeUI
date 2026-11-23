// swipeui:food-card@1.3.0
/**
 * Artwork colours for the food card. The card's surface and text use theme tokens; only the soft
 * shadow under the plate is artwork, so it lives here.
 */
export type FoodCardPalette = {
  /** The plate shadow's colour at its centre; it fades to clear at the edge. */
  shadow: string;
  /** How dark the shadow's centre is, from 0 to 1. */
  shadowOpacity: number;
};

/** A warm near-black that reads as a soft table shadow on light and dark backgrounds. */
export const FOOD_CARD_PALETTE: FoodCardPalette = {
  shadow: '#1A1209',
  shadowOpacity: 0.32,
};
