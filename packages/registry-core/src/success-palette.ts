/** The success hue, fixed across light and dark modes. */
export const SUCCESS_BASE = '#66ff00';
const SUCCESS_INK = '#081400';

/** Existing semantic tokens; switching theme never changes success or its on-colour. */
export const SUCCESS_COLORS = {
  success: { light: SUCCESS_BASE, dark: SUCCESS_BASE },
  'success-foreground': { light: SUCCESS_INK, dark: SUCCESS_INK },
} as const;
