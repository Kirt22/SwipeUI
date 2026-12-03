// swipeui:settings-core@2.0.0
import { isValidElement } from 'react';
import type { ReactNode } from 'react';
import { I18nManager, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import type { SettingsIconName } from '@/components/swipeui/settings/settings-core';

/**
 * One two-tone icon on a 24-point grid: `fill` shapes take a soft wash of the colour, `solid`
 * shapes take the full colour, and `stroke` paths draw the outline over both.
 */
type SettingsIconShape = {
  fill?: readonly string[];
  solid?: readonly string[];
  stroke: readonly string[];
};

const circle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}a${r} ${r} 0 1 1 0 ${r * 2}a${r} ${r} 0 1 1 0-${r * 2}z`;
const rounded = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}h${w - r * 2}a${r} ${r} 0 0 1 ${r} ${r}v${h - r * 2}a${r} ${r} 0 0 1-${r} ${r}h-${
    w - r * 2
  }a${r} ${r} 0 0 1-${r}-${r}v-${h - r * 2}a${r} ${r} 0 0 1 ${r}-${r}z`;

const BELL = 'M6 10a6 6 0 0 1 12 0c0 5.5 2.5 7.5 2.5 7.5h-17S6 15.5 6 10z';
const PALETTE =
  'M12 3a9 9 0 0 0 0 18c1.2 0 2-.8 2-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z';
const EYE = 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z';
const PAGE =
  'M6 4.5A1.5 1.5 0 0 1 7.5 3H14l4 4v12.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5z';
const SHIELD = 'M12 3 5 5.8v5.4c0 4.4 3 8.3 7 9.8 4-1.5 7-5.4 7-9.8V5.8z';
const HEART =
  'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z';
const STAR = 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z';
const MOON = 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z';
const SPARKLE = 'M11 3.5l1.9 4.9 4.9 1.9-4.9 1.9L11 17.1l-1.9-4.9-4.9-1.9 4.9-1.9z';
const SPARKLE_SMALL = 'M18.5 14.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z';
const CROWN = 'M4 8l4.2 3.6L12 5l3.8 6.6L20 8l-1.6 9.5H5.6z';
const SPEAKER = 'M4 9.5h3.5L12 5.5v13l-4.5-4H4z';
const BUG = 'M7.5 11a4.5 4.5 0 0 1 9 0v3.5a4.5 4.5 0 0 1-9 0z';
const MEGAPHONE = 'M4 10.2a1.7 1.7 0 0 1 1.7-1.7H8l8.5-4.5v15L8 14.5H5.7A1.7 1.7 0 0 1 4 12.8z';
const DOOR = 'M13 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H13';
const BIN = 'M6 7l1 12.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 7z';
const TRAY = 'M4 13.5h4l1.5 2.5h5l1.5-2.5h4V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z';

