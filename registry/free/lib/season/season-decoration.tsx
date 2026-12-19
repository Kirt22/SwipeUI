// swipeui:season@1.4.0
import { useId, useState } from 'react';
import type { ReactElement } from 'react';
import { View } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { useTheme } from '@/components/swipeui/lib/theme';
import type {
  ThemeDecorationOptions,
  ThemeDecorationRenderer,
  ThemeDecorationRole,
} from '@/components/swipeui/lib/theme';
import {
  CandyCaneRing,
  CandyStripes,
  HollySprig,
  SeasonBell,
  SnowCap,
  seasonSeed,
} from '@/components/swipeui/lib/season-art';
import type { SnowCut } from '@/components/swipeui/lib/season-art';
import { SEASON_PALETTE } from '@/components/swipeui/lib/season-palette';
import type { SeasonPalette } from '@/components/swipeui/lib/season-palette';

/** A season that draws something. */
export type DecoratedSeason = 'christmas';

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The theme variable behind each radius role class. */
const RADIUS_VARIABLES: Record<string, string> = {
  'rounded-control': '--radius-control',
  'rounded-card': '--radius-card',
  'rounded-field': '--radius-field',
  'rounded-sheet': '--radius-sheet',
};
const RADIUS_FALLBACKS: Record<string, number> = {
  '--radius-control': 10,
  '--radius-card': 14,
  '--radius-field': 10,
  '--radius-sheet': 20,
};
const RADIUS_SCALE = ['--radius-sm', '--radius-md', '--radius-lg', '--radius-xl'] as const;

/**
 * A radius variable in points. A theme gives a number on a device and a length (`10px`) or a
 * reference into the radius scale (`var(--radius-md)`) elsewhere.
 */
export function seasonRadiusPoints(value: unknown, scale: readonly unknown[]): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string') return undefined;
  const text = value.trim();
  const reference = /^var\((--radius-[a-z]+)\)$/.exec(text)?.[1];
  if (reference) {
    const index = RADIUS_SCALE.indexOf(reference as (typeof RADIUS_SCALE)[number]);
    return index < 0 ? undefined : seasonRadiusPoints(scale[index], []);
  }
  const points = /^(\d+(?:\.\d+)?)(?:px)?$/.exec(text)?.[1];
  return points ? Number(points) : undefined;
}

type RadiusRole = { kind: 'full' } | { kind: 'none' } | { kind: 'variable'; name: string };

function radiusRole(radiusClass: string): RadiusRole {
  const classes = radiusClass.split(/\s+/);
  if (classes.includes('rounded-full')) return { kind: 'full' };
  if (classes.includes('rounded-none')) return { kind: 'none' };
  const named = classes.find((name) => RADIUS_VARIABLES[name]);
  return { kind: 'variable', name: RADIUS_VARIABLES[named ?? 'rounded-control'] as string };
}

/** The frame's corner radius in points, never more than half its shorter side. */
function useFrameRadius(radiusClass: string, width: number, height: number): number {
  const role = radiusRole(radiusClass);
  const name = role.kind === 'variable' ? role.name : '--radius-control';
  const values = useCSSVariable([name, ...RADIUS_SCALE]);
  const half = Math.min(width, height) / 2;
  if (role.kind === 'full') return half;
  if (role.kind === 'none') return 0;
  const [value, ...scale] = Array.isArray(values) ? values : [values];
  return clamp(seasonRadiusPoints(value, scale) ?? RADIUS_FALLBACKS[name] ?? 10, 0, half);
}

/**
 * The snow each role wears, sized from the component's own height. Every cap lies on the whole
 * top edge and round both top corners, whatever the frame's radius.
 */
function snowCut(role: ThemeDecorationRole, height: number, radius: number): SnowCut | null {
  switch (role) {
    case 'action': {
      const size = clamp(height / 44, 0.82, 1.18);
      return {
        fit: 'wrap',
        rise: 3.1 * size,
        depth: 2.3 * size,
        drip: 5.6 * size,
        grain: size,
      };
    }
    case 'group':
      return { fit: 'wrap', rise: 3.2, depth: 2.4, drip: 5.8 };
    case 'field':
      // A lighter cap than a button's, with short drips that stay clear of what is typed.
      return { fit: 'wrap', rise: 2.5, depth: 1.9, drip: 2.8, grain: 0.86, reach: 6.4 };
    case 'navigation':
      // A bar that spans the screen runs off both ends; a floating one is capped like a button.
      return { fit: radius > 0.5 ? 'wrap' : 'bleed', rise: 3.4, depth: 2.6, drip: 5.4 };
    case 'card':
      return { fit: 'inside', rise: 0, depth: 5, drip: 6.6, drift: 5.5 };
    case 'feedback':
      return { fit: 'inside', rise: 0, depth: 3.6, drip: 4.6, drift: 3.4, reach: 10 };
    default:
      return null;
  }
}

/** The smallest frame the snow is drawn on; below it there is no room for a readable cap. */
const SNOW_MIN_WIDTH = 28;
const SNOW_MIN_HEIGHT = 16;
/** A card narrower or shorter than this keeps its snow and leaves the holly off. */
const HOLLY_MIN = { width: 132, height: 64 } as const;
/** A notice narrower than this keeps its snow and leaves the bell off. */
const BELL_MIN_WIDTH = 176;
/** Where the bell hangs from the end corner: beside a close control, or with the corner to itself. */
const BELL_INSET = { beside: { x: 56, y: 1 }, bare: { x: 28, y: 1 } } as const;

