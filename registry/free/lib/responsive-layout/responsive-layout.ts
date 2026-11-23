// swipeui:responsive-layout@1.0.0
import { useCallback, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import type { LayoutChangeEvent } from 'react-native';

/** Composition policy in points, based on available width rather than device identity. */
export function resolveLayout(width: number, fontScale = 1) {
  const available = Number.isFinite(width) ? Math.max(0, width) : 0;
  const size = available < 600 ? 'compact' : available < 900 ? 'medium' : 'expanded';
  const gutter = size === 'compact' ? 16 : 24;
  const contentWidth = Math.max(0, available - gutter * 2);
  const columns = Math.max(
    1,
    Math.min(
      size === 'expanded' ? 3 : size === 'medium' ? 2 : 1,
      Math.floor((contentWidth + 16) / (280 * Math.max(1, fontScale) + 16)),
    ),
  );
  return { size, gutter, contentWidth, columns, readingWidth: Math.min(672, contentWidth) };
}

/** Measure a container before choosing its layout; zero width keeps the first render compact.
 * Attach onLayout to the containing View. Window height and font scale remain reactive.
 */
export function useResponsiveLayout() {
  const window = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  }, []);
  return {
    ...resolveLayout(width, window.fontScale),
    width,
    height: window.height,
    fontScale: window.fontScale,
    onLayout,
  };
}