/** Every built-in icon, drawn for SwipeUI. */
export const SETTINGS_ICONS: Record<SettingsIconName, SettingsIconShape> = {
  person: {
    fill: [circle(12, 8.25, 4.25), 'M4 20.5c.6-3.6 3.9-6 8-6s7.4 2.4 8 6z'],
    stroke: [circle(12, 8.25, 4.25), 'M4 20.5c.6-3.6 3.9-6 8-6s7.4 2.4 8 6z'],
  },
  account: {
    fill: [circle(12, 12, 9.5)],
    stroke: [
      circle(12, 12, 9.5),
      circle(12, 9.75, 3.25),
      'M6.2 18.6c1.2-2.3 3.3-3.6 5.8-3.6s4.6 1.3 5.8 3.6',
    ],
  },
  people: {
    fill: [circle(9, 8.5, 3.5), 'M2.5 19.5c.5-3 3.2-5 6.5-5s6 2 6.5 5z'],
    stroke: [
      circle(9, 8.5, 3.5),
      'M2.5 19.5c.5-3 3.2-5 6.5-5s6 2 6.5 5z',
      'M15.5 5.2a3.5 3.5 0 0 1 0 6.6',
      'M17.5 14.8c2.2.6 3.7 2.3 4 4.7',
    ],
  },
  bell: { fill: [BELL], stroke: [BELL, 'M10 20.5a2 2 0 0 0 4 0'] },
  palette: {
    fill: [PALETTE],
    solid: [circle(7.5, 11.5, 1.2), circle(10, 7.5, 1.2), circle(15, 7.5, 1.2)],
    stroke: [PALETTE],
  },
  globe: {
    fill: [circle(12, 12, 9)],
    stroke: [
      circle(12, 12, 9),
      'M3 12h18',
      'M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z',
    ],
  },
  ruler: {
    fill: ['M3 16.5 16.5 3 21 7.5 7.5 21z'],
    stroke: ['M3 16.5 16.5 3 21 7.5 7.5 21z', 'm7 12.5 2 2', 'm10 9.5 2 2', 'm13 6.5 2 2'],
  },
  lock: {
    fill: [rounded(5, 10, 14, 11, 2)],
    stroke: [rounded(5, 10, 14, 11, 2), 'M8 10V7a4 4 0 0 1 8 0v3', 'M12 14.5v2.5'],
  },
  shield: { fill: [SHIELD], stroke: [SHIELD, 'm9 12 2 2 4-4'] },
  sparkles: { fill: [SPARKLE, SPARKLE_SMALL], stroke: [SPARKLE, SPARKLE_SMALL] },
  download: { fill: [TRAY], stroke: [TRAY, 'M12 3.5v9', 'm8.5 9 3.5 3.5L15.5 9'] },
  export: { fill: [TRAY], stroke: [TRAY, 'M12 12.5v-9', 'm8.5 7 3.5-3.5L15.5 7'] },
  help: {
    fill: [circle(12, 12, 9)],
    solid: [circle(12, 17.25, 1.1)],
    stroke: [circle(12, 12, 9), 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7v.3'],
  },
  info: {
    fill: [circle(12, 12, 9)],
    solid: [circle(12, 7.75, 1.1)],
    stroke: [circle(12, 12, 9), 'M12 11v5.5'],
  },
  moon: { fill: [MOON], stroke: [MOON] },
  text: { stroke: ['M4 7V5h16v2', 'M12 5v14', 'M9 19h6'] },
  clock: { fill: [circle(12, 12, 9)], stroke: [circle(12, 12, 9), 'M12 7v5l3.5 2'] },
  mail: {
    fill: [rounded(3, 5, 18, 14, 2)],
    stroke: [rounded(3, 5, 18, 14, 2), 'm3.5 7 8.5 6 8.5-6'],
  },
  card: {
    fill: [rounded(3, 5, 18, 14, 2)],
    stroke: [rounded(3, 5, 18, 14, 2), 'M3 10h18', 'M7 15h4'],
  },
  logout: {
    fill: [DOOR + 'z'],
    stroke: [DOOR, 'M10 12h10.5', 'm17 8.5 3.5 3.5-3.5 3.5'],
  },
  trash: { fill: [BIN], stroke: [BIN, 'M4 7h16', 'M10 11v6', 'M14 11v6', 'M9 7V4.5h6V7'] },
  'eye-off': { fill: [EYE], stroke: [EYE, circle(12, 12, 2.75), 'M4 4l16 16'] },
  widgets: {
    fill: [rounded(14, 4, 6, 6, 1.5), rounded(4, 14, 6, 6, 1.5)],
    solid: [rounded(4, 4, 6, 6, 1.5), rounded(14, 14, 6, 6, 1.5)],
    stroke: [
      rounded(4, 4, 6, 6, 1.5),
      rounded(14, 4, 6, 6, 1.5),
      rounded(4, 14, 6, 6, 1.5),
      rounded(14, 14, 6, 6, 1.5),
    ],
  },
  haptics: {
    fill: [rounded(8, 3, 8, 18, 1.8)],
    stroke: [rounded(8, 3, 8, 18, 1.8), 'M4.5 8.5v7', 'M2 10.5v3', 'M19.5 8.5v7', 'M22 10.5v3'],
  },
  document: { fill: [PAGE], stroke: [PAGE, 'M14 3v4h4', 'M9 12h6', 'M9 15.5h6', 'M9 8.5h2.5'] },
  'document-shield': {
    fill: [
      'M11 21H6.5A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3H13l3.5 3.5V10H11z',
      'M17 12.5l3.5 1.3v2.6c0 2.2-1.5 4-3.5 4.6-2-.6-3.5-2.4-3.5-4.6v-2.6z',
    ],
    stroke: [
      'M11 21H6.5A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3H13l3.5 3.5V10',
      'M13 3v3.5h3.5',
      'M8 10h5',
      'M8 13.5h3',
      'M17 12.5l3.5 1.3v2.6c0 2.2-1.5 4-3.5 4.6-2-.6-3.5-2.4-3.5-4.6v-2.6z',
    ],
  },
  sliders: {
    fill: [rounded(3.5, 4.5, 17, 6, 3), rounded(3.5, 13.5, 17, 6, 3)],
    solid: [circle(16.5, 7.5, 1.75), circle(7.5, 16.5, 1.75)],
    stroke: [rounded(3.5, 4.5, 17, 6, 3), rounded(3.5, 13.5, 17, 6, 3)],
  },
  heart: { fill: [HEART], stroke: [HEART] },
  megaphone: {
    fill: [MEGAPHONE],
    stroke: [MEGAPHONE, 'M8 14.5l1.2 5h2.4l-1-4.2', 'M19.5 9.5a3 3 0 0 1 0 4'],
  },
  star: { fill: [STAR], stroke: [STAR] },
  lifebuoy: {
    fill: [circle(12, 12, 9)],
    stroke: [
      circle(12, 12, 9),
      circle(12, 12, 3.5),
      'M5.6 5.6l3.9 3.9',
      'M14.5 14.5l3.9 3.9',
      'M18.4 5.6l-3.9 3.9',
      'M9.5 14.5l-3.9 3.9',
    ],
  },
  crown: { fill: [CROWN], stroke: [CROWN, 'M6 20.5h12'] },
  chart: {
    fill: [rounded(4.5, 12, 4, 7.5, 1), rounded(10, 8, 4, 11.5, 1), rounded(15.5, 4.5, 4, 15, 1)],
    stroke: [rounded(4.5, 12, 4, 7.5, 1), rounded(10, 8, 4, 11.5, 1), rounded(15.5, 4.5, 4, 15, 1)],
  },
  bug: {
    fill: [BUG],
    stroke: [
      BUG,
      'M9.5 6.5a2.5 2.5 0 0 1 5 0',
      'M12 11v8',
      'M3.5 12.5h4',
      'M16.5 12.5h4',
      'M4.5 8l3 2',
      'M19.5 8l-3 2',
      'M4.5 18l3-2',
      'M19.5 18l-3-2',
    ],
  },
  speaker: {
    fill: [SPEAKER],
    stroke: [SPEAKER, 'M15.5 9a4 4 0 0 1 0 6', 'M18 6.5a7.5 7.5 0 0 1 0 11'],
  },
  image: {
    fill: [rounded(3, 4.5, 18, 15, 2)],
    solid: [circle(8.5, 9.5, 1.6)],
    stroke: [rounded(3, 4.5, 18, 15, 2), 'm3.5 17 5-5 4 4 2.5-2.5 5 5'],
  },
  'arrow-up-right': { stroke: ['M7 17 17 7', 'M8.5 7H17v8.5'] },
};

/** Icons that point somewhere, so they mirror in right-to-left layouts. */
const DIRECTIONAL = new Set<SettingsIconName>(['logout', 'arrow-up-right']);

/** A built-in icon in the given colour. Directional icons mirror in right-to-left layouts. */
export function SettingsGlyph({
  name,
  color,
  size = 22,
  strokeWidth = 1.8,
}: {
  name: SettingsIconName;
  color: string;
  size?: number;
  strokeWidth?: number;
}) {
  const icon = SETTINGS_ICONS[name];
  const mirror = I18nManager.isRTL && DIRECTIONAL.has(name);
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={mirror ? { transform: [{ scaleX: -1 }] } : undefined}
    >
      {(icon.fill ?? []).map((d) => (
        <Path key={`f${d}`} d={d} fill={color} fillOpacity={0.26} />
      ))}
      {(icon.solid ?? []).map((d) => (
        <Path key={`s${d}`} d={d} fill={color} />
      ))}
      {icon.stroke.map((d) => (
        <Path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}

/** True for a built-in icon name. */
export function isSettingsIconName(icon: unknown): icon is SettingsIconName {
  return typeof icon === 'string' && icon in SETTINGS_ICONS;
}

/**
 * The tile in front of a row: a quiet neutral square with the two-tone icon in its colour, so a
 * list of many colours stays calm in every preset and both schemes.
 */
export function SettingsIconTile({
  icon,
  tint = '--color-primary',
  size = 'regular',
}: {
  icon: SettingsIconName | ReactNode;
  /** The icon's colour, as a CSS colour variable. @default '--color-primary' */
  tint?: string;
  /** `regular` is a 40-point tile for two-line rows; `small` is 32 points. @default 'regular' */
  size?: 'regular' | 'small';
}) {
  const resolved = useCSSVariable(tint);
  const color = typeof resolved === 'string' ? resolved : 'transparent';
  const small = size === 'small';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className={
        small
          ? 'size-8 items-center justify-center rounded-control bg-foreground/8'
          : 'size-10 items-center justify-center rounded-control bg-foreground/8'
      }
    >
      {isSettingsIconName(icon) ? (
        <SettingsGlyph name={icon} color={color} size={small ? 18 : 22} />
      ) : isValidElement(icon) ? (
        icon
      ) : null}
    </View>
  );
}
