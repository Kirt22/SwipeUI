// swipeui:expandable-text@2.0.1
import { useEffect, useId, useRef, useState } from 'react';
import { I18nManager, Platform, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { Text } from '@/components/swipeui/ui/text';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
export type ExpandableTextProps = {
  /** Full text, kept as one shaped run for RTL and complex scripts. */ text: string;
  /** Positive collapsed line limit. @default 3 */ lines?: number;
  /** Controlled disclosure. @default undefined */ expanded?: boolean;
  /** Initial disclosure. @default false */ defaultExpanded?: boolean;
  /** Reports disclosure changes. @default undefined */ onExpandedChange?: (
    expanded: boolean,
  ) => void;
  /** Legacy message alias; wins over messages when both are supplied. @default undefined */ labels?: readonly [
    string,
    string,
  ];
  /** Translatable disclosure strings. @default { more: 'Read more', less: 'Show less' } */ messages?: {
    more: string;
    less: string;
  };
  /** Inline last-line toggle, or a compact row immediately below the faded line. @default 'inline' */ togglePlacement?:
    'inline' | 'below';
  /** Fade across the collapsed last line in either placement. @default true */ fade?: boolean;
  /** Surface behind the fade and inline toggle; set to the card token on cards. @default background token */ fadeColor?: string;
  /** Animate height changes; Reduce Motion always changes height instantly. @default true */ animated?: boolean;
  /** Allow closing after opening; false opens once. @default true */ collapsible?: boolean;
  /** Disable disclosure control. @default false */ disabled?: boolean;
  /** Press feedback. @default true */ haptics?: boolean;
  /** Shared layout and press feel. @default app feel */ motion?: MotionOverride;
  /** Root classes. @default undefined */ className?: string;
  /** Classes applied to visible and measuring text. @default undefined */ textClassName?: string;
  /** Root identifier; parts append -measure, -clip and -toggle. @default undefined */ testID?: string;
};
/** A shaped text run that opens from a faded last line into its full measured height. */
export function ExpandableText({
  text,
  lines = 3,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  labels,
  messages = { more: 'Read more', less: 'Show less' },
  togglePlacement = 'inline',
  fade = true,
  fadeColor,
  animated = true,
  collapsible = true,
  disabled = false,
  haptics,
  motion,
  className,
  textClassName,
  testID,
}: ExpandableTextProps) {
  const [open, setOpen] = useControllableState({
    value: expanded,
    defaultValue: defaultExpanded,
    onChange: onExpandedChange,
  });
  const [measurement, setMeasurement] = useState<{
    text: string;
    full: number;
    preview: number;
    ends?: number[];
  }>({ text: '', full: 0, preview: 0 });
  const layout = useMotion('layout', motion);
  const surface = String(useCSSVariable('--color-background'));
  const color = fadeColor ?? surface;
  const id = `expandable-${useId().replace(/:/g, '')}`;
  const previewHeight =
    measurement.ends?.[Math.min(lines, measurement.ends.length) - 1] ?? measurement.preview;
  const measured = measurement.text === text && measurement.full > 0 && previewHeight > 0;
  const overflows = measured && measurement.full > previewHeight + 1;
  const target = measured
    ? open
      ? measurement.full
      : Math.min(measurement.full, previewHeight)
    : 0;
  const height = useSharedValue(target);
  const ready = useRef(false);
  useEffect(() => {
    if (!measured) {
      ready.current = false;
      return;
    }
    // First measurement establishes the collapsed box without a mount-time height jump.
    height.set(
      ready.current && animated && !layout.reduced ? withSpring(target, layout.spring) : target,
    );
    ready.current = true;
  }, [target, measured, animated, layout.reduced, layout.spring, height]);
  const clip = useAnimatedStyle(() => (measured ? { height: Math.max(0, height.get()) } : {}));
  if (!Number.isInteger(lines) || lines < 1)
    throw new RangeError('ExpandableText requires a positive line limit.');
  const label = open ? (labels?.[1] ?? messages.less) : (labels?.[0] ?? messages.more);
  const inline = togglePlacement === 'inline' && !open;
  const inlineInset = togglePlacement === 'inline' ? Math.max(0, 44 - previewHeight) / 2 : 0;
  const toggle =
    overflows && (!open || collapsible) ? (
      <Pressable
        disabled={disabled}
        motion={motion}
        haptics={haptics}
        accessibilityLabel={label}
        accessibilityState={{ expanded: open }}
        className={
          inline
            ? 'absolute bottom-0 end-0 min-h-11 justify-end'
            : 'min-h-11 justify-start self-start pt-1'
        }
        hitSlop={inline ? 4 : undefined}
        style={inline ? { paddingBottom: inlineInset } : undefined}
        onPress={() => setOpen(!open)}
        testID={testID ? `${testID}-toggle` : undefined}
      >
        <Text
          className={inline ? 'ps-2 font-semibold text-primary' : 'font-semibold text-primary'}
          style={inline ? { backgroundColor: color } : undefined}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Pressable>
    ) : null;
  return (
    <View className={className} testID={testID}>
      <Text
        key={text}
        className={textClassName}
        style={{ position: 'absolute', top: 0, start: 0, end: 0, opacity: 0 }}
        pointerEvents="none"
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID={testID ? `${testID}-measure` : undefined}
        onLayout={
          Platform.OS === 'web'
            ? (event) => {
                const { width, height: full } = event.nativeEvent.layout;
                if (width > 0 && full > 0) setMeasurement((old) => ({ ...old, text, full }));
              }
            : undefined
        }
        onTextLayout={
          Platform.OS !== 'web'
            ? (event) => {
                const all = event.nativeEvent.lines;
                const last = all.at(-1);
                const preview = all[Math.min(lines, all.length) - 1];
                if (last && preview)
                  setMeasurement({
                    text,
                    full: last.y + last.height,
                    preview: preview.y + preview.height,
                    ends: all.map((line) => line.y + line.height),
                  });
              }
            : undefined
        }
      >
        {text}
      </Text>
      {Platform.OS === 'web' && (
        <Text
          className={textClassName}
          style={{ position: 'absolute', top: 0, start: 0, end: 0, opacity: 0 }}
          pointerEvents="none"
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          onLayout={(event) => {
            const preview = event.nativeEvent.layout.height;
            if (preview > 0) setMeasurement((old) => ({ ...old, preview }));
          }}
        >
          {Array.from({ length: lines }, () => 'M').join('\n')}
        </Text>
      )}
      <View
        className={
          overflows && togglePlacement === 'inline' ? 'min-h-11 justify-center' : undefined
        }
        testID={testID ? `${testID}-body` : undefined}
      >
        <Animated.View
          className="overflow-hidden"
          style={clip}
          testID={testID ? `${testID}-clip` : undefined}
        >
          <Text
            className={textClassName}
            accessibilityLabel={text}
            numberOfLines={!measured && !open ? lines : undefined}
          >
            {text}
          </Text>
        </Animated.View>
        {!open && overflows && fade && (
          <Svg
            width="100%"
            height={previewHeight / lines}
            pointerEvents="none"
            accessible={false}
            style={{ position: 'absolute', bottom: inlineInset, start: 0, end: 0 }}
            testID={testID ? `${testID}-fade` : undefined}
          >
            <Defs>
              <LinearGradient
                id={id}
                x1={togglePlacement === 'below' ? '0%' : I18nManager.isRTL ? '100%' : '0%'}
                y1="0"
                x2={togglePlacement === 'below' ? '0%' : I18nManager.isRTL ? '0%' : '100%'}
                y2={togglePlacement === 'below' ? '100%' : '0%'}
              >
                <Stop offset="0" stopColor={color} stopOpacity={0} />
                <Stop
                  offset={togglePlacement === 'below' ? '0.5' : '0.45'}
                  stopColor={color}
                  stopOpacity={togglePlacement === 'below' ? 0.5 : 0}
                />
                <Stop offset={togglePlacement === 'below' ? '1' : '0.75'} stopColor={color} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id})`} />
          </Svg>
        )}
        {inline ? toggle : null}
      </View>
      {!inline ? toggle : null}
    </View>
  );
}
