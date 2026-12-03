// swipeui:screen-core@1.1.0
/**
 * SVG path builders for drawn glyphs on a 24-point grid, shared by the kits' icon sets and the
 * items taken from them, so a shape drawn from them comes out the same everywhere.
 */

/** A circle centred on `cx`, `cy` with radius `r`, as two arcs. */
export function circlePath(cx: number, cy: number, r: number) {
  return `M${cx} ${cy - r}a${r} ${r} 0 1 1 0 ${r * 2}a${r} ${r} 0 1 1 0-${r * 2}z`;
}

/** A `w` × `h` rectangle at `x`, `y` with corners of radius `r`. */
export function roundedRectPath(x: number, y: number, w: number, h: number, r: number) {
  return `M${x + r} ${y}h${w - r * 2}a${r} ${r} 0 0 1 ${r} ${r}v${h - r * 2}a${r} ${r} 0 0 1-${r} ${r}h-${
    w - r * 2
  }a${r} ${r} 0 0 1-${r}-${r}v-${h - r * 2}a${r} ${r} 0 0 1 ${r}-${r}z`;
}
