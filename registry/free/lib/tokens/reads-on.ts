// swipeui:tokens@1.4.0
const HEX = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;

/** Red, green, blue and alpha from 0 to 1, or undefined for any form but hex. */
function channels(color: string) {
  if (!HEX.test(color)) return undefined;
  const hex = color.length < 6 ? color.replace(/[\da-f]/gi, '$&$&') : color;
  const at = (i: number) => parseInt(hex.slice(i, i + 2), 16) / 255;
  return { rgb: [at(1), at(3), at(5)], alpha: hex.length === 9 ? at(7) : 1 };
}

type Channels = NonNullable<ReturnType<typeof channels>>;

function over(top: Channels, below: Channels): Channels {
  const rgb = top.rgb.map((c, i) => c * top.alpha + (below.rgb[i] ?? 0) * (1 - top.alpha));
  return { rgb, alpha: 1 };
}

function luminance({ rgb }: Channels) {
  const [red = 0, green = 0, blue = 0] = rgb.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/**
 * True when `ink` has at least `min` contrast (WCAG) on `surface`. Pass 3 for icons.
 * `under` is what shows through a translucent `surface`.
 * It reads hex colours, the form Uniwind's `useCSSVariable` gives on a phone. Any other form
 * counts as readable, so a component keeps its usual look when the answer can't be known.
 *
 * @example
 * const [ink, accent] = useCSSVariable(['--color-foreground', '--color-accent']);
 * const fill = readsOn(String(ink), String(accent)) ? 'bg-accent' : 'bg-foreground/16';
 */
export function readsOn(ink: string, surface: string, min = 4.5, under = surface): boolean {
  const [text, fill, base] = [channels(ink), channels(surface), channels(under)];
  if (!text || !fill || !base) return true;
  const ground = fill.alpha < 1 ? over(fill, base) : fill;
  const [a, b] = [luminance(over(text, ground)), luminance(ground)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= min;
}
