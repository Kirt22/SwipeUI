// swipeui:listing-card@1.0.3
import { useRef, useState } from 'react';
import type { ComponentRef, ReactNode } from 'react';
import { Pressable as NativePressable, ScrollView, View } from 'react-native';
import type {
  AccessibilityActionEvent,
  ImageSourcePropType,
  LayoutChangeEvent,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import type { ImageProps } from 'expo-image';
import Animated from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { LISTING_CARD_PALETTE } from '@/components/swipeui/card/listing-card-palette';
import type { ListingCardPalette } from '@/components/swipeui/card/listing-card-palette';
import { useCardPress, useDotStyle, useHeartFill, useListingPager } from '@/components/swipeui/card/use-listing-card';

export { LISTING_CARD_PALETTE } from '@/components/swipeui/card/listing-card-palette';
export type { ListingCardPalette } from '@/components/swipeui/card/listing-card-palette';
export {
  pageAt,
  useCardPress,
  useDotStyle,
  useHeartFill,
  useListingPager,
} from '@/components/swipeui/card/use-listing-card';

export type ListingCardProps = {
  /** One photo, or several that page sideways with dots. Each fills the frame. */
  images: readonly ImageSourcePropType[];
  /** The listing's name, such as "Home in Mexico City". One line. */
  title: string;
  /** The price and stay, exactly as it should read, such as "£380 for 2 nights". */
  priceLine?: string;
  /** The average rating out of 5, shown as "★ 4.95" after the price line. */
  rating?: number;
  /** How the rating is read by screen readers. @default (value) => `rated ${value}` */
  ratingLabel?: (value: string) => string;
  /** A badge at the photo's top start: a string makes a soft pill, or pass any node. */
  badge?: ReactNode;
  /** Whether the listing is saved. Pair with `onSavedChange` to control the heart. */
  saved?: boolean;
  /** Whether it starts saved when uncontrolled. @default false */
  defaultSaved?: boolean;
  /** Called with the new saved state when the heart is pressed. */
  onSavedChange?: (saved: boolean) => void;
  /** Shows the heart button at the photo's top end. @default true */
  saveable?: boolean;
  /** The heart's label when not saved and when saved. @default ['Save', 'Saved'] */
  saveLabels?: readonly [string, string];
  /** The photo on show, zero based. Pair with `onPageChange` to control paging. */
  page?: number;
  /** The first photo on show when uncontrolled. @default 0 */
  defaultPage?: number;
  /** Called with the photo someone paged to, by swipe or screen-reader action. */
  onPageChange?: (page: number) => void;
  /** Page dots over the photo's bottom edge. @default true when there are several photos */
  dots?: boolean;
  /** How the current photo is read. @default (page, count) => `Photo ${page} of ${count}` */
  photoLabel?: (page: number, count: number) => string;
  /** Names of the screen-reader paging actions. @default ['Next photo', 'Previous photo'] */
  pageActionLabels?: readonly [string, string];
  /** The photo frame's width divided by its height. @default 1 */
  imageAspectRatio?: number;
  /** Colours for the heart and the dots, which sit on the photo. @default LISTING_CARD_PALETTE */
  palette?: Partial<ListingCardPalette>;
  /** Opens the listing. The heart keeps its own press. */
  onPress?: () => void;
  /** Stops the card, the heart and paging, and dims the card. @default false */
  disabled?: boolean;
  /** A light haptic tap when the card or the heart is pressed. @default true */
  haptics?: boolean;
  /**
   * Motion for the press, the heart fill (toggle role) and the dots (select role).
   * @default the app's feel (smooth without a provider)
   */
  motion?: MotionOverride;
  /** What a screen reader announces. @default the title, price line and rating, joined */
  accessibilityLabel?: string;
  /** Says what pressing does, such as "Opens the listing". */
  accessibilityHint?: string;
  /** Classes merged over the root. */
  className?: string;
  /** Native style escape hatch for the root. */
  style?: StyleProp<ViewStyle>;
  /**
   * Root identifier; parts add `-card`, `-photos`, `-photo-<n>`, `-dots`, `-controls`, `-save`
   * and `-badge`.
   */
  testID?: string;
};

const HEART =
  'M12 20.4s-7.6-4.5-7.6-10.3A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 7.6 2.7c0 5.8-7.6 10.3-7.6 10.3Z';

/** A rating as people read it: two decimals at most, and one for whole numbers ("5.0"). */
export function formatRating(value: number): string {
  if (Number.isInteger(value)) return value.toFixed(1);
  return String(Math.round(value * 100) / 100);
}

/** expo-image takes a mutable list where React Native's source type allows a read-only one. */
const toImageSource = (source: ImageSourcePropType): ImageProps['source'] =>
  typeof source === 'object' && 'length' in source ? Array.from(source) : source;

function Heart({
  saved,
  palette,
  motion,
}: {
  saved: boolean;
  palette: ListingCardPalette;
  motion?: MotionOverride;
}) {
  const fill = useHeartFill(saved, motion);
  return (
    <View className="size-6">
      <Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}>
        <Path d={HEART} fill={palette.heartIdle} stroke={palette.heartStroke} strokeWidth={2} />
      </Svg>
      <Animated.View pointerEvents="none" className="absolute inset-0" style={fill}>
        <Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}>
          <Path d={HEART} fill={palette.heartSaved} stroke={palette.heartSaved} strokeWidth={2} />
        </Svg>
      </Animated.View>
    </View>
  );
}

