// swipeui:screen-core@1.1.0
import { useId, useMemo } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { cn } from '@/components/swipeui/lib/cn';
import { createSeededRandom, hashString } from '@/components/swipeui/lib/screen-core';

export type ScreenArtworkPattern = 'orbs' | 'waves' | 'rings' | 'stripes';

/** The five chart colours every preset defines; artwork rotates through them by seed. */
const CHART_PALETTE = [
  '--color-chart-1',
  '--color-chart-2',
  '--color-chart-3',
  '--color-chart-4',
  '--color-chart-5',
] as const;
const PATTERNS: readonly ScreenArtworkPattern[] = ['orbs', 'waves', 'rings', 'stripes'];

export type ScreenArtworkProps = {
  /** Chooses the colours and shapes. The same seed always draws the same artwork. */
  seed: string;
  /** Shape family. @default chosen from the seed */
  pattern?: ScreenArtworkPattern;
  /**
   * CSS colour variables to blend, background first. Two give a gradient; a third tints the shapes.
   * @default three of the preset's chart colours, rotated by the seed
   */
  palette?: readonly string[];
  /** Read by screen readers. Without it the artwork is decorative and hidden. */
  accessibilityLabel?: string;
  /** Root classes; give it a size and a radius role such as `rounded-card`. */
  className?: string;
  /** Root style. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier. */
  testID?: string;
};

type Shape =
  | { kind: 'circle'; cx: number; cy: number; r: number; opacity: number; stroke?: number }
  | { kind: 'path'; d: string; opacity: number };

/** Pure geometry for a seed and pattern, in a 100 × 100 box. */
export function screenArtworkShapes(seed: string, pattern: ScreenArtworkPattern): Shape[] {
  const random = createSeededRandom(`${seed}:${pattern}`);
  const between = (min: number, max: number) => min + random() * (max - min);
  switch (pattern) {
    case 'orbs':
      return Array.from({ length: 3 }, (_, index) => ({
        kind: 'circle' as const,
        cx: between(10, 90),
        cy: between(10, 90),
        r: between(18, 42) - index * 4,
        opacity: 0.35 - index * 0.08,
      }));
    case 'waves':
      return Array.from({ length: 3 }, (_, index) => {
        const base = 45 + index * 18;
        const lift = between(8, 20);
        return {
          kind: 'path' as const,
          d: `M0 ${base} Q25 ${base - lift} 50 ${base} T100 ${base} V100 H0 Z`,
          opacity: 0.22 + index * 0.1,
        };
      });
    case 'rings': {
      const cx = between(25, 75);
      const cy = between(25, 75);
      return Array.from({ length: 4 }, (_, index) => ({
        kind: 'circle' as const,
        cx,
        cy,
        r: 14 + index * 14,
        opacity: 0.4 - index * 0.08,
        stroke: 5 - index,
      }));
    }
    case 'stripes': {
      const width = between(9, 14);
      return Array.from({ length: 6 }, (_, index) => {
        const start = -40 + index * width * 2.2;
        return {
          kind: 'path' as const,
          d: `M${start} 100 L${start + 60} 0 H${start + 60 + width} L${start + width} 100 Z`,
          opacity: 0.18 + (index % 2) * 0.1,
        };
      });
    }
  }
}

/**
 * Original abstract artwork for covers, banners and avatars when there's no photo. It draws from
 * the active preset's chart colours, so it follows every theme in light and dark. Items never ship
 * photos; pass your own images where you have them.
 */
export function ScreenArtwork({
  seed,
  pattern,
  palette,
  accessibilityLabel,
  className,
  style,
  testID,
}: ScreenArtworkProps) {
  const hash = hashString(seed);
  const chosen = pattern ?? PATTERNS[hash % PATTERNS.length] ?? 'orbs';
  const names = useMemo(
    () =>
      palette?.length
        ? [...palette]
        : [0, 1, 3].map(
            (offset) => CHART_PALETTE[(hash + offset) % CHART_PALETTE.length] as string,
          ),
    [hash, palette],
  );
  const resolved = useCSSVariable(names);
  const colours = (Array.isArray(resolved) ? resolved : [resolved]).map((value) =>
    value === undefined ? 'transparent' : String(value),
  );
  const from = colours[0] ?? 'transparent';
  const to = colours[1] ?? from;
  const ink = colours[2] ?? to;
  const shapes = useMemo(() => screenArtworkShapes(seed, chosen), [seed, chosen]);
  // SVG references need a plain identifier; React IDs contain colons.
  const gradient = `screen-art-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const label = accessibilityLabel?.trim();

  return (
    <View
      className={cn('overflow-hidden', className)}
      style={style}
      testID={testID}
      accessible={Boolean(label)}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label || undefined}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={from} />
            <Stop offset="1" stopColor={to} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#${gradient})`} />
        {shapes.map((shape, index) =>
          shape.kind === 'circle' ? (
            <Circle
              key={index}
              cx={shape.cx}
              cy={shape.cy}
              r={shape.r}
              fill={shape.stroke ? 'none' : ink}
              stroke={shape.stroke ? ink : undefined}
              strokeWidth={shape.stroke}
              opacity={shape.opacity}
            />
          ) : (
            <Path key={index} d={shape.d} fill={ink} opacity={shape.opacity} />
          ),
        )}
      </Svg>
    </View>
  );
}
