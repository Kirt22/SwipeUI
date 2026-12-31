// swipeui:icon-effect@1.0.0
/**
 * The colours icon effects are drawn in. An effect's `tone` is only the default of its `color`
 * prop: every shade a show needs is worked out from the "on" colour, never typed in.
 */

/** A colour as `#rrggbb`: the one form an animated paint may take. */
export type Hex = `#${string}`;

/** The default "on" colours. */
export type IconTone = 'heart' | 'gold' | 'green' | 'blue' | 'ember' | 'violet';

/** Each tone on a light and on a dark background. */
export const ICON_TONES: Readonly<Record<IconTone, Readonly<Record<'light' | 'dark', Hex>>>> = {
  heart: { light: '#f0314f', dark: '#ff4d68' },
  gold: { light: '#f2a60d', dark: '#ffbe2e' },
  green: { light: '#14a45c', dark: '#35cf7f' },
  blue: { light: '#2b63f0', dark: '#6d97ff' },
  ember: { light: '#f4591f', dark: '#ff7a42' },
  violet: { light: '#7a45ee', dark: '#a47dff' },
};

/** The outline of an icon that is off, for when the theme's own colour can't be read. */
export const ICON_OFF: Readonly<Record<'light' | 'dark', Hex>> = {
  light: '#77777d',
  dark: '#9d9da4',
};

/** What tints are mixed towards, and the light on a glossy shoulder. */
export const ICON_WHITE: Hex = '#ffffff';