function Dot({
  selected,
  palette,
  motion,
}: {
  selected: boolean;
  palette: ListingCardPalette;
  motion?: MotionOverride;
}) {
  const style = useDotStyle(selected, palette.dotIdleOpacity, motion);
  return (
    <Animated.View
      className="size-1.5 rounded-full"
      style={[{ backgroundColor: palette.dot }, style]}
    />
  );
}

/**
 * A minimal listing: a rounded photo (or a row of photos that page sideways with dots), a heart
 * to save it at the photo's top end, an optional badge at the top start, then the title, the
 * price line and a star rating. The whole card is one press target; the heart is its own button.
 *
 * @example
 * <ListingCard images={photos} title="Home in Mexico City" priceLine="£380 for 2 nights" rating={4.95} onPress={open} />
 */
export function ListingCard({
  images,
  title,
  priceLine,
  rating,
  ratingLabel = (value) => `rated ${value}`,
  badge,
  saved,
  defaultSaved = false,
  onSavedChange,
  saveable = true,
  saveLabels = ['Save', 'Saved'],
  page,
  defaultPage = 0,
  onPageChange,
  dots,
  photoLabel = (current, count) => `Photo ${current} of ${count}`,
  pageActionLabels = ['Next photo', 'Previous photo'],
  imageAspectRatio = 1,
  palette: paletteOverride,
  onPress,
  disabled = false,
  haptics = true,
  motion,
  accessibilityLabel,
  accessibilityHint,
  className,
  style,
  testID,
}: ListingCardProps) {
  if (images.length === 0) throw new RangeError('ListingCard needs at least one image.');
  if (!Number.isFinite(imageAspectRatio) || imageAspectRatio <= 0)
    throw new RangeError('ListingCard imageAspectRatio must be a positive number.');
  const count = images.length;
  const palette = { ...LISTING_CARD_PALETTE, ...paletteOverride };
  const [isSaved, setSaved] = useControllableState({
    value: saved,
    defaultValue: defaultSaved,
    onChange: onSavedChange,
  });
  const [requested, setPage] = useControllableState({
    value: page,
    defaultValue: defaultPage,
    onChange: onPageChange,
  });
  const current = Math.min(count - 1, Math.max(0, Math.round(requested)));
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const onMomentumScrollEnd = useListingPager({
    scroller,
    page: current,
    width: frame.width,
    count,
    onPage: setPage,
    motion,
  });
  const press = useCardPress({ onPress, disabled, haptics, motion });
  const shown = images[current] ?? images[0];
  const showDots = (dots ?? count > 1) && count > 1;
  const rated = rating === undefined ? undefined : formatRating(rating);
  const label =
    accessibilityLabel ??
    [title, priceLine, rated === undefined ? undefined : ratingLabel(rated)]
      .filter(Boolean)
      .join(', ');
  const actions = [
    ...(onPress ? [{ name: 'activate' as const }] : []),
    ...(count > 1
      ? [
          { name: 'next', label: pageActionLabels[0] },
          { name: 'previous', label: pageActionLabels[1] },
        ]
      : []),
  ];
  const onAction = (event: AccessibilityActionEvent) => {
    if (disabled) return;
    const name = event.nativeEvent.actionName;
    if (name === 'activate') onPress?.();
    if (name === 'next' && current < count - 1) setPage(current + 1);
    if (name === 'previous' && current > 0) setPage(current - 1);
  };
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== frame.width || height !== frame.height) setFrame({ width, height });
  };

  // Each page is its own tap target inside the pager, so a swipe pages and a tap opens.
  const photo = (source: ImageSourcePropType, index: number) => (
    <NativePressable
      key={index}
      {...press.handlers}
      accessible={false}
      style={{ width: frame.width || '100%', height: '100%' }}
      testID={testID ? `${testID}-photo-press-${index}` : undefined}
    >
      <Image
        source={toImageSource(source)}
        contentFit="cover"
        accessible={false}
        style={{ width: '100%', height: '100%' }}
        testID={testID ? `${testID}-photo-${index}` : undefined}
      />
    </NativePressable>
  );

  const body = (
    <>
      <View
        className="w-full overflow-hidden rounded-card bg-muted ios:border-continuous"
        style={{ aspectRatio: imageAspectRatio }}
        onLayout={onLayout}
      >
        {count > 1 && frame.width > 0 ? (
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            scrollEnabled={!disabled}
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: current * frame.width, y: 0 }}
            onMomentumScrollEnd={onMomentumScrollEnd}
            testID={testID ? `${testID}-photos` : undefined}
          >
            {images.map(photo)}
          </ScrollView>
        ) : shown ? (
          photo(shown, current)
        ) : null}
        {showDots ? (
          <View
            pointerEvents="none"
            className="absolute inset-x-0 bottom-3 flex-row justify-center gap-1.5"
            testID={testID ? `${testID}-dots` : undefined}
          >
            {images.map((_, index) => (
              <Dot key={index} selected={index === current} palette={palette} motion={motion} />
            ))}
          </View>
        ) : null}
      </View>
      <NativePressable
        {...press.handlers}
        accessible={false}
        className="gap-0.5 pt-2"
        testID={testID ? `${testID}-details` : undefined}
      >
        <Text className="text-subheadline font-semibold" numberOfLines={1}>
          {title}
        </Text>
        {priceLine || rated !== undefined ? (
          <View className="flex-row flex-wrap items-center gap-x-1.5">
            {priceLine ? (
              <Text className="text-subheadline text-muted-foreground">{priceLine}</Text>
            ) : null}
            {priceLine && rated !== undefined ? (
              <Text className="text-subheadline text-muted-foreground">·</Text>
            ) : null}
            {rated !== undefined ? (
              <Text className="text-subheadline text-foreground">★ {rated}</Text>
            ) : null}
          </View>
        ) : null}
      </NativePressable>
    </>
  );

  const shared = {
    accessible: true,
    accessibilityRole: onPress ? ('button' as const) : undefined,
    accessibilityState: onPress ? { disabled } : undefined,
    accessibilityLabel: label,
    accessibilityHint,
    accessibilityValue: count > 1 ? { text: photoLabel(current + 1, count) } : undefined,
    accessibilityActions: actions.length > 0 ? actions : undefined,
    onAccessibilityAction: onAction,
    testID: testID ? `${testID}-card` : undefined,
  };

  return (
    <View
      className={cn('w-full', disabled && 'opacity-50', className)}
      style={style}
      testID={testID}
    >
      <Animated.View {...shared} style={press.style}>
        {body}
      </Animated.View>
      {/*
       * The photo's controls sit over the card, outside its tap targets. One 44pt row centres the
       * badge on the heart, and both sit 12pt from their edges.
       */}
      <View
        pointerEvents="box-none"
        className="absolute inset-x-0 top-0 min-h-11 flex-row items-center justify-between px-0.5 pt-0.5"
        testID={testID ? `${testID}-controls` : undefined}
      >
        <View
          pointerEvents="none"
          className="min-w-0 shrink px-2.5"
          testID={testID ? `${testID}-badge` : undefined}
        >
          {typeof badge === 'string' ? (
            <View className="rounded-full bg-card px-3 py-1 shadow-raised">
              <Text numberOfLines={1} ellipsizeMode="tail" className="text-footnote font-semibold text-card-foreground">{badge}</Text>
            </View>
          ) : (
            badge
          )}
        </View>
        {saveable ? (
          <Pressable
            onPress={() => setSaved(!isSaved)}
            disabled={disabled}
            haptics={haptics}
            motion={motion}
            accessibilityLabel={isSaved ? saveLabels[1] : saveLabels[0]}
            accessibilityState={{ selected: isSaved }}
            className="shrink-0 items-center justify-center rounded-full"
            testID={testID ? `${testID}-save` : undefined}
          >
            <Heart saved={isSaved} palette={palette} motion={motion} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
