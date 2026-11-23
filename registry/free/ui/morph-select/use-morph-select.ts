// swipeui:morph-select@1.1.1
import { useMemo } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import type { ItemFrame, PressDragFrame } from '@/components/swipeui/lib/selection-core';

/** Search shows above this many options with `search="auto"`. */
export const AUTO_SEARCH_LIMIT = 8;

/** Whether the panel shows a search field. */
export function showsSearch(search: 'auto' | 'always' | 'never', count: number): boolean {
  return search === 'always' || (search === 'auto' && count > AUTO_SEARCH_LIMIT);
}

/** A rectangle in window coordinates. */
export type WindowRect = { x: number; y: number; width: number; height: number };

/**
 * Where the open panel sits in the window: over the pill, growing from its `align` edge (`start`
 * follows the reading direction), at least as wide as the pill, kept inside the window with a 16pt
 * margin.
 */
export function panelRect(
  pill: WindowRect,
  panel: { width: number; height: number },
  align: 'start' | 'end',
  rtl: boolean,
  window: { width: number; height: number },
  margin = 16,
): WindowRect {
  const width = Math.min(Math.max(panel.width, pill.width), window.width - margin * 2);
  const fromLeft = (align === 'start') !== rtl;
  let x = fromLeft ? pill.x : pill.x + pill.width - width;
  x = Math.max(margin, Math.min(x, window.width - margin - width));
  const height = Math.min(panel.height, Math.max(120, window.height - pill.y - margin));
  return { x, y: pill.y, width, height };
}

/**
 * The rows' hit areas in window coordinates, for press-drag-release: each row's frame inside the
 * list, moved by the list's place in the panel, the panel's place in the window and the scroll,
 * clipped to the panel. Disabled rows are left out.
 */
export function rowWindowFrames(
  rows: readonly (ItemFrame | undefined)[],
  disabled: readonly boolean[],
  panel: WindowRect,
  list: { x: number; y: number },
  scrollY: number,
): PressDragFrame[] {
  const frames: PressDragFrame[] = [];
  rows.forEach((frame, index) => {
    if (!frame || disabled[index]) return;
    const top = panel.y + list.y + frame.y - scrollY;
    const clippedTop = Math.max(panel.y, top);
    const clippedBottom = Math.min(panel.y + panel.height, top + frame.height);
    if (clippedBottom <= clippedTop) return;
    frames.push({
      index,
      x: panel.x + list.x + frame.x,
      y: clippedTop,
      width: frame.width,
      height: clippedBottom - clippedTop,
    });
  });
  return frames;
}

/** ★ A downward swipe on the panel's handle closes it without picking. */
export function useSwipeToClose({
  enabled,
  onClose,
  testID,
}: {
  enabled: boolean;
  onClose: () => void;
  testID?: string;
}) {
  return useMemo(
    () =>
      Gesture.Pan()
        .enabled(enabled)
        .activeOffsetY([-12, 12])
        .failOffsetX([-16, 16])
        .withTestId(testID ? `${testID}-swipe-close` : 'morph-swipe-close')
        .onEnd((event, success) => {
          if (!success) return;
          if (event.translationY > 40 || event.velocityY > 600) scheduleOnRN(onClose);
        }),
    [enabled, onClose, testID],
  );
}
