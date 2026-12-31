// swipeui:island-core@1.0.0
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { MotionProvider } from '@/components/swipeui/lib/motion';
import type { MotionFeel } from '@/components/swipeui/lib/motion';
import { ThemeMaterialScope, ThemeScope, useTheme, useThemeMaterial } from '@/components/swipeui/lib/theme';
import type { ResolvedScheme, ThemeMaterial, ThemeSurfaceRenderer } from '@/components/swipeui/lib/theme';

/**
 * What a component's place in the app gives it: the theme, the scheme, the feel. The island's layer is
 * drawn at the root of the app, so a component's content is given these again there.
 */
export type IslandLook = {
  preset: string;
  scheme: ResolvedScheme;
  feel: MotionFeel;
  reduced: boolean;
  material: ThemeMaterial;
  renderSurface: ThemeSurfaceRenderer | undefined;
};

/** Reads the look of the place it is called in. `motion` is that component's own, resolved. */
export function useIslandLook(motion: { feel: MotionFeel; reduced: boolean }): IslandLook {
  const { preset, resolvedScheme: scheme } = useTheme();
  const { material, renderSurface } = useThemeMaterial();
  const { feel, reduced } = motion;
  return useMemo(
    () => ({ preset, scheme, feel, reduced, material, renderSurface }),
    [preset, scheme, feel, reduced, material, renderSurface],
  );
}

/**
 * Gives content in the island's layer the look of the component it came from. `dark` is for what is
 * drawn on the black itself, which needs the dark scheme's text and icons in a light app too.
 */
export function IslandScope({
  look,
  dark = false,
  children,
}: {
  look: IslandLook;
  /** @default false */
  dark?: boolean;
  children: ReactNode;
}) {
  const { preset, scheme, feel, reduced, material, renderSurface } = look;
  return (
    <ThemeScope preset={preset} scheme={dark ? 'dark' : scheme} motion={feel}>
      <MotionProvider reduceMotion={reduced ? 'always' : 'system'}>
        <ThemeMaterialScope material={material} renderSurface={renderSurface}>
          {children}
        </ThemeMaterialScope>
      </MotionProvider>
    </ThemeScope>
  );
}
