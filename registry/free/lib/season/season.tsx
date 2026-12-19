// swipeui:season@1.4.0
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ReactNode } from 'react';
import { useReduceTransparency } from '@/components/swipeui/hooks/use-reduce-transparency';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { ThemeDecorationScope } from '@/components/swipeui/lib/theme';
import type { ThemeDecorationRole } from '@/components/swipeui/lib/theme';
import { seasonDecorationRenderer } from '@/components/swipeui/lib/season-decoration';
import type { SeasonPalette } from '@/components/swipeui/lib/season-palette';

export { SeasonSleigh, SeasonStars, sparkleStar } from '@/components/swipeui/lib/season-art';
export type { SeasonSleighProps, SeasonStar, SeasonStarsProps } from '@/components/swipeui/lib/season-art';
export type { SeasonPalette } from '@/components/swipeui/lib/season-palette';

/** A seasonal look worn over the app's own theme. `none` draws nothing. */
export type Season = 'none' | 'christmas';

/** Every season, in the order a picker shows them. */
export const SEASONS: readonly Season[] = ['none', 'christmas'];

export type SeasonProviderProps = {
  children: ReactNode;
  /**
   * The season to wear. Changing it replaces the current choice, so it can follow your own state.
   * @default 'none'
   */
  season?: Season;
  /** Called when `setSeason` from `useSeason` changes the season. */
  onSeasonChange?: (season: Season) => void;
  /**
   * Which components wear the season: all of them, none, or only the roles listed (for example
   * `['action', 'card']`).
   * @default true
   */
  decorations?: boolean | readonly ThemeDecorationRole[];
  /**
   * Whether the season's falling snow is drawn by the season overlay. A screen can turn it off
   * or on for itself while it is in front: see `focused` on `SeasonScope`.
   * @default true
   */
  snowfall?: boolean;
  /**
   * How many flakes the falling snow holds, from 20 to 160.
   * @default 90
   */
  snowfallDensity?: number;
  /** Colours that replace the season's own, for a brand that needs a different red or green. */
  palette?: Partial<SeasonPalette>;
  /** Tunes the season's moving parts. The still decorations never move. */
  motion?: MotionOverride;
};

/** `SeasonScope` takes the provider's settings without the change callback, plus `focused`. */
export type SeasonScopeProps = Omit<SeasonProviderProps, 'onSeasonChange'> & {
  /**
   * Whether the screen this scope wraps is the one in front. Pass your navigator's own focus,
   * `useIsFocused()` from `expo-router` or `@react-navigation/native`. While it is true, the
   * snow `SeasonOverlay` draws over the whole app follows this scope's `season`, `snowfall`,
   * `snowfallDensity`, `palette` and `motion`, so a screen can stop the snow, thin it or bring
   * it. When screens are nested, the innermost one in front decides. Leave it out for a scope
   * that dresses only part of a screen: the snow then ignores it.
   */
  focused?: boolean;
};

/** What the season's own parts read: the active season and the settings around it. */
export type SeasonSettings = {
  season: Season;
  setSeason: (season: Season) => void;
  decorations: boolean | readonly ThemeDecorationRole[];
  snowfall: boolean;
  snowfallDensity: number;
  palette: Partial<SeasonPalette> | undefined;
  motion: MotionOverride | undefined;
};

/** The limits of `snowfallDensity`. */
export const SNOWFALL_DENSITY = { min: 20, max: 160, default: 90 } as const;

const ignore = () => {};

const DEFAULT_SETTINGS: SeasonSettings = {
  season: 'none',
  setSeason: ignore,
  decorations: true,
  snowfall: true,
  snowfallDensity: SNOWFALL_DENSITY.default,
  palette: undefined,
  motion: undefined,
};

const SeasonContext = createContext<SeasonSettings>(DEFAULT_SETTINGS);

/**
 * The screens in front that speak for the falling snow, under one provider. A `SeasonScope` with
 * `focused` claims it while it is true; the deepest claim decides, and of two at the same depth
 * the later one. Only the snow reads it, so a change of screen redraws nothing else.
 */
type SeasonScreens = {
  /** Claims the snow for a screen's settings; the returned function lets it go. */
  claim: (depth: number, settings: SeasonSettings) => () => void;
  subscribe: (listener: () => void) => () => void;
  /** The settings of the screen in front that spoke last, or `null` when none does. */
  front: () => SeasonSettings | null;
};