export type SeasonDecorationArtProps = {
  /** The season to draw. */
  season: DecoratedSeason;
  /** The component's role in the look. */
  role: ThemeDecorationRole;
  /** The component's measured width, in points. */
  width: number;
  /** The component's measured height, in points. */
  height: number;
  /** The component's corner radius, in points. */
  radius: number;
  /** True when the component is fully round (`rounded-full`). @default false */
  round?: boolean;
  /** Any integer; the same seed draws the same snow. */
  seed: number;
  /** The season's colours. */
  palette: SeasonPalette;
  /** Flat, opaque drawing with no shade (Reduce Transparency). @default false */
  flat?: boolean;
  /** The size and tone the component reported. */
  options?: ThemeDecorationOptions;
};

/** The art for one component: a pure function of its measured frame, role and seed. */
export function SeasonDecorationArt({
  role,
  width,
  height,
  radius,
  round = false,
  seed,
  palette,
  flat = false,
  options,
}: SeasonDecorationArtProps): ReactElement | null {
  if (role === 'pill') {
    if (width < 20 || height < 14) return null;
    const band = clamp(height * 0.078, 1.5, options?.size === 'sm' ? 1.7 : 3);
    return (
      <CandyCaneRing
        palette={palette}
        flat={flat}
        width={width}
        height={height}
        radius={radius}
        band={band}
        testID="season-cane"
      />
    );
  }
  if (role === 'meter') {
    if (width < 8 || height < 3) return null;
    return (
      <CandyStripes
        palette={palette}
        flat={flat}
        width={width}
        height={height}
        testID="season-stripes"
      />
    );
  }
  const cut = snowCut(role, height, radius);
  if (!cut || width < SNOW_MIN_WIDTH || height < SNOW_MIN_HEIGHT) return null;
  const frame = { width, height, radius, seed };
  // A fully round notice has no flat top to pile a drift on: a thinner cap, and no bell.
  const snow = round && cut.fit === 'inside' ? { ...cut, depth: cut.depth * 0.7, drift: 0 } : cut;
  return (
    <>
      <SnowCap palette={palette} flat={flat} cut={snow} testID="season-snow" {...frame} />
      {role === 'card' && width >= HOLLY_MIN.width && height >= HOLLY_MIN.height ? (
        <HollySprig palette={palette} flat={flat} width={width} testID="season-holly" />
      ) : null}
      {role === 'feedback' && !round && width >= BELL_MIN_WIDTH ? (
        <SeasonBell
          palette={palette}
          flat={flat}
          width={width}
          // A notice with a close control keeps the bell clear of it; without one it sits nearer.
          inset={options?.size === 'sm' ? BELL_INSET.bare : BELL_INSET.beside}
          testID="season-bell"
        />
      ) : null}
    </>
  );
}

type Box = { width: number; height: number };

export type SeasonDecorationProps = {
  /** The season to draw. */
  season: DecoratedSeason;
  /** The component's role in the look. */
  role: ThemeDecorationRole;
  /** The component's radius role class, such as `rounded-control` or `rounded-full`. */
  radiusClass: string;
  /** The size and tone the component reported. */
  options?: ThemeDecorationOptions;
  /** Colours that replace the season's own. */
  palette?: Partial<SeasonPalette>;
  /** Flat, opaque drawing with no shade (Reduce Transparency). @default false */
  flat?: boolean;
};

/**
 * One component's seasonal layer: a view that fills the component, takes no touches, is hidden
 * from assistive technology, measures itself once and then draws. Nothing moves afterwards.
 */
export function SeasonDecoration({
  season,
  role,
  radiusClass,
  options,
  palette,
  flat = false,
}: SeasonDecorationProps) {
  const id = useId();
  const { resolvedScheme } = useTheme();
  const [box, setBox] = useState<Box | null>(null);
  const radius = useFrameRadius(radiusClass, box?.width ?? 0, box?.height ?? 0);
  const colors = palette
    ? { ...SEASON_PALETTE[resolvedScheme], ...palette }
    : SEASON_PALETTE[resolvedScheme];
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    // Half a point of drift is a rounding difference, not a new size.
    setBox((current) =>
      current && Math.abs(current.width - width) < 0.5 && Math.abs(current.height - height) < 0.5
        ? current
        : { width, height },
    );
  };
  return (
    <View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="absolute inset-0"
      onLayout={onLayout}
      testID={`season-decoration-${role}`}
    >
      {box ? (
        <SeasonDecorationArt
          season={season}
          role={role}
          width={box.width}
          height={box.height}
          radius={radius}
          round={radiusRole(radiusClass).kind === 'full'}
          seed={seasonSeed(id)}
          palette={colors}
          flat={flat}
          options={options}
        />
      ) : null}
    </View>
  );
}

export type SeasonRendererSettings = {
  /** The season to draw. */
  season: DecoratedSeason;
  /** Which roles are decorated: all of them, none, or only the ones listed. @default true */
  decorations?: boolean | readonly ThemeDecorationRole[];
  /** Colours that replace the season's own. */
  palette?: Partial<SeasonPalette>;
  /** Flat, opaque drawing with no shade (Reduce Transparency). @default false */
  flat?: boolean;
};

/**
 * The renderer a season hands to the theme's decoration slot, or `null` when nothing is
 * decorated, which clears the slot for the subtree.
 */
export function seasonDecorationRenderer({
  season,
  decorations = true,
  palette,
  flat = false,
}: SeasonRendererSettings): ThemeDecorationRenderer | null {
  if (decorations === false) return null;
  const roles = decorations === true ? null : new Set<ThemeDecorationRole>(decorations);
  if (roles?.size === 0) return null;
  return function renderSeasonDecoration(role, radiusClass, options) {
    if (roles && !roles.has(role)) return null;
    return (
      <SeasonDecoration
        season={season}
        role={role}
        radiusClass={radiusClass}
        options={options}
        palette={palette}
        flat={flat}
      />
    );
  };
}
