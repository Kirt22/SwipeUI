/** The themes every item is recorded in. */
export type MediaTheme = 'light' | 'dark';

/**
 * A clip's base file name: `<item>[-<variant>]-<theme>`. The variant is left
 * out when it is `default` (or the item has none). `pnpm record` writes these
 * names and block pages read them.
 */
export function clipName(
  item: string,
  variant: string | undefined,
  theme: MediaTheme,
  choices: { preset?: string; motion?: string } = {},
): string {
  return [
    item,
    variant && variant !== 'default' ? variant : undefined,
    choices.preset ? `preset-${choices.preset}` : undefined,
    choices.motion ? `motion-${choices.motion}` : undefined,
    theme,
  ]
    .filter(Boolean)
    .join('-');
}

/**
 * The 16:9 clip and poster for a variant and theme, next to the clip that an
 * item's `meta.video` points at (the dark 16:9 clip of its first variant).
 * Undefined until the item has been recorded and uploaded.
 */
export function mediaUrls(
  meta: { video?: string },
  item: string,
  variant: string | undefined,
  theme: MediaTheme,
): { video: string; poster: string } | undefined {
  if (!meta.video) return undefined;
  const folder = meta.video.slice(0, meta.video.lastIndexOf('/') + 1);
  const base = `${folder}${clipName(item, variant, theme)}`;
  return { video: `${base}-16x9.mp4`, poster: `${base}-poster.jpg` };
}
