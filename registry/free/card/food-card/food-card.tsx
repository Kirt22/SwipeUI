// swipeui:food-card@1.3.0
import { useThemeSurface } from '@/components/swipeui/lib/theme';
import { isValidElement, useId } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { View } from 'react-native';
import type { ImageSourcePropType, StyleProp, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import type { ImageProps } from 'expo-image';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { cva } from 'class-variance-authority';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { FOOD_CARD_PALETTE } from '@/components/swipeui/card/food-card-palette';
import type { FoodCardPalette } from '@/components/swipeui/card/food-card-palette';

export { FOOD_CARD_PALETTE } from '@/components/swipeui/card/food-card-palette';
export type { FoodCardPalette } from '@/components/swipeui/card/food-card-palette';

/** `plain` has no surface, as in a row of categories; the others add one. */
export type FoodCardVariant = 'plain' | 'outline' | 'filled' | 'elevated';
export type FoodCardSize = 'small' | 'medium';

export const foodCardVariants = cva('items-center rounded-card ios:border-continuous', {
  variants: {
    variant: {
      plain: 'p-1',
      outline: 'border border-border bg-card p-3',
      filled: 'bg-muted p-3',
      elevated: 'border border-border/50 bg-card p-3 shadow-raised',
    },
    size: {
      small: 'gap-1.5',
      medium: 'gap-2',
    },
  },
  defaultVariants: { variant: 'plain', size: 'medium' },
});

/** Plate boxes are wider than tall, like a plate seen at an angle; cutouts fit inside. */
const IMAGE: Record<FoodCardSize, string> = { small: 'h-14 w-20', medium: 'h-20 w-28' };
const LABEL: Record<FoodCardSize, string> = {
  small: 'text-footnote font-medium',
  medium: 'text-subheadline font-medium',
};

export type FoodCardProps = {
  /**
   * The dish: a bundled image, `{ uri }`, or any node. Cutouts with a clear background (a plate
   * or bowl seen from above) look best.
   */
  image: ImageSourcePropType | ReactNode;
  /** The category or dish name, centred under the image. */
  label: string;
  /** A second line, such as "120 places" or a price. */
  subtitle?: string;
  /** `plain` (no surface), `outline`, `filled` or `elevated`. @default 'plain' */
  variant?: FoodCardVariant;
  /** Optional material inside the outline, filled or elevated surface. @default undefined */
  surfaceBackground?: ReactElement;
  /** `small` for dense rows, `medium` for the usual category row. @default 'medium' */
  size?: FoodCardSize;
  /** The soft ellipse under the plate. @default true */
  shadow?: boolean;
  /** The shadow's colour and depth. @default FOOD_CARD_PALETTE */
  palette?: Partial<FoodCardPalette>;
  /** Whether the card is selected, as in a category picker. Pair with `onSelectedChange`. */
  selected?: boolean;
  /** Whether it starts selected when uncontrolled. @default false */
  defaultSelected?: boolean;
  /** Called with the new selected state when the card is pressed. */
  onSelectedChange?: (selected: boolean) => void;
  /**
   * Pressing toggles the selected state. @default true when any selection prop is set
   */
  selectable?: boolean;
  /**
   * Outline the selected card with a token-tinted ring (around the plate when plain, around the
   * surface otherwise). Without it the selected label turns the primary colour. @default false
   */
  selectionRing?: boolean;
  /** Runs on press, after any selection change. */
  onPress?: () => void;
  /** Prevents pressing and dims the card. @default false */
  disabled?: boolean;
  /** A light haptic tap when pressed. @default true */
  haptics?: boolean;
  /** Motion for the press and the selection ring. @default the app's feel */
  motion?: MotionOverride;
  /** What a screen reader announces. @default the label and subtitle, joined */
  accessibilityLabel?: string;
  /** Says what pressing does, such as "Shows burger places". */
  accessibilityHint?: string;
  /** Classes merged over the card. */
  className?: string;
  /** Native style escape hatch for the card. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier; parts add `-plate`, `-image`, `-label`, `-shadow` and `-ring`. */
  testID?: string;
};

/**
 * Bundled images are numbers on native and plain objects elsewhere; elements, text and arrays of
 * nodes are content.
 */
function isImageSource(value: unknown): value is ImageSourcePropType {
  if (typeof value === 'number') return true;
  if (!value || typeof value !== 'object' || isValidElement(value)) return false;
  if (Array.isArray(value))
    return (
      value.length > 0 &&
      value.every((entry) => entry && typeof entry === 'object' && 'uri' in entry)
    );
  return true;
}

/** expo-image takes a mutable list where React Native's source type allows a read-only one. */
const toImageSource = (source: ImageSourcePropType): ImageProps['source'] =>
  typeof source === 'object' && 'length' in source ? Array.from(source) : source;

function PlateShadow({ palette, testID }: { palette: FoodCardPalette; testID?: string }) {
  const id = `fc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View pointerEvents="none" className="absolute inset-x-0 -bottom-2 h-1/4 items-center">
      <Svg
        width="86%"
        height="100%"
        viewBox="0 0 100 20"
        preserveAspectRatio="none"
        accessible={false}
        testID={testID}
      >
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={palette.shadow} stopOpacity={palette.shadowOpacity} />
            <Stop offset="0.6" stopColor={palette.shadow} stopOpacity={palette.shadowOpacity / 3} />
            <Stop offset="1" stopColor={palette.shadow} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={50} cy={10} rx={50} ry={10} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/**
 * A food category: a round cutout with a soft plate shadow and a centred label, used in a row of
 * categories. Plain by default (no outline); outline, filled and elevated add a surface. It can
 * act as a selectable chip: the selected label turns the primary colour, with an optional
 * token-tinted ring (`selectionRing`).
 *
 * @example
 * <FoodCard image={burger} label="Burgers" selected={category === 'burgers'} onSelectedChange={() => setCategory('burgers')} />
 */
export function FoodCard({
  image,
  label,
  subtitle,
  variant = 'plain',
  surfaceBackground,
  size = 'medium',
  shadow = true,
  palette: paletteOverride,
  selected,
  defaultSelected,
  onSelectedChange,
  selectable,
  selectionRing = false,
  onPress,
  disabled = false,
  haptics = true,
  motion,
  accessibilityLabel,
  accessibilityHint,
  className,
  style,
  testID,
}: FoodCardProps) {
  const palette = { ...FOOD_CARD_PALETTE, ...paletteOverride };
  const canSelect =
    selectable ??
    (selected !== undefined || defaultSelected !== undefined || onSelectedChange !== undefined);
  const [isSelected, setSelected] = useControllableState({
    value: selected,
    defaultValue: defaultSelected ?? false,
    onChange: onSelectedChange,
  });
  const shown = canSelect && isSelected;
  const ringed = canSelect && selectionRing;
  const ring = useMotionValue(shown && ringed ? 1 : 0, 'select', motion);
  const ringStyle = useAnimatedStyle(() => ({ opacity: ring.get() }));
  const labelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: ring.get() * 5 }] }));
  const spoken = accessibilityLabel ?? [label, subtitle].filter(Boolean).join(', ');
  const plain = variant === 'plain';
  const glass = useThemeSurface('card', 'rounded-card', !plain && !disabled);
  const fill = surfaceBackground ?? glass;
  const customFill = !plain && !disabled && fill != null;

  const content = (
    <>
      {customFill ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          className="absolute inset-0 overflow-hidden rounded-card"
        >
          {fill}
        </View>
      ) : null}
      <View
        className={cn('max-w-full items-center justify-center', IMAGE[size])}
        testID={testID ? `${testID}-plate` : undefined}
      >
        {shadow ? (
          <PlateShadow palette={palette} testID={testID ? `${testID}-shadow` : undefined} />
        ) : null}
        {isImageSource(image) ? (
          <Image
            source={toImageSource(image)}
            contentFit="contain"
            accessible={false}
            style={{ width: '100%', height: '100%' }}
            testID={testID ? `${testID}-image` : undefined}
          />
        ) : (
          <View className="size-full" testID={testID ? `${testID}-image` : undefined}>
            {image}
          </View>
        )}
        {plain && ringed ? (
          <Animated.View
            pointerEvents="none"
            className="absolute -inset-2 rounded-full border-2 border-primary"
            style={ringStyle}
            testID={testID ? `${testID}-ring` : undefined}
          />
        ) : null}
      </View>
      <Animated.View
        className="items-center"
        style={plain && canSelect ? labelStyle : undefined}
        testID={testID ? `${testID}-label` : undefined}
      >
        <Text
          className={cn(
            'text-center',
            LABEL[size],
            shown && !selectionRing && 'font-semibold text-primary',
          )}
          numberOfLines={1}
        >
          {label}
        </Text>
        {subtitle ? (
          <Text className="text-center text-footnote text-muted-foreground" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </Animated.View>
      {!plain && ringed ? (
        <Animated.View
          pointerEvents="none"
          className="absolute inset-0 rounded-card border-2 border-primary ios:border-continuous"
          style={ringStyle}
          testID={testID ? `${testID}-ring` : undefined}
        />
      ) : null}
    </>
  );

  const classes = cn(
    foodCardVariants({ variant, size }),
    customFill && 'bg-transparent',
    plain && canSelect && 'pb-2.5',
    className,
  );
  if (!onPress && !canSelect)
    return (
      <View
        accessible
        accessibilityLabel={spoken}
        className={classes}
        style={style}
        testID={testID}
      >
        {content}
      </View>
    );
  return (
    <Pressable
      onPress={() => {
        if (canSelect) setSelected(!isSelected);
        onPress?.();
      }}
      disabled={disabled}
      haptics={haptics}
      motion={motion}
      accessibilityLabel={spoken}
      accessibilityHint={accessibilityHint}
      accessibilityState={canSelect ? { selected: isSelected } : undefined}
      className={classes}
      style={style}
      testID={testID}
    >
      {content}
    </Pressable>
  );
}
