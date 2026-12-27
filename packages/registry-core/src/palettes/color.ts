/**
 * Colour maths for palettes: hex and sRGB, OKLab and OKLCH, mixing in OKLab, alpha compositing and
 * WCAG 2 contrast. Pure functions without dependencies, so every surface that shows a palette
 * computes the same values.
 */

/** sRGB channels from 0 to 1, gamma-encoded as in CSS. */
export type Rgb = readonly [red: number, green: number, blue: number];
/** OKLab lightness (0 to 1) and its two opponent axes. */
export type Oklab = readonly [lightness: number, a: number, b: number];

const HEX = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i;

/** Reads `#rrggbb` (any case). An alpha pair, if present, is ignored; see {@link alphaOf}. */
export function parseHex(hex: string): Rgb {
  const digits = HEX.exec(hex)?.[1];
  if (!digits) throw new Error(`Expected a #rrggbb colour, got "${hex}".`);
  const channelAt = (start: number) => Number.parseInt(digits.slice(start, start + 2), 16) / 255;
  return [channelAt(0), channelAt(2), channelAt(4)];
}

/** The alpha of `#rrggbbaa` from 0 to 1, or 1 for `#rrggbb`. */
export function alphaOf(hex: string): number {
  const match = HEX.exec(hex);
  if (!match) throw new Error(`Expected a #rrggbb colour, got "${hex}".`);
  return match[2] ? Number.parseInt(match[2], 16) / 255 : 1;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const pair = (value: number) =>
  Math.round(clamp(value) * 255)
    .toString(16)
    .padStart(2, '0');

/** Writes lowercase `#rrggbb`, clipping channels that fall outside sRGB. */
export function toHex([red, green, blue]: Rgb): string {
  return `#${pair(red)}${pair(green)}${pair(blue)}`;
}

/** Adds an alpha pair, giving `#rrggbbaa`. */
export function withAlpha(hex: string, alpha: number): string {
  return `${toHex(parseHex(hex))}${pair(alpha)}`;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** WCAG 2 relative luminance. */
export function luminance(hex: string): number {
  const [red, green, blue] = parseHex(hex);
  return 0.2126 * toLinear(red) + 0.7152 * toLinear(green) + 0.0722 * toLinear(blue);
}

/** WCAG 2 contrast ratio, from 1 to 21. Alpha is ignored: composite first. */
export function contrast(first: string, second: string): number {
  const one = luminance(first);
  const two = luminance(second);
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
}

/** Paints a translucent `#rrggbbaa` over an opaque colour, as the screen shows it. */
export function composite(top: string, under: string): string {
  const alpha = alphaOf(top);
  const [red, green, blue] = parseHex(top);
  const [baseRed, baseGreen, baseBlue] = parseHex(under);
  const blend = (over: number, base: number) => over * alpha + base * (1 - alpha);
  return toHex([blend(red, baseRed), blend(green, baseGreen), blend(blue, baseBlue)]);
}

/** sRGB hex to OKLab. */
export function toOklab(hex: string): Oklab {
  const [red, green, blue] = parseHex(hex).map(toLinear) as [number, number, number];
  // The eye's long, medium and short cones, cube-rooted as OKLab defines them.
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ];
}

/** OKLab to sRGB hex, clipping colours outside sRGB. */
export function fromOklab([lightness, a, b]: Oklab): string {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return toHex([
    fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]);
}

/** OKLCH: lightness from 0 to 1, chroma, and hue in degrees (0 for greys). */
export function toOklch(hex: string): { l: number; c: number; h: number } {
  const [l, a, b] = toOklab(hex);
  const c = Math.hypot(a, b);
  const h = c < 1e-4 ? 0 : (Math.atan2(b, a) * 180) / Math.PI;
  return { l, c, h: h < 0 ? h + 360 : h };
}

/** The CSS `oklch()` notation of a colour, rounded for display. */
export function formatOklch(hex: string): string {
  const { l, c, h } = toOklch(hex);
  return `oklch(${(l * 100).toFixed(1)}% ${c.toFixed(3)} ${h.toFixed(1)})`;
}

/** The CSS `rgb()` notation of a colour, in 0–255 channels. */
export function formatRgb(hex: string): string {
  const [red, green, blue] = parseHex(hex);
  const byte = (channel: number) => Math.round(channel * 255);
  return `rgb(${byte(red)} ${byte(green)} ${byte(blue)})`;
}

/** Mixes two colours in OKLab: `amount` 0 gives `from`, 1 gives `to`. */
export function mix(from: string, to: string, amount: number): string {
  const [startL, startA, startB] = toOklab(from);
  const [endL, endA, endB] = toOklab(to);
  const lerp = (start: number, end: number) => start + (end - start) * amount;
  return fromOklab([lerp(startL, endL), lerp(startA, endA), lerp(startB, endB)]);
}

/** The lowest contrast of a colour against several backgrounds. */
export function lowestContrast(colour: string, backgrounds: readonly string[]): number {
  return Math.min(...backgrounds.map((background) => contrast(colour, background)));
}

/**
 * Returns `colour` when it reaches `target` against every background. Otherwise it moves the
 * colour's OKLab lightness away from the backgrounds (lighter on dark ones, darker on light ones),
 * keeping its hue, until it does. Black or white is the last resort.
 */
export function ensureContrast(
  colour: string,
  backgrounds: readonly string[],
  target: number,
): string {
  if (lowestContrast(colour, backgrounds) >= target) return colour;
  const meanLuminance =
    backgrounds.reduce((sum, background) => sum + luminance(background), 0) / backgrounds.length;
  // 0.179 is where black and white contrast equally with a background.
  const lighter = meanLuminance < 0.179;
  const [start, a, b] = toOklab(colour);
  for (let step = 1; step <= 200; step++) {
    const lightness = lighter ? start + step * 0.005 : start - step * 0.005;
    if (lightness < 0 || lightness > 1) break;
    const candidate = fromOklab([lightness, a, b]);
    if (lowestContrast(candidate, backgrounds) >= target) return candidate;
  }
  return lighter ? '#ffffff' : '#000000';
}
