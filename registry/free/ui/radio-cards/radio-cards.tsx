// swipeui:radio-cards@2.2.2
import type { ReactNode } from 'react';
import { I18nManager, Platform, ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import {
  SelectionGlyph,
  useSelectionHighlightStyle,
} from '@/components/swipeui/lib/selection-core';
import type {
  SelectionOption,
  SelectionHaptics,
  SelectionMessages,
  SelectionHighlightMode,
  SelectionHighlightValues,
} from '@/components/swipeui/lib/selection-core';
import { useGroupRadius } from '@/components/swipeui/ui/field';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { radioCardColumns, useRadioCards } from '@/components/swipeui/ui/use-radio-cards';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
/** A selection option with caller-owned price or other rich trailing content. */
export type RadioCardOption<T extends string = string> = SelectionOption<T> & {
  /** Supporting content such as a rolling billing price. */ meta?: ReactNode;
  /** Caller-owned decorative artwork; give it its own aspect ratio or height. */ background?: ReactNode;
};
export type RadioCardsProps<T extends string = string> = {
  /** Cards in reading order. */ options: readonly RadioCardOption<T>[];
  /** Controlled selection. */ value?: T | null;
  /** Initial selection. @default null */ defaultValue?: T | null;
  /** Reports a newly selected card. */ onValueChange?: (value: T | null) => void;
  /** Grid, full-width stack, or settle-select carousel. @default 'grid' */ layout?:
    'grid' | 'stack' | 'carousel';
  /** Minimum grid column width in points. @default 156 */ minColumnWidth?: number;
  /** Drawn selected mark. @default 'dot' */ indicator?: 'dot' | 'check' | 'none';
  /** Gliding ring or no ring. @default 'glide' */ highlight?: SelectionHighlightMode;
  /** Legacy reading axis; vertical maps to stack, horizontal to grid. */ orientation?:
    'vertical' | 'horizontal';
  /** Disable every card. @default false */ disabled?: boolean;
  /** Typed label navigation. @default true */ typeahead?: boolean;
  /** Selection and carousel detent channels. @default true */ haptics?: boolean | SelectionHaptics;
  /** Ring and mark motion. @default app feel */ motion?: MotionOverride;
  /** Built-in unavailable hint. @default English */ messages?: Partial<SelectionMessages>;
  /** Spoken group name. */ accessibilityLabel?: string;
  /** Root classes. */ className?: string;
  /** Root style. */ style?: StyleProp<ViewStyle>;
  /** Identifier; each card appends its value. */ testID?: string;
};
/** Independent radio cards; scrolling past a carousel card never selects it. */
export function RadioCards<T extends string>(props: RadioCardsProps<T>) {
  const {
    options,
    layout: layoutProp,
    orientation,
    minColumnWidth = 156,
    indicator = 'dot',
    highlight = 'glide',
    disabled = false,
    motion,
    messages,
    className,
    style,
    testID,
    accessibilityLabel,
  } = props;
  const layout = layoutProp ?? (orientation === 'vertical' ? 'stack' : 'grid');
  const control = useRadioCards(props);
  // A card is taller than one line, so a fully round control radius stops at the card radius.
  const radius = useGroupRadius();
  // One glass layer, reused by every card; each card clips it to its own corners.
  const glass = useThemeSurface('card', 'rounded-none', !props.disabled);
  const foreground = useCSSVariable('--color-foreground');
  const columns = layout === 'grid' ? radioCardColumns(control.width, minColumnWidth) : 1;
  const cardWidth =
    layout === 'carousel'
      ? control.width * 0.82
      : Math.max(0, (control.width - (columns - 1) * 12) / columns);
  const gutter = layout === 'carousel' ? control.width * 0.09 : 0;
  const content = (
    <View
      className={cn(
        'relative gap-3',
        layout !== 'stack' && 'flex-row',
        layout === 'grid' && 'flex-wrap',
      )}
      style={layout === 'carousel' ? { paddingHorizontal: gutter } : undefined}
    >
      {highlight === 'glide' ? (
        <View
          pointerEvents="none"
          className="absolute inset-0"
          style={{ direction: 'ltr', zIndex: 1 }}
        >
          <CardRing
            values={control.values}
            radius={radius}
            testID={testID ? `${testID}-ring` : undefined}
          />
        </View>
      ) : null}
      {options.map((option, i) => {
        const checked = control.selected === option.value;
        const unavailable = disabled || Boolean(option.disabled);
        const second = unavailable
          ? (option.disabledReason ?? option.description)
          : option.description;
        return (
          <View
            key={option.value}
            onLayout={control.onItemLayout(i)}
            collapsable={false}
            testID={testID ? `${testID}-${option.value}-slot` : undefined}
            style={{
              width: control.width > 0 ? cardWidth : '100%',
              direction: I18nManager.isRTL ? 'rtl' : 'ltr',
              ...(Platform.OS === 'web' && layout === 'carousel'
                ? ({ scrollSnapAlign: 'center' } as ViewStyle)
                : {}),
            }}
          >
            <Pressable
              ref={(node) => {
                if (node) control.refs.current.set(i, node);
                else control.refs.current.delete(i);
              }}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityHint={
                unavailable
                  ? (option.disabledReason ?? messages?.unavailable ?? 'Unavailable')
                  : option.description
              }
              accessibilityState={{ checked, disabled: unavailable }}
              disabled={unavailable}
              tabIndex={Platform.OS === 'web' ? control.keys.tabIndex(i) : undefined}
              onPress={() => control.pick(i)}
              haptics={false}
              motion={{ pressScale: 1 }}
              testID={testID ? `${testID}-${option.value}` : undefined}
              className={cn('min-h-28 overflow-hidden', !glass && 'bg-foreground/8')}
              style={[
                { borderRadius: radius, flexGrow: 1 },
                Platform.OS === 'web' && checked && highlight === 'glide'
                  ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              {glass}
              {option.background ? (
                <View pointerEvents="none" accessible={false}>
                  {option.background}
                </View>
              ) : null}
              <View
                className={cn('gap-2 p-4', option.background && 'bg-card/95')}
                style={{ flexGrow: 1 }}
              >
                <View className="flex-row items-center gap-2">
                  {typeof option.icon === 'function'
                    ? option.icon({ color: String(foreground), size: 20 })
                    : option.icon}
                  <View className="min-w-0 flex-1 flex-row">
                    <Text className="shrink font-semibold">{option.label}</Text>
                  </View>
                  {indicator !== 'none' ? (
                    <SelectionGlyph
                      name={indicator === 'check' ? 'check' : 'radio'}
                      active={checked}
                      motion={motion}
                    />
                  ) : null}
                </View>
                {second ? (
                  <View className="flex-row">
                    <Text className="shrink text-footnote text-muted-foreground">{second}</Text>
                  </View>
                ) : null}
                {option.meta || option.detail || option.badge ? (
                  <View className="mt-auto flex-row flex-wrap items-end justify-between gap-2">
                    {option.meta ??
                      (option.detail ? (
                        <Text className="text-footnote font-semibold">{option.detail}</Text>
                      ) : null)}
                    {option.badge ? (
                      <Text className="shrink text-caption-1 text-primary">{option.badge}</Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      className={className}
      style={style}
      {...({ onKeyDown: control.onKeyDown } as object)}
      onLayout={(event) => control.setWidth(event.nativeEvent.layout.width)}
    >
      {layout === 'carousel' ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardWidth + 12}
          decelerationRate="fast"
          keyboardShouldPersistTaps="handled"
          onMomentumScrollEnd={(event) => control.settle(event.nativeEvent.contentOffset.x)}
          testID={testID ? `${testID}-carousel` : undefined}
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </View>
  );
}
function CardRing({
  values,
  radius,
  testID,
}: {
  values: SelectionHighlightValues;
  radius: number;
  testID?: string;
}) {
  const style = useSelectionHighlightStyle(values, 'x');
  return (
    <Animated.View
      pointerEvents="none"
      className="absolute left-0 top-0 border-2 border-primary"
      style={[style, { borderRadius: radius, zIndex: 1 }]}
      testID={testID}
    />
  );
}
