// swipeui:island-progress@1.0.0
import type { IslandPalette } from '@/components/swipeui/lib/island-palette';

/**
 * Island progress's colours. The island is black in light and in dark, so its own colours are the
 * theme's dark ones in both. Override any of them through the `palette` prop.
 */
export type IslandProgressColours = IslandPalette & {
  /** The line, or the ring. @default the primary colour */
  progress: string;
  /** The same once the work is done, and the check. @default the success colour */
  success: string;
  /** The same after a failure. @default the destructive colour */
  error: string;
  /** The icon and the number. Your own `icon` brings its own colour. @default the foreground */
  ink: string;
};

/** Colours for both schemes, for one scheme, or both together: the scheme's own key wins. */
export type IslandProgressPaletteOverride = Partial<IslandProgressColours> & {
  light?: Partial<IslandProgressColours>;
  dark?: Partial<IslandProgressColours>;
};

export type ProgressInk = Pick<IslandProgressColours, 'progress' | 'success' | 'error' | 'ink'>;

/** The palette's own colours for one scheme. What it leaves out comes from the theme's tokens. */
export function islandProgressColours(
  scheme: 'light' | 'dark',
  palette?: IslandProgressPaletteOverride,
): Partial<ProgressInk> {
  const own = (key: keyof ProgressInk) => palette?.[scheme]?.[key] ?? palette?.[key];
  return {
    progress: own('progress'),
    success: own('success'),
    error: own('error'),
    ink: own('ink'),
  };
}
