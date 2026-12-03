// swipeui:screen-core@1.1.0
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useColorToken } from '@/components/swipeui/lib/screen-tokens';

/** A point down an edge's height (0 at its top, 1 at its foot) and its strength there (0–1). */
export type ScrollEdgeStop = { at: number; opacity: number };

export type ScrollEdgeFadeProps = {
  /** The screen edge it sits on. */
  edge: 'top' | 'bottom';
  /** Its height from that edge, in points. */
  height: number;
  /** Its strength down its height, from its top to its foot. */
  stops: readonly ScrollEdgeStop[];
  /** The colour token it fades from: the surface the list scrolls on. @default '--color-background' */
  color?: string;
  /** The gradient's id, unique on the screen. */
  id: string;
  testID?: string;
};

/**
 * The soft edge a list scrolls under at the top or foot of a screen: a gradient of a colour token,
 * standing in for a progressive blur. Draw it over the list, under the floating header or bar; it
 * takes no touches.
 */
export function ScrollEdgeFade({
  edge,
  height,
  stops,
  color = '--color-background',
  id,
  testID,
}: ScrollEdgeFadeProps) {
  const fill = useColorToken(color);
  const top = edge === 'top';
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        top ? { bottom: undefined } : { top: undefined },
        { height },
      ]}
      testID={testID}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            {stops.map((stop, index) => (
              <Stop key={index} offset={stop.at} stopColor={fill} stopOpacity={stop.opacity} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
