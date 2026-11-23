// swipeui:table-card@1.2.0
import { useThemeSurface } from '@/components/swipeui/lib/theme';
import type { ReactElement, ReactNode } from 'react';
import { I18nManager, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { cva } from 'class-variance-authority';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Text } from '@/components/swipeui/ui/text';

export type TableCardRow = {
  /** Label at the reading start. */
  label: string;
  /** End-aligned value. Supply accessibilityLabel for a custom node. */
  value: ReactNode;
  /** Stable key when rows can change order. @default the row index */
  id?: string;
  /** Spoken row content. @default label and a string or numeric value */
  accessibilityLabel?: string;
};
export const tableCardVariants = cva('min-w-0 max-w-full rounded-sheet bg-card px-4', {
  variants: {
    surface: {
      raised: 'border border-border/50 shadow-raised',
      outline: 'border border-border',
      filled: 'bg-muted',
    },
  },
  defaultVariants: { surface: 'outline' },
});
export type TableCardProps = {
  /** Ordered label and value pairs. */
  rows: readonly TableCardRow[];
  /** Optional heading above the rows. @default undefined */
  title?: string;
  /** Hairlines between rows, never after the last. @default true */
  separators?: boolean;
  /** Surface treatment. @default 'outline' */
  surface?: 'raised' | 'outline' | 'filled';
  /** Decorative replacement for the card fill. It receives the card’s bounds. @default undefined */
  surfaceBackground?: ReactElement;
  /** Comfortable rows start at 56pt; compact at 44pt. Both grow with text. @default 'comfortable' */
  density?: 'comfortable' | 'compact';
  /** Makes each row a button, reporting its current index. @default undefined */
  onRowPress?: (index: number) => void;
  /** Prevent all row actions. @default false */
  disabled?: boolean;
  /** Row activation feedback. @default true */
  haptics?: boolean;
  /** Row press character. @default the app's feel */
  motion?: MotionOverride;
  /** Classes merged over the root surface. @default undefined */
  className?: string;
  /** Native root style. @default undefined */
  style?: StyleProp<ViewStyle>;
  /** Root identifier; rows append `-row-N`, separators `-separator-N`. @default undefined */
  testID?: string;
};

/** A compact table of facts with wrapping values and optional independent row actions. */
export function TableCard({
  rows,
  title,
  separators = true,
  surface = 'outline',
  surfaceBackground,
  density = 'comfortable',
  onRowPress,
  disabled = false,
  haptics = true,
  motion,
  className,
  style,
  testID,
}: TableCardProps) {
  const glass = useThemeSurface('card', 'rounded-sheet');
  const fill = surfaceBackground ?? glass;
  const customFill = fill != null;
  return (
    <View
      className={cn(
        tableCardVariants({ surface: customFill ? null : surface }),
        customFill && 'bg-transparent',
        className,
      )}
      style={style}
      testID={testID}
    >
      {customFill ? (
        <View
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          className={cn('absolute inset-0 overflow-hidden', 'rounded-sheet')}
          testID={testID ? `${testID}-background` : undefined}
        >
          {fill}
        </View>
      ) : null}
      {title != null ? (
        <Text accessibilityRole="header" variant="headline" className="pt-4 pb-2">
          {title}
        </Text>
      ) : null}
      {rows.map((row, index) => {
        const label =
          row.accessibilityLabel ??
          [
            row.label,
            typeof row.value === 'string' || typeof row.value === 'number' ? row.value : undefined,
          ]
            .filter((part) => part !== undefined)
            .join(', ');
        const content = (
          <View
            className="min-w-0 flex-1 flex-row items-center gap-3"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Text
              className="min-w-0 text-callout text-muted-foreground"
              style={{ flexBasis: '40%', flexShrink: 0 }}
            >
              {row.label}
            </Text>
            <View className="min-w-0 flex-1 items-end">
              {typeof row.value === 'string' || typeof row.value === 'number' ? (
                <Text
                  className="text-callout font-semibold"
                  style={{
                    textAlign: I18nManager.isRTL ? 'left' : 'right',
                    writingDirection: 'auto',
                  }}
                >
                  {row.value}
                </Text>
              ) : (
                row.value
              )}
            </View>
          </View>
        );
        const rowClass = cn(
          'flex-row items-center gap-3',
          density === 'compact' ? 'min-h-11 py-3' : 'min-h-14 py-4',
        );
        const rowID = testID ? `${testID}-row-${index}` : undefined;
        return (
          <View key={row.id ?? index}>
            {onRowPress ? (
              <Pressable
                className={cn(rowClass, 'rounded-none')}
                testID={rowID}
                accessible
                accessibilityLabel={label}
                disabled={disabled}
                haptics={haptics}
                motion={motion}
                onPress={() => onRowPress(index)}
              >
                {content}
              </Pressable>
            ) : (
              <View
                className={rowClass}
                testID={rowID}
                accessible
                accessibilityRole="text"
                accessibilityLabel={label}
              >
                {content}
              </View>
            )}
            {separators && index < rows.length - 1 ? (
              <View
                testID={testID ? `${testID}-separator-${index}` : undefined}
                className="h-px bg-border"
                accessible={false}
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
