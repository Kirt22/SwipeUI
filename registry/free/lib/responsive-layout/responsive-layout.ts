// swipeui:responsive-layout@1.0.1
import { useCallback, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { textScale } from '@/components/swipeui/lib/tokens';
import type { LayoutChangeEvent } from 'react-native';

/**
 * Composition policy in points, based on available width rather than device identity.
 * `fontScale` is held to the text limit, so a column needs only the room its text can take.
 */
export function resolveLayout(width: number, fontScale = 1) {
  const available = Number.isFinite(width) ? Math.max(0, width) : 0;
  const size = available < 600 ? 'compact' : available < 900 ? 'medium' : 'expanded';
  const gutter = size === 'compact' ? 16 : 24;
  const contentWidth = Math.max(0, available - gutter * 2);
  const columns = Math.max(
    1,
    Math.min(
      size === 'expanded' ? 3 : size === 'medium' ? 2 : 1,
      Math.floor((contentWidth + 16) / (280 * Math.max(1, textScale(fontScale)) + 16)),
    ),
  );
  return { size, gutter, contentWidth, columns, readingWidth: Math.min(672, contentWidth) };
}

/** Measure a container before choosing its layout; zero width keeps the first render compact.
 * Attach onLayout to the containing View. Window height and font scale remain reactive;
 * `fontScale` is the text scale, held to the text limit.
 */
export function useResponsiveLayout() {
  const window = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  }, []);
  return {
    ...resolveLayout(width, textScale(window.fontScale)),
    width,
    height: window.height,
    fontScale: textScale(window.fontScale),
    onLayout,
  };
}
