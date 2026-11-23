// swipeui:accordion@2.1.0
import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { cn } from '@/components/swipeui/lib/cn';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';
import { useAccordionDisclosure } from '@/components/swipeui/ui/use-accordion-disclosure';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
export type AccordionItem = {
  /** Stable unique identity. */ id: string;
  /** Visible heading and trigger label. */ title: string;
  /** Supporting header text. */ description?: string;
  /** Caller-owned leading icon or artwork. */ leading?: ReactNode;
  /** Disclosure contents, inaccessible while closing and unmounted once collapsed. */ content: ReactNode;
  /** Prevent changes to this section. */ disabled?: boolean;
};
export type AccordionProps = {
  /** Group treatment. @default 'raised' */ surface?: 'raised' | 'filled' | 'plain';
  /** Drawn disclosure indicator. @default 'chevron' */ indicator?: 'chevron' | 'plus' | 'none';
  /** Animate disclosure size changes. @default true */ animateContent?: boolean;
  /** Animate the disclosure indicator. @default true */ animateIndicator?: boolean;
  /** Sections in reading order. */ items: readonly AccordionItem[];
  /** Controlled expanded identifiers. */ value?: readonly string[];
  /** Initial expanded identifiers. @default [] */ defaultValue?: readonly string[];
  /** Reports disclosure intent. */ onValueChange?: (value: readonly string[]) => void;
  /** Allow more than one expanded section. @default false */ multiple?: boolean;
  /** Prevent all changes. */ disabled?: boolean;
  /** Press feedback. @default true */ haptics?: boolean;
  /** Shared press/layout character. */ motion?: MotionOverride;
  /** Root classes. */ className?: string;
  /** Root layout escape hatch. */ style?: StyleProp<ViewStyle>;
  /** Root identifier. */ testID?: string;
};
function DisclosureIndicator({
  open,
  kind,
  animate,
  motion,
}: {
  open: boolean;
  kind: 'chevron' | 'plus';
  animate: boolean;
  motion?: MotionOverride;
}) {
  const progress = useMotionValue(open ? 1 : 0, 'select', animate ? motion : 'none');
  const rotation = useAnimatedStyle(() => ({
    transform: [{ rotate: `${kind === 'chevron' ? progress.get() * 180 : 0}deg` }],
  }));
  const stroke = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 - progress.get() }] }));
  return (
    <Animated.View
      style={rotation}
      className="size-5 shrink-0 items-center justify-center"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {kind === 'chevron' ? (
        <View className="size-1.5 rotate-45 border-b-2 border-r-2 border-muted-foreground" />
      ) : (
        <>
          <View className="h-0.5 w-3 rounded-full bg-muted-foreground" />
          <Animated.View
            className="absolute h-3 w-0.5 rounded-full bg-muted-foreground"
            style={stroke}
          />
        </>
      )}
    </Animated.View>
  );
}

function AccordionRow({
  item,
  open,
  separator,
  indicator,
  animateContent,
  animateIndicator,
  disabled,
  haptics,
  motion,
  onToggle,
  testID,
}: {
  item: AccordionItem;
  open: boolean;
  separator: boolean;
  indicator: NonNullable<AccordionProps['indicator']>;
  animateContent: boolean;
  animateIndicator: boolean;
  disabled?: boolean;
  haptics?: boolean;
  motion?: MotionOverride;
  onToggle: () => void;
  testID?: string;
}) {
  const disclosure = useAccordionDisclosure(open, animateContent, motion);
  return (
    <View>
      {separator ? <View className="mx-4 h-px bg-foreground/5" /> : null}
      <Pressable
        disabled={disabled || item.disabled}
        haptics={haptics}
        motion={motion}
        accessibilityRole="button"
        accessibilityLabel={item.title}
        accessibilityState={{ expanded: open, disabled: Boolean(disabled || item.disabled) }}
        accessibilityHint={item.description}
        onPress={onToggle}
        testID={testID}
        className="min-h-11 flex-row items-center gap-3 px-4 py-4 disabled:opacity-50"
      >
        {item.leading}
        <View className="min-w-0 flex-1 gap-1">
          <Text className="font-semibold">{item.title}</Text>
          {item.description ? (
            <Text className="text-footnote text-muted-foreground">{item.description}</Text>
          ) : null}
        </View>
        {indicator !== 'none' ? (
          <DisclosureIndicator
            open={open}
            kind={indicator}
            animate={animateIndicator}
            motion={motion}
          />
        ) : null}
      </Pressable>
      {disclosure.mounted ? (
        <Animated.View
          {...(Platform.OS === 'web' ? { inert: !open } : {})}
          style={disclosure.style}
          className="overflow-hidden"
          pointerEvents={open ? 'auto' : 'none'}
          accessibilityElementsHidden={!open}
          importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
        >
          <View onLayout={disclosure.onLayout} className="absolute inset-x-0 top-0 px-4 pb-4">
            {item.content}
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}
/** In-flow disclosure with explicit expanded state and no hidden focusable children. */
export function Accordion({
  surface = 'raised',
  indicator = 'chevron',
  animateContent = true,
  animateIndicator = true,
  items,
  value,
  defaultValue = [],
  onValueChange,
  multiple = false,
  disabled,
  haptics,
  motion: override,
  className,
  style,
  testID,
}: AccordionProps) {
  const [expanded, setExpanded] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const glass = useThemeSurface(
    surface === 'filled' ? 'group' : 'card',
    'rounded-card',
    surface === 'raised' || surface === 'filled',
  );
  if (
    new Set(items.map((item) => item.id)).size !== items.length ||
    new Set(expanded).size !== expanded.length ||
    (!multiple && expanded.length > 1)
  )
    throw new RangeError(
      'Accordion requires unique identifiers and at most one expanded section in single mode.',
    );
  return (
    <View
      className={cn(
        'relative rounded-card',
        surface === 'raised' && 'shadow-raised',
        surface === 'raised' && !glass && 'bg-card',
        surface === 'filled' && !glass && 'bg-foreground/5',
        className,
      )}
      style={style}
      testID={testID}
    >
      {glass}
      <View className="overflow-hidden rounded-card">
        {items.map((item, index) => {
          const open = expanded.includes(item.id);
          return (
            <AccordionRow
              key={item.id}
              item={item}
              open={open}
              separator={index > 0}
              indicator={indicator}
              animateContent={animateContent}
              animateIndicator={animateIndicator}
              disabled={disabled}
              haptics={haptics}
              motion={override}
              onToggle={() =>
                setExpanded(
                  open
                    ? expanded.filter((id) => id !== item.id)
                    : multiple
                      ? [...expanded, item.id]
                      : [item.id],
                )
              }
              testID={testID ? `${testID}-${item.id}` : undefined}
            />
          );
        })}
      </View>
    </View>
  );
}