function createSeasonScreens(): SeasonScreens {
  const claims = new Map<number, { depth: number; settings: SeasonSettings }>();
  const listeners = new Set<() => void>();
  let last = 0;
  let front: SeasonSettings | null = null;
  const settle = () => {
    let best: { id: number; depth: number; settings: SeasonSettings } | undefined;
    for (const [id, claim] of claims)
      if (!best || claim.depth > best.depth || (claim.depth === best.depth && id > best.id))
        best = { id, ...claim };
    const settings = best?.settings ?? null;
    if (settings === front) return;
    front = settings;
    listeners.forEach((listener) => listener());
  };
  return {
    claim(depth, settings) {
      last += 1;
      const id = last;
      claims.set(id, { depth, settings });
      settle();
      return () => {
        claims.delete(id);
        settle();
      };
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    front: () => front,
  };
}

/** Where a part sits: its provider's screens, and how many scopes lie between it and them. */
type SeasonPlace = { screens: SeasonScreens | null; depth: number };

const SeasonPlaceContext = createContext<SeasonPlace>({ screens: null, depth: 0 });

/**
 * A palette or a role list is usually written inline, so it is a new object on every render.
 * These hold one copy for as long as the values stay the same, so the decorated components under
 * the provider are not drawn again for nothing.
 */
function usePaletteByValue(palette: Partial<SeasonPalette> | undefined) {
  const key = palette
    ? JSON.stringify(
        Object.entries(palette)
          .filter(([, colour]) => colour !== undefined)
          .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      )
    : '';
  return useMemo<Partial<SeasonPalette> | undefined>(
    () =>
      key
        ? (Object.fromEntries(JSON.parse(key) as [string, string][]) as Partial<SeasonPalette>)
        : undefined,
    [key],
  );
}

function useDecorationsByValue<T extends boolean | readonly ThemeDecorationRole[] | undefined>(
  decorations: T,
): T {
  const key =
    decorations === undefined || typeof decorations === 'boolean'
      ? String(decorations)
      : `roles:${[...new Set(decorations)].sort().join(',')}`;
  return useMemo(() => {
    if (key === 'undefined') return undefined;
    if (key === 'true' || key === 'false') return key === 'true';
    const roles = key.slice('roles:'.length);
    return roles ? (roles.split(',') as ThemeDecorationRole[]) : [];
  }, [key]) as T;
}

function density(value: number | undefined, inherited: number): number {
  if (value === undefined || !Number.isFinite(value)) return inherited;
  return Math.min(SNOWFALL_DENSITY.max, Math.max(SNOWFALL_DENSITY.min, Math.round(value)));
}

/** Supplies the decoration slot for a subtree: the season's renderer, or `null` to clear it. */
function SeasonLayer({
  settings,
  place,
  children,
}: {
  settings: SeasonSettings;
  place: SeasonPlace;
  children: ReactNode;
}) {
  const flat = useReduceTransparency();
  const { season, decorations, palette } = settings;
  const renderDecoration = useMemo(
    () =>
      season === 'none' ? null : seasonDecorationRenderer({ season, decorations, palette, flat }),
    [season, decorations, palette, flat],
  );
  return (
    <SeasonContext.Provider value={settings}>
      <SeasonPlaceContext.Provider value={place}>
        <ThemeDecorationScope renderDecoration={renderDecoration}>{children}</ThemeDecorationScope>
      </SeasonPlaceContext.Provider>
    </SeasonContext.Provider>
  );
}

/**
 * Turns a season on for the app. Keep your own `ThemeProvider` and preset: the season is a layer
 * over them, and every component that supports it wears it in its own shape. Mount it above your
 * overlay host so sheets, menus and toasts wear it too. With `season="none"` nothing is drawn.
 * Screens tell its falling snow what to do through `SeasonScope` with `focused`.
 */
export function SeasonProvider({
  children,
  season: requested = 'none',
  onSeasonChange,
  decorations: decorationsProp = true,
  snowfall = true,
  snowfallDensity,
  palette: paletteProp,
  motion,
}: SeasonProviderProps) {
  const decorations = useDecorationsByValue(decorationsProp);
  const palette = usePaletteByValue(paletteProp);
  // The prop seeds the choice; a new prop replaces it, and the same prop leaves a pick alone.
  const [choice, setChoice] = useState({ requested, season: requested });
  if (choice.requested !== requested) setChoice({ requested, season: requested });
  const season = choice.requested === requested ? choice.season : requested;
  const notify = useRef(onSeasonChange);
  useEffect(() => {
    notify.current = onSeasonChange;
  }, [onSeasonChange]);
  const setSeason = useCallback(
    (next: Season) => {
      setChoice({ requested, season: next });
      notify.current?.(next);
    },
    [requested],
  );
  const settings = useMemo<SeasonSettings>(
    () => ({
      season,
      setSeason,
      decorations,
      snowfall,
      snowfallDensity: density(snowfallDensity, SNOWFALL_DENSITY.default),
      palette,
      motion,
    }),
    [season, setSeason, decorations, snowfall, snowfallDensity, palette, motion],
  );
  // One list of screens in front for the provider's whole life.
  const [screens] = useState(createSeasonScreens);
  const place = useMemo<SeasonPlace>(() => ({ screens, depth: 0 }), [screens]);
  return (
    <SeasonLayer settings={settings} place={place}>
      {children}
    </SeasonLayer>
  );
}

/**
 * Pins a subtree to its own season, whatever the app is wearing: `season="none"` keeps a screen
 * plain, and `season="christmas"` dresses a preview. A setting left out follows the provider
 * above; `setSeason` from `useSeason` still changes the app's season. Around a whole screen, pass
 * its focus as `focused` and the snow over the app follows the screen while it is in front.
 */
export function SeasonScope({
  children,
  season,
  decorations: decorationsProp,
  snowfall,
  snowfallDensity,
  palette: paletteProp,
  motion,
  focused,
}: SeasonScopeProps) {
  const parent = useContext(SeasonContext);
  const around = useContext(SeasonPlaceContext);
  const decorations = useDecorationsByValue(decorationsProp);
  const palette = usePaletteByValue(paletteProp);
  const settings = useMemo<SeasonSettings>(
    () => ({
      season: season ?? parent.season,
      setSeason: parent.setSeason,
      decorations: decorations ?? parent.decorations,
      snowfall: snowfall ?? parent.snowfall,
      snowfallDensity: density(snowfallDensity, parent.snowfallDensity),
      palette: palette ?? parent.palette,
      motion: motion ?? parent.motion,
    }),
    [parent, season, decorations, snowfall, snowfallDensity, palette, motion],
  );
  const place = useMemo<SeasonPlace>(
    () => ({ screens: around.screens, depth: around.depth + 1 }),
    [around],
  );
  const { screens, depth } = place;
  // Before paint, so a screen that stops the snow never shows a frame of it.
  useLayoutEffect(() => {
    if (!focused || !screens) return;
    return screens.claim(depth, settings);
  }, [focused, screens, depth, settings]);
  return (
    <SeasonLayer settings={settings} place={place}>
      {children}
    </SeasonLayer>
  );
}

const subscribeNever = () => () => {};
const noScreen = () => null;

/**
 * The settings the season's falling snow follows from here. Directly under `SeasonProvider` they
 * are those of the screen in front (a `SeasonScope` with `focused`), or the provider's own when no
 * screen in front speaks; inside a `SeasonScope` they are that scope's. `SeasonOverlay` reads
 * them; read them yourself only to draw snow of your own.
 */
export function useSeasonSnowfall(): SeasonSettings {
  const local = useContext(SeasonContext);
  const { screens, depth } = useContext(SeasonPlaceContext);
  const front = useSyncExternalStore(
    screens?.subscribe ?? subscribeNever,
    screens?.front ?? noScreen,
    screens?.front ?? noScreen,
  );
  return depth === 0 && front ? front : local;
}

/** The season this part of the app wears, and a setter that changes the app's season. */
export function useSeason(): { season: Season; setSeason: (season: Season) => void } {
  const { season, setSeason } = useContext(SeasonContext);
  return useMemo(() => ({ season, setSeason }), [season, setSeason]);
}

/** The settings around the active season, for the season's own parts. */
export function useSeasonSettings(): SeasonSettings {
  return useContext(SeasonContext);
}
