// swipeui:island-core@1.0.0
/**
 * The island's colours. The island is black in light and in dark, because the iPhone's own is: any
 * other colour shows where the hardware ends. The thin line round it follows the scheme, and the page
 * behind it the theme.
 */

export type IslandPalette = {
  /** The island itself. @default black, so the iPhone's own island disappears into it */
  body: string;
  /** The thin line round it, which lets black show on a dark screen. @default none on a light one */
  rim: string;
  /** The part of a line round the island that is still to come. @default a faint white */
  track: string;
  /**
   * What the page fades to behind what opens from the island: your page's own background.
   * @default the theme's background
   */
  page?: string;
};

/** Colours for both schemes, for one scheme, or both together: the scheme's own key wins. */
export type IslandPaletteOverride = Partial<IslandPalette> & {
  light?: Partial<IslandPalette>;
  dark?: Partial<IslandPalette>;
};

export const ISLAND_PALETTE: Record<'light' | 'dark', IslandPalette> = {
  light: { body: '#000000', rim: 'transparent', track: 'rgba(255, 255, 255, 0.16)' },
  // Solid, not see-through: where a drop's rim runs into the island's, two layers of a see-through
  // one would show as a brighter spot.
  dark: { body: '#000000', rim: '#3c3d42', track: 'rgba(255, 255, 255, 0.16)' },
};

/** The colours for one scheme. The first override that has a colour wins. */
export function islandPalette(
  scheme: 'light' | 'dark',
  ...overrides: (IslandPaletteOverride | undefined)[]
): IslandPalette {
  const own = <Key extends keyof IslandPalette>(key: Key): IslandPalette[Key] => {
    for (const override of overrides) {
      const colour = override?.[scheme]?.[key] ?? override?.[key];
      if (colour !== undefined) return colour;
    }
    return ISLAND_PALETTE[scheme][key];
  };
  return { body: own('body'), rim: own('rim'), track: own('track'), page: own('page') };
}
