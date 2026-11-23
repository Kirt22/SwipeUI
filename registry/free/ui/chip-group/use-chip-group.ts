// swipeui:chip-group@2.0.0
/** Which options show while folded: the first `maxVisible`, plus any chosen ones further on. */
export function visibleOptions<T extends { value: string }>(
  options: readonly T[],
  selected: readonly string[],
  maxVisible: number | undefined,
  expanded: boolean,
): { shown: T[]; hidden: number } {
  if (expanded || maxVisible === undefined || maxVisible >= options.length)
    return { shown: [...options], hidden: 0 };
  const shown = options.filter(
    (option, index) => index < Math.max(0, maxVisible) || selected.includes(option.value),
  );
  return { shown, hidden: options.length - shown.length };
}

/** The new value after a chip is turned on or off, in option order. */
export function nextValue<T extends string>(
  options: readonly { value: T }[],
  selected: readonly T[],
  value: T,
  on: boolean,
  type: 'single' | 'multiple',
  clearable: boolean,
): T[] {
  if (type === 'single') {
    if (on) return [value];
    return clearable ? [] : [...selected];
  }
  return options
    .filter((option) => (option.value === value ? on : selected.includes(option.value)))
    .map((option) => option.value);
}

/**
 * Scroll offsets as the distance of the visible window's left edge from the content's left edge.
 * Native scroll views report that already, in either direction; browsers report right-to-left
 * rows from their right edge (0, then negative), so they're shifted by the scrollable width.
 */
export function physicalOffset(
  offset: number,
  content: number,
  viewport: number,
  rtl: boolean,
  web: boolean,
): number {
  return rtl && web ? offset + Math.max(0, content - viewport) : offset;
}

/** The scroll offset that shows the window from a physical left edge (the inverse of `physicalOffset`). */
export function scrollOffset(
  physical: number,
  content: number,
  viewport: number,
  rtl: boolean,
  web: boolean,
): number {
  return rtl && web ? physical - Math.max(0, content - viewport) : physical;
}

/** Whether a scroll row's edges have more content past them: `start` and `end` in layout terms. */
export function edgeState(
  physical: number,
  content: number,
  viewport: number,
  rtl: boolean,
): { start: boolean; end: boolean } {
  const max = Math.max(0, content - viewport);
  if (max <= 1) return { start: false, end: false };
  const left = physical > 1;
  const right = physical < max - 1;
  return rtl ? { start: right, end: left } : { start: left, end: right };
}

/** Where (physically) to scroll so a chip is in view with `margin` to spare, or null when it already is. */
export function scrollTarget(
  frame: { x: number; width: number },
  offset: number,
  viewport: number,
  margin: number,
): number | null {
  if (frame.x - margin < offset) return Math.max(0, frame.x - margin);
  if (frame.x + frame.width + margin > offset + viewport)
    return frame.x + frame.width + margin - viewport;
  return null;
}
