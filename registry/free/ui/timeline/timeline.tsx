// swipeui:timeline@3.1.0
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { ReactNode } from 'react';
import { Text } from '@/components/swipeui/ui/text';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotionValue } from '@/components/swipeui/lib/use-motion-value';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { useAmbientMotion } from '@/components/swipeui/hooks/use-ambient-motion';
import { useThemeSurface } from '@/components/swipeui/lib/theme';
export type TimelineItem = {
  /** Stable unique identity. */ id: string;
  /** Event title. */ title: string;
  /** Caller-formatted timestamp. */ time?: string;
  /** Event details. */ description?: string;
  /** Status, reinforced by visible words. @default 'complete' */ status?:
    'complete' | 'current' | 'upcoming';
  /** Optional independent actions. */ actions?: ReactNode;
  /** Optional caller-owned marker, replacing the built-in status mark. */ icon?: ReactNode;
};
export type TimelineProps = {
  /** Pulse the warning ring of current events; reduced motion keeps it still. @default true */ pulseCurrent?: boolean;
  /** Group treatment. @default 'raised' */ surface?: 'raised' | 'plain';
  /** Event spacing. @default 'regular' */ density?: 'regular' | 'compact';
  /** Show status words beside timestamps. Spoken status remains available. @default true */ showStatusLabels?: boolean;
  /** Animate completed connections. @default true */ animateProgress?: boolean;
  /** Shared progress character. @default app feel */ motion?: MotionOverride;
  /** Built-in status text; explicit entries override legacy statusLabels. */ messages?: {
    complete?: string;
    current?: string;
    upcoming?: string;
  };
  /** Events in display order; caller owns chronological sorting. */ items: readonly TimelineItem[];
  /** Localized complete/current/upcoming labels. */ statusLabels?: readonly [
    string,
    string,
    string,
  ];
  /** Root classes. */ className?: string;
  /** Root layout escape hatch. */ style?: StyleProp<ViewStyle>;
  /** Root identifier. */ testID?: string;
};
function CurrentMarker({
  pulse,
  motion,
  testID,
}: {
  pulse: boolean;
  motion?: MotionOverride;
  testID?: string;
}) {
  const { ref: ambientRef, phase, reduced } = useAmbientMotion(pulse, motion, { linear: true });
  const style = useAnimatedStyle(() => {
    const wave = (Math.sin(phase.get() * Math.PI * 2) + 1) / 2;
    return {
      opacity: pulse && !reduced ? 0.55 + wave * 0.45 : 1,
      transform: [{ scale: pulse && !reduced ? 1 + wave * 0.12 : 1 }],
    };
  });
  return (
    <Animated.View
      ref={ambientRef}
      testID={testID}
      style={style}
      className="size-5 rounded-full border-2 border-warning"
    />
  );
}
function EventRail({
  status,
  last,
  icon,
  animate,
  motion,
  pulse,
  testID,
}: {
  status: NonNullable<TimelineItem['status']>;
  last: boolean;
  icon?: ReactNode;
  animate: boolean;
  motion?: MotionOverride;
  pulse: boolean;
  testID?: string;
}) {
  const progress = useMotionValue(
    status === 'complete' ? 1 : 0,
    'select',
    animate ? motion : 'none',
  );
  const fill = useAnimatedStyle(() => ({
    height: `${Math.max(0, Math.min(1, progress.get())) * 100}%`,
  }));
  return (
    <View
      className="items-center pt-0.5"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {status === 'current' && !icon ? (
        <CurrentMarker pulse={pulse} motion={motion} testID={testID} />
      ) : (
        <View
          className={cn(
            'size-5 items-center justify-center rounded-full',
            icon
              ? 'bg-foreground/5'
              : status === 'complete'
                ? 'bg-success'
                : status === 'current'
                  ? 'border-2 border-warning'
                  : 'bg-foreground/8',
          )}
        >
          {icon ??
            (status === 'complete' ? (
              <View className="h-1.5 w-2.5 -rotate-45 border-b-2 border-l-2 border-success-foreground" />
            ) : null)}
        </View>
      )}
      {!last ? (
        <View className="my-1 w-0.5 flex-1 overflow-hidden rounded-full bg-foreground/8">
          <Animated.View
            className="absolute inset-x-0 top-0 rounded-full bg-success"
            style={fill}
          />
        </View>
      ) : null}
    </View>
  );
}
/** Activity history with explicit status text and a reading-direction-aware rail. */
export function Timeline({
  pulseCurrent = true,
  items,
  statusLabels = ['Complete', 'Current', 'Upcoming'],
  surface = 'raised',
  density = 'regular',
  showStatusLabels = true,
  animateProgress = true,
  motion,
  messages,
  className,
  style,
  testID,
}: TimelineProps) {
  const glass = useThemeSurface('card', 'rounded-card', surface === 'raised');
  if (new Set(items.map((item) => item.id)).size !== items.length)
    throw new RangeError('Timeline requires unique identifiers.');
  return (
    <View
      className={cn(
        'relative',
        surface === 'raised' && 'rounded-card p-5 shadow-raised',
        surface === 'raised' && !glass && 'bg-card',
        className,
      )}
      style={style}
      testID={testID}
    >
      {glass}
      {items.map((item, index) => {
        const status = item.status ?? 'complete';
        const statusText =
          messages?.[status] ??
          statusLabels[status === 'current' ? 1 : status === 'upcoming' ? 2 : 0];
        return (
          <View key={item.id} className="flex-row gap-3">
            <EventRail
              status={status}
              last={index === items.length - 1}
              icon={item.icon}
              animate={animateProgress}
              motion={motion}
              pulse={pulseCurrent}
              testID={testID ? `${testID}-${item.id}-current` : undefined}
            />
            <View
              className={cn(
                'min-w-0 flex-1 gap-1',
                index < items.length - 1 && (density === 'compact' ? 'pb-4' : 'pb-6'),
              )}
            >
              <Text
                accessibilityRole="header"
                accessibilityLabel={!showStatusLabels ? `${item.title}, ${statusText}` : undefined}
                className={cn('font-semibold', status === 'upcoming' && 'text-muted-foreground')}
              >
                {item.title}
              </Text>
              {showStatusLabels || item.time ? (
                <Text variant="caption-1" className="text-muted-foreground">
                  {[showStatusLabels ? statusText : undefined, item.time]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              ) : null}
              {item.description ? (
                <Text className="mt-1 text-subheadline text-muted-foreground">
                  {item.description}
                </Text>
              ) : null}
              {item.actions}
            </View>
          </View>
        );
      })}
    </View>
  );
}
