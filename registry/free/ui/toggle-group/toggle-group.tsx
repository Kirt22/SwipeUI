// swipeui:toggle-group@1.0.2
import { I18nManager, Platform, ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { useCSSVariable } from 'uniwind';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';
import { useSelectionHighlightStyle } from '@/components/swipeui/lib/selection-core';
import type { SelectionOption, SelectionHaptics } from '@/components/swipeui/lib/selection-core';
import { Popover } from '@/components/swipeui/overlay/popover';
import { useControlRadius } from '@/components/swipeui/ui/field';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';
import { useToggleGroup } from '@/components/swipeui/ui/use-toggle-group';
export type ToggleGroupOption<T extends string = string> = SelectionOption<T> & {
  /** Hide the visible label; the label remains the accessible name. @default false */ iconOnly?: boolean;
};
export type ToggleGroupProps<T extends string = string> = {
  /** Choices; icon-only items still require a label. */ options: readonly ToggleGroupOption<T>[];
  /** Selection mode. @default 'single' */ type?: 'single' | 'multiple';
  /** Controlled choice or choices. */ value?: T | readonly T[];
  /** Initial choice or choices. */ defaultValue?: T | readonly T[];
  /** Reports the accepted state. */ onValueChange?: (value: T | readonly T[] | undefined) => void;
  /** Allow clearing a single choice. @default false */ allowEmpty?: boolean;
  /** Visual size; both retain 44pt targets. @default 'md' */ size?: 'sm' | 'md';
  /** Wrap rather than scroll. @default false */ wrap?: boolean;
  /** Show icon-only labels on hold. @default true */ tooltip?: boolean;
  /** Hold and paint choices. @default true */ paintSelect?: boolean;
  /** Disable every choice. @default false */ disabled?: boolean;
  /** Name of the group. */ accessibilityLabel?: string;
  /** Selection feedback. @default true */ haptics?: boolean | SelectionHaptics;
  /** App motion override. */ motion?: MotionOverride;
  /** Root classes. */ className?: string;
  /** Root style. */ style?: StyleProp<ViewStyle>;
  /** Root identifier. */ testID?: string;
};
/** State toggles: a single gliding choice or connected multiple selections. */
export function ToggleGroup<T extends string>(props: ToggleGroupProps<T>) {
  const c = useToggleGroup(props),
    radius = useControlRadius(),
    colors = useCSSVariable(['--color-foreground', '--color-primary']);
  const indicator = useSelectionHighlightStyle(c.highlight.values);
  const row = (
    <GestureDetector gesture={c.paint.gesture}>
      <View
        accessibilityRole={props.type === 'multiple' ? 'toolbar' : 'radiogroup'}
        accessibilityLabel={props.accessibilityLabel}
        {...({ onKeyDown: c.onKeyDown } as object)}
        className={cn('relative flex-row self-start', props.wrap && 'flex-wrap')}
        style={{ direction: I18nManager.isRTL ? 'rtl' : 'ltr' }}
      >
        {props.type !== 'multiple' ? (
          <View pointerEvents="none" className="absolute inset-0" style={{ direction: 'ltr' }}>
            <Animated.View
              className="absolute left-0 top-0 bg-primary/12"
              style={[{ borderRadius: radius }, indicator]}
            />
          </View>
        ) : null}
        {props.options.map((option, i) => {
          const selected = c.selected.includes(option.value),
            unavailable = Boolean(props.disabled || option.disabled);
          const leading = Boolean(
            i > 0 &&
            c.selected.includes(props.options[i - 1]?.value as T) &&
            c.frames.frames[i - 1]?.y === c.frames.frames[i]?.y,
          );
          const trailing = Boolean(
            c.selected.includes(props.options[i + 1]?.value as T) &&
            c.frames.frames[i + 1]?.y === c.frames.frames[i]?.y,
          );
          const cell = (
            <Pressable
              ref={(node) => {
                if (node) c.refs.current.set(i, node);
                else c.refs.current.delete(i);
              }}
              accessibilityRole={props.type === 'multiple' ? 'togglebutton' : 'radio'}
              accessibilityLabel={option.label}
              accessibilityHint={option.disabledReason ?? option.description}
              accessibilityState={{
                disabled: unavailable,
                ...(props.type === 'multiple' ? { selected } : { checked: selected }),
              }}
              disabled={unavailable}
              tabIndex={Platform.OS === 'web' ? c.keys.tabIndex(i) : undefined}
              haptics={false}
              onPressIn={c.reset}
              onPress={() => c.press(i)}
              onLongPress={() => {
                if (option.iconOnly && props.tooltip !== false) c.setHint(i);
              }}
              className={cn(
                'min-h-control-md min-w-control-md items-center justify-center px-3',
                props.size === 'sm' ? 'py-1' : 'py-2',
                unavailable && 'opacity-50',
              )}
              testID={props.testID ? `${props.testID}-${option.value}` : undefined}
            >
              {props.type === 'multiple' ? (
                <ConnectedFill
                  selected={selected}
                  leading={leading}
                  trailing={trailing}
                  radius={radius}
                  motion={props.motion}
                />
              ) : null}
              <View className="flex-row items-center justify-center gap-2" pointerEvents="none">
                {typeof option.icon === 'function'
                  ? option.icon({ color: String(colors[selected ? 1 : 0]), size: 18 })
                  : option.icon}
                {!option.iconOnly ? (
                  <Text
                    variant="subheadline"
                    className={selected ? 'font-semibold text-primary' : 'text-foreground'}
                  >
                    {option.label}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
          return (
            <View key={option.value} onLayout={c.frames.onItemLayout(i)}>
              {option.iconOnly && props.tooltip !== false ? (
                <Popover
                  triggerLabel={option.label}
                  hint={option.label}
                  anchor={cell}
                  open={c.hint === i}
                  onOpenChange={(open) => c.setHint(open ? i : null)}
                />
              ) : (
                cell
              )}
            </View>
          );
        })}
      </View>
    </GestureDetector>
  );
  return (
    <View className={cn('self-start', props.className)} style={props.style} testID={props.testID}>
      {props.wrap ? (
        row
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {row}
        </ScrollView>
      )}
    </View>
  );
}
function ConnectedFill({
  selected,
  leading,
  trailing,
  radius,
  motion,
}: {
  selected: boolean;
  leading: boolean;
  trailing: boolean;
  radius: number;
  motion?: MotionOverride;
}) {
  const opacity = useMotionValue(selected ? 1 : 0, 'toggle', motion),
    start = useMotionValue(leading ? 0 : radius, 'layout', motion),
    end = useMotionValue(trailing ? 0 : radius, 'layout', motion);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    borderTopStartRadius: start.get(),
    borderBottomStartRadius: start.get(),
    borderTopEndRadius: end.get(),
    borderBottomEndRadius: end.get(),
  }));
  return (
    <Animated.View pointerEvents="none" className="absolute inset-0 bg-primary/12" style={style} />
  );
}
