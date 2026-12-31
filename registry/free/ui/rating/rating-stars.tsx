// swipeui:rating@2.1.1
import { I18nManager, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { cn } from '@/components/swipeui/lib/cn';
import { RATING_PALETTE, RATING_SHAPES } from '@/components/swipeui/ui/rating-palette';

/** The grid the shapes are drawn on, and their line. */
const GRID = 24;
const STROKE = 1.6;

export type RatingStarsProps = {
  /** The score, with its fraction: 4.3 fills three tenths of the fifth star. */
  value: number;
  /** How many stars, 1–10. @default 5 */
  max?: number;
  /** A star's size in points. @default 16 */
  size?: number;
  /** The space between two stars in points. @default 1 */
  gap?: number;
  /** The shape. @default 'star' */
  icon?: 'star' | 'heart';
  /** What screen readers hear. @default '4.3 of 5 stars' */
  accessibilityLabel?: string;
  /** Hides the row from screen readers, for a card that says the score itself. @default false */
  decorative?: boolean;
  /** Root classes. */
  className?: string;
  /** Root style. */
  style?: StyleProp<ViewStyle>;
  /** Root ID; a part-filled star adds `-part`. */
  testID?: string;
};

/**
 * A small still row of Rating's own stars, for a review, a product or a list row. It has no touch
 * targets and no gestures, so the stars sit close together at any size. Stars past the score are
 * outlines, so the score never rests on colour alone.
 */
export function RatingStars({
  value,
  max = 5,
  size = 16,
  gap = 1,
  icon = 'star',
  accessibilityLabel,
  decorative = false,
  className,
  style,
  testID,
}: RatingStarsProps) {
  const muted = String(useCSSVariable('--color-muted-foreground'));
  if (!Number.isInteger(max) || max < 1 || max > 10)
    throw new RangeError('RatingStars max must be an integer from 1 to 10.');
  const score = Math.max(0, Math.min(max, Number.isFinite(value) ? value : 0));
  const whole = Math.floor(score);
  const part = score - whole;
  const pitch = size + gap;
  const width = max * size + (max - 1) * gap;
  const color = RATING_PALETTE[icon];
  // One canvas for the row: right to left, the first star sits at its right end.
  const slot = (index: number) => (I18nManager.isRTL ? max - 1 - index : index) * pitch;
  return (
    <View
      accessible={!decorative}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? `${score} of ${max} stars`}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'auto'}
      className={cn('shrink-0', className)}
      style={[{ width, height: size }, style]}
      testID={testID}
    >
      <Svg width={width} height={size}>
        {Array.from({ length: max }, (_, index) => (
          <Path
            key={index}
            d={RATING_SHAPES[icon]}
            transform={`translate(${slot(index)} 0) scale(${size / GRID})`}
            fill={index < whole ? color : 'none'}
            stroke={index < whole ? color : muted}
            strokeWidth={STROKE}
          />
        ))}
      </Svg>
      {part > 0 ? (
        <View
          pointerEvents="none"
          className="absolute top-0 overflow-hidden"
          style={{ start: whole * pitch, width: size * part, height: size }}
          testID={testID ? `${testID}-part` : undefined}
        >
          <View style={{ width: size, height: size }}>
            <Svg width={size} height={size} viewBox={`0 0 ${GRID} ${GRID}`}>
              <Path d={RATING_SHAPES[icon]} fill={color} stroke={color} strokeWidth={STROKE} />
            </Svg>
          </View>
        </View>
      ) : null}
    </View>
  );
}
