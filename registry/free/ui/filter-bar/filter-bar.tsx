// swipeui:filter-bar@2.2.0
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Chip } from '@/components/swipeui/ui/chip';
import { Button } from '@/components/swipeui/ui/button';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { Sheet } from '@/components/swipeui/sheet/sheet';
import type { SheetEngine } from '@/components/swipeui/sheet/sheet';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useMotion } from '@/components/swipeui/lib/motion';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
export type FilterBarOption = {
  /** Stable identity. */ id: string;
  /** Visible label. */ label: string;
  /** Prevent toggling. */ disabled?: boolean;
};
export type FilterBarProps = {
  /** Present extra filters below the chips or in a sheet. @default 'sheet' */ filterPresentation?:
    'sheet' | 'inline';
  /** Extra filters open state, for either presentation. */ open?: boolean;
  /** Initial extra-filter state. @default false */ defaultOpen?: boolean;
  /** Extra-filter open intent. */ onOpenChange?: (open: boolean) => void;
  /** Total active filters, including caller-owned advanced filters. @default selected quick-filter count */ activeCount?: number;
  /** Show an inline reset while filters are active. @default true */ showReset?: boolean;
  /** Reset caller-owned advanced filters; quick filters clear through onValueChange. */ onReset?: () => void;
  /** Text overrides; filters overrides legacy filterLabel. */ messages?: {
    filters?: string;
    reset?: string;
    active?: (count: number) => string;
  };
  /** Available quick filters. */ options: readonly FilterBarOption[];
  /** Controlled selected identifiers. */ value?: readonly string[];
  /** Initially selected identifiers. @default [] */ defaultValue?: readonly string[];
  /** Reports selection intent. */ onValueChange?: (value: readonly string[]) => void;
  /** Additional filter controls rendered inline or in the free Sheet. */ filterContent?: ReactNode;
  /** Trigger label and optional sheet heading. @default 'Filters' */ filterLabel?: string;
  /** Sheet engine. @default 'native' */ sheetEngine?: SheetEngine;
  /** Prevent opening or changing filters. */ disabled?: boolean;
  /** Feedback. */ haptics?: boolean;
  /** Shared press/overlay character. */ motion?: MotionOverride;
  /** Root classes. */ className?: string;
  /** Root layout escape hatch. */ style?: StyleProp<ViewStyle>;
  /** Root identifier. */ testID?: string;
};
/** Quick filter chips with optional inline or sheet-based additional controls. */
export function FilterBar({
  filterPresentation = 'sheet',
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  activeCount,
  showReset = true,
  onReset,
  messages,
  options,
  value,
  defaultValue = [],
  onValueChange,
  filterContent,
  filterLabel = 'Filters',
  sheetEngine = 'native',
  disabled,
  haptics,
  motion,
  className,
  style,
  testID,
}: FilterBarProps) {
  const feel = useMotion('overlay', motion);
  const inlineGlass = useThemeSurface('card', 'rounded-card');
  const [selected, setSelected] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [open, setOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });
  const count = activeCount ?? selected.length;
  const title = messages?.filters ?? filterLabel;
  if (
    !Number.isInteger(count) ||
    count < 0 ||
    new Set(options.map((o) => o.id)).size !== options.length
  )
    throw new RangeError('FilterBar requires unique option identifiers.');
  return (
    <View className={className} style={style} testID={testID}>
      <View className="flex-row items-center gap-2">
        {filterContent != null ? (
          <Button
            variant="secondary"
            shape="pill"
            block={false}
            labelMorph="none"
            className="shrink-0"
            disabled={disabled}
            motion={motion}
            haptics={haptics}
            accessibilityLabel={
              count > 0 ? `${title}, ${messages?.active?.(count) ?? `${count} active`}` : title
            }
            accessibilityState={{ expanded: open && !disabled }}
            onPress={() => setOpen(filterPresentation === 'inline' ? !open : true)}
            testID={testID ? `${testID}-advanced` : undefined}
          >
            {title}
            {count > 0 ? ` ${count}` : ''}
          </Button>
        ) : null}
        <ScrollView
          horizontal
          style={{ flex: 1, minWidth: 0 }}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, alignItems: 'center' }}
        >
          {options.map((option) => (
            <Chip
              key={option.id}
              selected={selected.includes(option.id)}
              disabled={disabled || option.disabled}
              motion={motion}
              haptics={haptics}
              onSelectedChange={(active) =>
                setSelected(
                  active ? [...selected, option.id] : selected.filter((id) => id !== option.id),
                )
              }
            >
              {option.label}
            </Chip>
          ))}
        </ScrollView>
        {showReset && count > 0 ? (
          <Pressable
            disabled={disabled}
            motion={motion}
            haptics={haptics}
            accessibilityLabel={messages?.reset ?? 'Reset filters'}
            onPress={() => {
              setSelected([]);
              onReset?.();
            }}
            className="items-center justify-center px-1"
            testID={testID ? `${testID}-reset` : undefined}
          >
            <Text className="text-footnote font-semibold text-muted-foreground">
              {messages?.reset ?? 'Reset'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {filterContent != null && filterPresentation === 'inline' && open && !disabled ? (
        <Animated.View
          entering={!feel.reduced ? FadeIn.duration(feel.fade.duration) : undefined}
          className={`relative mt-3 rounded-card p-3 ${inlineGlass ? '' : 'bg-foreground/5'}`}
          testID={testID ? `${testID}-inline` : undefined}
        >
          {inlineGlass}
          {filterContent}
        </Animated.View>
      ) : null}
      {filterContent != null && filterPresentation === 'sheet' ? (
        <Sheet
          open={open && !disabled}
          onOpenChange={setOpen}
          engine={sheetEngine}
          title={title}
          motion={motion}
        >
          {filterContent}
        </Sheet>
      ) : null}
    </View>
  );
}
