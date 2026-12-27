// swipeui:carousel@3.3.1
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentRef, ReactNode } from 'react';
import { FlatList, I18nManager, Platform, ScrollView, View } from 'react-native';
import type { ScrollViewProps, StyleProp, ViewProps, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { PageDots } from '@/components/swipeui/ui/page-dots';
import { Text } from '@/components/swipeui/ui/text';
import { cn } from '@/components/swipeui/lib/cn';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useCarouselAutoplay } from '@/components/swipeui/ui/use-carousel-autoplay';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
export type CarouselPage = {
  /** Stable unique identity. */ id: string;
  /** Main page content. */ content: ReactNode;
  /** Caller-owned artwork for thumbnail navigation. */ thumbnail?: ReactNode;
};
export type CarouselProps = {
  /** Constrain the page viewport to width / height; omit for intrinsic content. */ pageAspectRatio?: number;
  /** Clip the page viewport to the card radius. @default true */ rounded?: boolean;
  /** Position navigation over the page or below it. @default 'inside' */ navigationPlacement?:
    'inside' | 'below';
  /** Opt-in automatic page changes. @default false */ autoPlay?: boolean;
  /** Time each page is held, in milliseconds, at least 1000. @default 4000 */ autoPlayInterval?: number;
  /** Wrap from the last page to the first. @default false */ loop?: boolean;
  /** Controlled user pause state. Focus/hover/preferences may suspend independently. */ paused?: boolean;
  /** Initial user pause state. @default false */ defaultPaused?: boolean;
  /** Reports explicit playback changes. */ onPausedChange?: (paused: boolean) => void;
  /** Show a named playback toggle when autoPlay is enabled. @default true */ showPlaybackControl?: boolean;
  /** Show the caller-supplied thumbnail strip. @default false */ showThumbnails?: boolean;
  /** Thumbnail frame in points, at least 44. @default 56 */ thumbnailSize?: number;
  /** Show page markers or a translated count. @default true */ showIndicators?: boolean;
  /** Show previous/next controls. @default true */ showNavigation?: boolean;
  /** Maximum dots before switching to a count, 1–50. @default 7 */ maxIndicators?: number;
  /** Navigation feedback. @default true */ haptics?: boolean;
  /** Text overrides; empty overrides legacy emptyLabel. */ messages?: {
    empty?: string;
    previous?: string;
    next?: string;
    pause?: string;
    resume?: string;
    page?: (page: number, count: number) => string;
  };
  /** Pages in reading order. */ pages: readonly CarouselPage[];
  /** Empty collection label. @default 'No pages' */ emptyLabel?: string;
  /** Controlled page index. */ index?: number;
  /** Initial page index. @default 0 */ defaultIndex?: number;
  /** Reports the nearest page during a user swipe, independently of committed navigation. */ onVisibleIndexChange?: (
    index: number,
  ) => void;
  /** Reports navigation intent, including automatic progression. */ onIndexChange?: (
    index: number,
  ) => void;
  /** Indicator/press character; reduced motion disables automatic rotation. */ motion?: MotionOverride;
  /** Root classes. */ className?: string;
  /** Root layout escape hatch. */ style?: StyleProp<ViewStyle>;
  /** Root identifier. */ testID?: string;
};
const renderPagesScrollView = (props: ScrollViewProps) => <ScrollView {...props} />;
/** Native paging with independent navigation, thumbnail and accessible automatic-playback capabilities. */
export function Carousel({
  pages,
  pageAspectRatio,
  rounded = true,
  emptyLabel = 'No pages',
  showIndicators = true,
  showNavigation = true,
  maxIndicators = 7,
  haptics = true,
  messages,
  index,
  defaultIndex = 0,
  onIndexChange,
  onVisibleIndexChange,
  motion: override,
  navigationPlacement = 'inside',
  autoPlay = false,
  autoPlayInterval = 4000,
  loop = false,
  paused: controlledPaused,
  defaultPaused = false,
  onPausedChange,
  showPlaybackControl = true,
  showThumbnails = false,
  thumbnailSize = 56,
  className,
  style,
  testID,
}: CarouselProps) {
  // One glass layer, reused by the arrows and the playback button over the slides.
  const controlGlass = useThemeSurface('action', 'rounded-full');
  const [page, setPage] = useControllableState({
    value: index,
    defaultValue: defaultIndex,
    onChange: onIndexChange,
  });
  const [paused, setPaused] = useControllableState({
    value: controlledPaused,
    defaultValue: defaultPaused,
    onChange: onPausedChange,
  });
  const [focusStopped, setFocusStopped] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [width, setWidth] = useState(0);
  const [revision, setRevision] = useState(0);
  const ref = useRef<FlatList<CarouselPage>>(null);
  const thumbnails = useRef<ComponentRef<typeof ScrollView>>(null);
  const previousButton = useRef<ComponentRef<typeof View>>(null);
  const nextButton = useRef<ComponentRef<typeof View>>(null);
  const motion = useMotion('select', override);
  const swipePreview = useRef<number | null>(null);
  const previousWidth = useRef(0);
  const previousPage = useRef(page);
  const advance = useCallback(() => {
    if (page < pages.length - 1) setPage(page + 1);
    else if (loop) setPage(0);
  }, [page, pages.length, loop, setPage]);
  const root = useCarouselAutoplay({
    enabled:
      autoPlay &&
      !paused &&
      !focusStopped &&
      !hovered &&
      !motion.reduced &&
      width > 0 &&
      pages.length > 1 &&
      (loop || page < pages.length - 1),
    interval: autoPlayInterval,
    onAdvance: advance,
  });
  if (
    (pageAspectRatio !== undefined &&
      (!Number.isFinite(pageAspectRatio) || pageAspectRatio <= 0)) ||
    !Number.isInteger(maxIndicators) ||
    maxIndicators < 1 ||
    maxIndicators > 50 ||
    !Number.isFinite(autoPlayInterval) ||
    autoPlayInterval < 1000 ||
    !Number.isFinite(thumbnailSize) ||
    thumbnailSize < 44 ||
    !Number.isInteger(page) ||
    page < 0 ||
    (pages.length > 0 && page >= pages.length) ||
    new Set(pages.map((p) => p.id)).size !== pages.length
  )
    throw new RangeError(
      'Carousel requires unique identities, a valid index, interval ≥1000ms and thumbnails ≥44pt.',
    );
  useEffect(() => {
    const resized = previousWidth.current !== width;
    const wrapped = loop && Math.abs(previousPage.current - page) > 1;
    previousWidth.current = width;
    previousPage.current = page;
    if (width > 0)
      ref.current?.scrollToOffset({
        offset: page * width,
        animated: !motion.reduced && !resized && !wrapped,
      });
  }, [width, page, motion.reduced, revision, loop]);
  useEffect(() => {
    if (showThumbnails)
      thumbnails.current?.scrollTo({
        x: Math.max(0, page * (thumbnailSize + 8) - (width - thumbnailSize) / 2),
        animated: !motion.reduced,
      });
  }, [page, showThumbnails, thumbnailSize, width, motion.reduced]);
  function nearestPage(offset: number) {
    return Math.max(0, Math.min(pages.length - 1, Math.round(offset / width)));
  }
  function choose(next: number) {
    if (autoPlay) setFocusStopped(true);
    setPage(next);
  }
  function arrow(side: 'previous' | 'next') {
    const backwards = side === 'previous';
    return (
      <Pressable
        ref={backwards ? previousButton : nextButton}
        accessibilityLabel={
          backwards ? (messages?.previous ?? 'Previous page') : (messages?.next ?? 'Next page')
        }
        disabled={
          pages.length < 2 || (!loop && (backwards ? page === 0 : page === pages.length - 1))
        }
        haptics={haptics}
        motion={override}
        testID={testID ? `${testID}-${side}` : undefined}
        onPress={() => {
          const target = (page + (backwards ? -1 : 1) + pages.length) % pages.length;
          choose(target);
          if (!loop && target === 0) nextButton.current?.focus?.();
          if (!loop && target === pages.length - 1) previousButton.current?.focus?.();
        }}
        className={cn(
          'relative size-11 items-center justify-center rounded-full disabled:opacity-40',
          !controlGlass && 'bg-card/90 active:bg-card',
        )}
      >
        {controlGlass}
        <View
          className="size-2 border-b-2 border-r-2 border-foreground"
          style={{ transform: [{ rotate: backwards !== I18nManager.isRTL ? '135deg' : '-45deg' }] }}
          accessibilityElementsHidden
          importantForAccessibility="no"
        />
      </Pressable>
    );
  }
  const pointer =
    Platform.OS === 'web'
      ? ({
          onPointerEnter: () => setHovered(true),
          onPointerLeave: () => setHovered(false),
        } as Partial<ViewProps>)
      : {};
  return (
    <Animated.View
      ref={root}
      {...pointer}
      onFocus={() => {
        if (autoPlay) setFocusStopped(true);
      }}
      className={className}
      style={style}
      testID={testID}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {pages.length === 0 ? (
        <Text className="p-4 text-subheadline text-muted-foreground">
          {messages?.empty ?? emptyLabel}
        </Text>
      ) : null}
      <View
        className={cn('relative overflow-hidden', rounded && 'rounded-card')}
        style={pageAspectRatio ? { height: width / pageAspectRatio } : undefined}
      >
        {autoPlay && showPlaybackControl && pages.length > 1 ? (
          <View className="absolute end-3 top-3 z-10">
            <Pressable
              accessibilityLabel={
                paused || focusStopped
                  ? (messages?.resume ?? 'Resume slideshow')
                  : (messages?.pause ?? 'Pause slideshow')
              }
              onFocus={(event) => {
                event.stopPropagation();
                const target = event.currentTarget as unknown as {
                  matches?: (selector: string) => boolean;
                };
                if (Platform.OS === 'web' && target.matches?.(':focus-visible'))
                  setFocusStopped(true);
              }}
              haptics={haptics}
              motion={override}
              onPress={() => {
                const resume = paused || focusStopped;
                setPaused(!resume);
                if (resume) setFocusStopped(false);
              }}
              className={cn(
                'relative size-11 items-center justify-center rounded-full',
                !controlGlass && 'bg-card/90',
              )}
              testID={testID ? `${testID}-playback` : undefined}
            >
              {controlGlass}
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                {paused || focusStopped ? (
                  <View className="h-0 w-0 border-y-4 border-s-8 border-y-transparent border-s-foreground" />
                ) : (
                  <View className="flex-row gap-1">
                    <View className="h-3 w-0.5 rounded-full bg-foreground" />
                    <View className="h-3 w-0.5 rounded-full bg-foreground" />
                  </View>
                )}
              </View>
            </Pressable>
          </View>
        ) : null}
        {width > 0 ? (
          <FlatList
            ref={ref}
            horizontal
            renderScrollComponent={renderPagesScrollView}
            // iOS answers a tap on the status bar only while one scroll view on screen takes it: the
            // page's own.
            scrollsToTop={false}
            pagingEnabled
            inverted={I18nManager.isRTL}
            style={{
              direction: 'ltr',
              flexGrow: 0,
              ...(pageAspectRatio ? { height: width / pageAspectRatio } : {}),
            }}
            data={pages}
            keyExtractor={(item) => item.id}
            showsHorizontalScrollIndicator={false}
            getItemLayout={(_data, i) => ({ length: width, offset: width * i, index: i })}
            renderItem={({ item }) => (
              <View
                style={{
                  width,
                  ...(pageAspectRatio ? { height: width / pageAspectRatio } : {}),
                  direction: I18nManager.isRTL ? 'rtl' : 'ltr',
                }}
              >
                {item.content}
              </View>
            )}
            scrollEventThrottle={onVisibleIndexChange ? 16 : undefined}
            onScroll={
              onVisibleIndexChange
                ? (event) => {
                    if (swipePreview.current === null) return;
                    const nearest = nearestPage(event.nativeEvent.contentOffset.x);
                    if (nearest !== swipePreview.current) {
                      swipePreview.current = nearest;
                      onVisibleIndexChange(nearest);
                    }
                  }
                : undefined
            }
            onScrollBeginDrag={() => {
              swipePreview.current = page;
              if (autoPlay) setFocusStopped(true);
            }}
            onMomentumScrollEnd={(event) => {
              const next = nearestPage(event.nativeEvent.contentOffset.x);
              if (pages.length) {
                if (swipePreview.current !== null && swipePreview.current !== next)
                  onVisibleIndexChange?.(next);
                setPage(next);
              }
              swipePreview.current = null;
              setRevision((v) => v + 1);
            }}
            testID={testID ? `${testID}-pages` : undefined}
          />
        ) : null}
        {showNavigation && navigationPlacement === 'inside' && pages.length > 0 ? (
          <View
            pointerEvents="box-none"
            className="absolute inset-0 flex-row items-center justify-between px-4"
          >
            {arrow('previous')}
            {arrow('next')}
          </View>
        ) : null}
      </View>
      {pages.length > 0 &&
      ((showNavigation && navigationPlacement === 'below') || showIndicators) ? (
        <View className="flex-row items-center justify-center gap-1 py-2">
          {showNavigation && navigationPlacement === 'below' ? arrow('previous') : null}
          {showIndicators ? (
            <View className="min-w-0 flex-1 items-center">
              {pages.length <= maxIndicators ? (
                <PageDots
                  count={pages.length}
                  current={page}
                  onPageChange={choose}
                  motion={override}
                  messages={{ page: messages?.page }}
                />
              ) : (
                <Text className="text-footnote tabular-nums text-muted-foreground">
                  {messages?.page?.(page + 1, pages.length) ??
                    `Page ${page + 1} of ${pages.length}`}
                </Text>
              )}
            </View>
          ) : null}
          {showNavigation && navigationPlacement === 'below' ? arrow('next') : null}
        </View>
      ) : null}
      {showThumbnails && pages.length > 0 ? (
        <ScrollView
          ref={thumbnails}
          horizontal
          scrollsToTop={false}
          showsHorizontalScrollIndicator={false}
          className="mt-4"
          style={{ flexGrow: 0 }}
          contentContainerStyle={{ gap: 8, flexGrow: 1, justifyContent: 'center' }}
          testID={testID ? `${testID}-thumbnails` : undefined}
        >
          {pages.map((item, i) => (
            <Pressable
              key={item.id}
              accessibilityLabel={
                messages?.page?.(i + 1, pages.length) ?? `Page ${i + 1} of ${pages.length}`
              }
              accessibilityState={{ selected: i === page }}
              onPress={() => choose(i)}
              haptics={haptics}
              motion={override}
              className={cn(
                'overflow-hidden rounded-control border-2 ios:border-continuous',
                i === page ? 'border-primary' : 'border-transparent',
              )}
              style={{ width: thumbnailSize, height: thumbnailSize }}
            >
              <View
                className="h-full w-full overflow-hidden rounded-control ios:border-continuous"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                {item.thumbnail ?? <Text className="text-center text-footnote">{i + 1}</Text>}
              </View>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {autoPlay && (paused || focusStopped) && pages.length ? (
        <Text className="sr-only" accessibilityLiveRegion="polite">
          {messages?.page?.(page + 1, pages.length) ?? `Page ${page + 1} of ${pages.length}`}
        </Text>
      ) : null}
    </Animated.View>
  );
}
