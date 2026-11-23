// swipeui:time-of-day-card@1.1.0
/** Resolved local-clock sky periods. */
export type TimeOfDayPeriod = 'morning' | 'afternoon' | 'night';
/** Artwork colours; the text swatches are chosen for legibility over the sky. */
export type TimeOfDayPalette = {
  /** Upper sky stop. */
  skyTop: string;
  /** Lower sky stop. */
  skyBottom: string;
  /** Sun or moon disc. */
  celestial: string;
  /** Radial halo, omitted under Reduce Transparency. */
  glow: string;
  /** Distant hill. */
  hillBack: string;
  /** Foreground hill. */
  hillFront: string;
  /** Faint haze, omitted under Reduce Transparency. */
  haze: string;
  /** Night stars. */
  star: string;
  /** Primary artwork text. */
  text: string;
  /** Supporting artwork text. */
  textMuted: string;
  /** Progress track. */
  track: string;
  /** Progress fill. */
  progress: string;
};
export type TimeOfDayPalettes = Record<TimeOfDayPeriod, TimeOfDayPalette>;
/** Override only the desired swatches in one or more periods. */
export type TimeOfDayPaletteOverrides = Partial<Record<TimeOfDayPeriod, Partial<TimeOfDayPalette>>>;
export const TIME_OF_DAY_PALETTES: TimeOfDayPalettes = {
  morning: {
    skyTop: '#854f48',
    skyBottom: '#3b607b',
    celestial: '#ffe8b0',
    glow: '#ffdaae',
    hillBack: '#644b61',
    hillFront: '#343f60',
    haze: '#d8bdcc',
    star: '#fff3df',
    text: '#ffffff',
    textMuted: '#f5f2f7',
    track: '#a9a2b4',
    progress: '#ffffff',
  },
  afternoon: {
    skyTop: '#315f99',
    skyBottom: '#466a82',
    celestial: '#f9e8b2',
    glow: '#fff1c7',
    hillBack: '#304d7a',
    hillFront: '#253f69',
    haze: '#b7d8e5',
    star: '#eef6ff',
    text: '#ffffff',
    textMuted: '#f1f5fc',
    track: '#8099ba',
    progress: '#ffffff',
  },
  night: {
    skyTop: '#141d40',
    skyBottom: '#303f66',
    celestial: '#dce9ff',
    glow: '#abcaff',
    hillBack: '#202d50',
    hillFront: '#151e3c',
    haze: '#8da5ce',
    star: '#dce9ff',
    text: '#ffffff',
    textMuted: '#e1e8f6',
    track: '#657293',
    progress: '#ffffff',
  },
};
